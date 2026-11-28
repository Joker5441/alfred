"use client";

/**
 * Conversation with Alfred, shared by the slide-out panel and the full
 * "Alfred AI" page. The history is kept in this browser only (localStorage).
 */
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import type { AssistantReply, ChatTurn, Proposal } from "@/core/assistant/types";
import { useSpeechSynthesis } from "@/hooks/use-speech";
import { readLocal, writeLocal } from "@/lib/utils";
import { useAlfred } from "./alfred-store";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  at: string;
  reply?: AssistantReply;
  error?: boolean;
  proposalState?: "pending" | "confirmed" | "queued" | "cancelled";
  proposalResult?: string;
}

interface ChatStore {
  messages: ChatMessage[];
  thinking: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
  send: (text: string, opts?: { speak?: boolean }) => Promise<void>;
  clear: () => void;
  resolveProposal: (messageId: string, action: "confirm" | "queue" | "cancel") => Promise<void>;
  speech: ReturnType<typeof useSpeechSynthesis>;
  speakingId: string | null;
  speakMessage: (message: ChatMessage) => void;
}

const Ctx = React.createContext<ChatStore | null>(null);
const STORAGE_KEY = "alfred.chat.v1";

let counter = 0;
const localId = (p: string) => `${p}-${Date.now().toString(36)}-${(counter += 1)}`;

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const { state, syncFromServer, dispatch } = useAlfred();
  const router = useRouter();
  const pathname = usePathname();
  const speech = useSpeechSynthesis();
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [thinking, setThinking] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [speakingId, setSpeakingId] = React.useState<string | null>(null);
  const messagesRef = React.useRef(messages);
  const voice = state.settings.voice;

  // Saving only starts once the saved history has been restored, so the empty
  // first render (and React Strict Mode's double effects in dev) never overwrite it.
  const [restored, setRestored] = React.useState(false);
  React.useEffect(() => {
    // Browser-only storage can only be read after hydration.
    const today = new Date().toDateString();
    const saved = readLocal<ChatMessage[]>(STORAGE_KEY, []).map((m) =>
      m.proposalState === "pending" && new Date(m.at).toDateString() !== today
        ? { ...m, proposalState: "cancelled" as const, proposalResult: "This suggestion has expired. Ask Alfred again." }
        : m,
    );
    const id = window.setTimeout(() => {
      setMessages(saved);
      setRestored(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  React.useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  React.useEffect(() => {
    if (restored) writeLocal(STORAGE_KEY, messages.slice(-60));
  }, [messages, restored]);

  const activeSpeakingId = speech.speaking ? speakingId : null;
  const speakMessage = React.useCallback(
    (m: ChatMessage) => {
      if (speech.speaking && speakingId === m.id) {
        speech.cancel();
        return;
      }
      setSpeakingId(m.id);
      speech.speak(m.reply?.speech ?? m.text, { voiceName: voice.voiceName, rate: voice.rate });
    },
    [speech, speakingId, voice.voiceName, voice.rate],
  );

  const send = React.useCallback(
    async (text: string, opts: { speak?: boolean } = {}) => {
      const message = text.trim();
      if (!message) return;
      const history: ChatTurn[] = messagesRef.current.filter((m) => !m.error).slice(-10).map((m) => ({ role: m.role, text: m.text }));
      const lastAssistant = [...messagesRef.current].reverse().find((m) => m.role === "assistant");
      const pending = lastAssistant?.reply?.followUp;
      setMessages((prev) => [...prev, { id: localId("u"), role: "user", text: message, at: new Date().toISOString() }]);
      setThinking(true);
      try {
        const [res] = await Promise.all([
          fetch("/api/assistant", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message, history, pending }),
          }),
          new Promise((r) => setTimeout(r, 450)),
        ]);
        const data = (await res.json()) as { ok: boolean; reply?: AssistantReply; state?: typeof state; error?: string };
        if (!data.ok || !data.reply) throw new Error(data.error ?? "No reply");
        if (data.state) await syncFromServer(); // re-read authoritative state so a concurrent edit isn't overwritten
        const reply = data.reply;
        const assistantMessage: ChatMessage = {
          id: localId("a"),
          role: "assistant",
          text: reply.text,
          at: new Date().toISOString(),
          reply,
          proposalState: reply.proposal ? "pending" : undefined,
        };
        setMessages((prev) => [...prev, assistantMessage]);
        if (reply.navigate && reply.navigate !== pathname) router.push(reply.navigate);
        if (opts.speak || voice.autoSpeak) {
          setSpeakingId(assistantMessage.id);
          speech.speak(reply.speech ?? reply.text, { voiceName: voice.voiceName, rate: voice.rate });
        }
      } catch (error) {
        setMessages((prev) => [
          ...prev,
          { id: localId("a"), role: "assistant", text: error instanceof Error && error.message !== "No reply" ? error.message : "Sorry, I couldn't reach my brain just then. Is the app still running?", at: new Date().toISOString(), error: true },
        ]);
      } finally {
        setThinking(false);
      }
    },
    [pathname, syncFromServer, router, speech, voice.autoSpeak, voice.rate, voice.voiceName],
  );

  const resolveProposal = React.useCallback(
    async (messageId: string, action: "confirm" | "queue" | "cancel") => {
      const msg = messagesRef.current.find((m) => m.id === messageId);
      const proposal: Proposal | undefined = msg?.reply?.proposal;
      if (!msg || !proposal || msg.proposalState !== "pending") return;
      const update = (patch: Partial<ChatMessage>) => setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, ...patch } : m)));
      if (action === "cancel") {
        update({ proposalState: "cancelled", proposalResult: "Cancelled. Nothing was changed." });
        return;
      }
      if (action === "queue") {
        const result = await dispatch(
          {
            type: "approval.create",
            projectId: proposal.projectId,
            kind: proposal.approvalKind,
            title: proposal.title,
            summary: proposal.description,
            details: [...(proposal.details ?? []), ...(proposal.simulatedNote ? [proposal.simulatedNote] : [])],
            command: proposal.command as unknown as Record<string, unknown>,
            requestedBy: "alfred",
          },
          { message: "Added to Approvals." },
        );
        if (result) update({ proposalState: "queued", proposalResult: "Added to your Approvals queue. Nothing happens until you approve it." });
        return;
      }
      const result = await dispatch(proposal.command);
      if (!result) {
        toast.error("That action couldn't be completed.");
        return;
      }
      update({ proposalState: "confirmed", proposalResult: result.summary });
      if (proposal.command.type === "project.create" && result.ref) router.push(`/projects/${result.ref.id}`);
    },
    [dispatch, router],
  );

  const clear = React.useCallback(() => {
    speech.cancel();
    setMessages([]);
  }, [speech]);

  const value = React.useMemo<ChatStore>(
    () => ({ messages, thinking, open, setOpen, send, clear, resolveProposal, speech, speakingId: activeSpeakingId, speakMessage }),
    [messages, thinking, open, send, clear, resolveProposal, speech, activeSpeakingId, speakMessage],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useChat(): ChatStore {
  const ctx = React.useContext(Ctx);
  if (!ctx) throw new Error("useChat must be used inside <ChatProvider>");
  return ctx;
}
