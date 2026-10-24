import { cn } from "@/lib/utils";

export type OrbState = "idle" | "listening" | "thinking" | "speaking";

/** Alfred's presence: a softly animated orb. Respects reduced-motion settings. */
export function AlfredOrb({ size = 32, state = "idle", className }: { size?: number; state?: OrbState; className?: string }) {
  const spin = state === "thinking" ? "1.6s" : state === "speaking" ? "3s" : "9s";
  return (
    <span className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }} aria-hidden>
      {state === "listening" && (
        <>
          <span className="absolute inset-0 rounded-full border-2 border-[var(--orb-a)]" style={{ animation: "orb-ring 1.4s ease-out infinite" }} />
          <span className="absolute inset-0 rounded-full border-2 border-[var(--orb-b)]" style={{ animation: "orb-ring 1.4s ease-out 0.7s infinite" }} />
        </>
      )}
      <span
        className="absolute inset-0 rounded-full"
        style={{
          background: "conic-gradient(from 0deg, var(--orb-a), var(--orb-b), var(--orb-c), var(--orb-a))",
          animation: `orb-spin ${spin} linear infinite${state === "speaking" || state === "listening" ? ", orb-breathe 1.2s ease-in-out infinite" : ""}`,
          filter: "saturate(1.1)",
        }}
      />
      <span
        className="absolute rounded-full"
        style={{
          inset: Math.max(2, size * 0.09),
          background: "radial-gradient(circle at 32% 28%, rgba(255,255,255,0.85), rgba(255,255,255,0.12) 38%, transparent 62%), radial-gradient(circle at 70% 75%, rgba(0,0,0,0.25), transparent 60%)",
        }}
      />
      <span className="absolute inset-0 rounded-full shadow-[0_0_24px_-4px_var(--orb-a)] opacity-60" />
    </span>
  );
}
