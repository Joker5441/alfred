"use client";

/**
 * The browser's copy of Alfred's data.
 *
 * Every component reads from here, so a change made anywhere (dashboard,
 * workspace, chat, approvals) appears everywhere at once. Changes go through
 * `dispatch(command)`: it updates the screen immediately using the same
 * business logic as the server, saves via /api/commands, then adopts the
 * server's saved copy (or rolls back and explains if saving failed).
 */
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { CommandError, executeCommand, type CommandResult } from "@/core/commands";
import type { Command } from "@/core/commands/schema";
import { excludedByPrivacy, scopeState } from "@/core/privacy";
import type { AlfredState, Project } from "@/core/types";

interface DispatchOptions {
  /** Show a toast with the result (default true). */
  toast?: boolean;
  /** Custom toast text. */
  message?: string;
}

interface AlfredStore {
  state: AlfredState;
  /** State with excluded/archived projects removed: use this for unified views. */
  scoped: AlfredState;
  excluded: Project[];
  now: Date;
  saving: boolean;
  dispatch: (command: Command, options?: DispatchOptions) => Promise<CommandResult | undefined>;
  replaceState: (next: AlfredState) => void;
  syncFromServer: () => Promise<void>;
  resetDemo: () => Promise<void>;
}

const Ctx = React.createContext<AlfredStore | null>(null);

function useClock(serverNow: string) {
  const [now, setNow] = React.useState(() => new Date(serverNow));
  React.useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

export function AlfredProvider({ initialState, serverNow, children }: { initialState: AlfredState; serverNow: string; children: React.ReactNode }) {
  const [state, setState] = React.useState(initialState);
  const [saving, setSaving] = React.useState(false);
  const stateRef = React.useRef(state);
  const dispatchRef = React.useRef<AlfredStore["dispatch"] | null>(null);
  const seqRef = React.useRef(0);
  const appliedSeqRef = React.useRef(0);
  const inFlightRef = React.useRef(0);
  const confirmedRef = React.useRef(initialState);
  React.useEffect(() => {
    stateRef.current = state;
  }, [state]);
  const now = useClock(serverNow);
  const router = useRouter();

  const scoped = React.useMemo(() => scopeState(state), [state]);
  const excluded = React.useMemo(() => excludedByPrivacy(state), [state]);

  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", state.settings.theme === "dark");
    document.documentElement.style.colorScheme = state.settings.theme;
  }, [state.settings.theme]);

  const dispatch = React.useCallback(
    async (command: Command, options: DispatchOptions = {}): Promise<CommandResult | undefined> => {
      const before = stateRef.current;
      let optimistic: { state: AlfredState; result: CommandResult };
      try {
        optimistic = executeCommand(before, command, { now: new Date(), actor: "shalin" });
      } catch (error) {
        toast.error(error instanceof CommandError ? error.message : "That didn't work. Please try again.");
        return undefined;
      }
      stateRef.current = optimistic.state;
      setState(optimistic.state);
      const seq = ++seqRef.current;
      inFlightRef.current += 1;
      setSaving(true);
      try {
        const res = await fetch("/api/commands", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ command }),
        });
        const data = (await res.json()) as { ok: boolean; state?: AlfredState; result?: CommandResult; error?: string };
        if (!data.ok || !data.state) throw new Error(data.error ?? "Saving failed");
        // Ignore a response that an even newer dispatch has already superseded, so stale data can't reappear.
        if (seq >= appliedSeqRef.current) {
          appliedSeqRef.current = seq;
          confirmedRef.current = data.state;
          stateRef.current = data.state;
          setState(data.state);
        }
        const result = data.result ?? optimistic.result;
        if (options.toast !== false) {
          const undo = result.undo;
          toast.success(options.message ?? result.summary, {
            description: result.simulated ? "Simulated: no real service was contacted." : undefined,
            action: undo ? { label: "Undo", onClick: () => void dispatchRef.current?.(undo, { message: "Undone." }) } : undefined,
          });
        }
        return result;
      } catch (error) {
        // Roll back to the last server-confirmed state, not the optimistic snapshot, so a failed save can't keep another command's un-saved change.
        if (seq >= appliedSeqRef.current) {
          appliedSeqRef.current = seq;
          stateRef.current = confirmedRef.current;
          setState(confirmedRef.current);
        }
        toast.error(error instanceof Error ? error.message : "Saving failed. Your change was undone.");
        return undefined;
      } finally {
        inFlightRef.current -= 1;
        if (inFlightRef.current <= 0) {
          inFlightRef.current = 0;
          setSaving(false);
        }
      }
    },
    [],
  );

  React.useEffect(() => {
    dispatchRef.current = dispatch;
  }, [dispatch]);

  const resetDemo = React.useCallback(async () => {
    const res = await fetch("/api/demo/reset", { method: "POST" });
    const data = (await res.json()) as { ok: boolean; state?: AlfredState };
    if (data.ok && data.state) {
      setState(data.state);
      toast.success("Demo data reset to the original fictional scenario.");
      router.push("/");
    } else {
      toast.error("Couldn't reset the demo data.");
    }
  }, [router]);

  // Re-read the authoritative server state (used after an assistant action, so a concurrent edit isn't clobbered).
  const syncFromServer = React.useCallback(async () => {
    try {
      const res = await fetch("/api/state");
      if (!res.ok) return;
      const data = (await res.json()) as { state?: AlfredState };
      if (!data.state) return;
      appliedSeqRef.current = ++seqRef.current;
      confirmedRef.current = data.state;
      stateRef.current = data.state;
      setState(data.state);
    } catch {
      /* keep the current state if the refresh fails */
    }
  }, []);

  const value = React.useMemo<AlfredStore>(
    () => ({ state, scoped, excluded, now, saving, dispatch, replaceState: setState, syncFromServer, resetDemo }),
    [state, scoped, excluded, now, saving, dispatch, syncFromServer, resetDemo],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAlfred(): AlfredStore {
  const ctx = React.useContext(Ctx);
  if (!ctx) throw new Error("useAlfred must be used inside <AlfredProvider>");
  return ctx;
}
