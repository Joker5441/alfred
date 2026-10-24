"use client";

/**
 * Alfred's conversation UI, used by both the slide-out panel and the full page:
 * message thread, confirmation cards, suggestion chips and the composer
 * (text + microphone).
 */
import { ArrowUp, Check, Inbox, Mic, Square, Volume2, VolumeX, X } from "lucide-react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import * as React from "react";
import ReactMarkdown from "react-markdown";
import { Button } from "@/components/ui/button";
import { useSpeechRecognition } from "@/hooks/use-speech";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";
import { useChat, type ChatMessage } from "@/store/chat-store";
import { AlfredOrb } from "./orb";
import { ReplyBlocks } from "./reply-blocks";

export const STARTER_PROMPTS: { group: string; prompts: string[] }[] = [
  { group: "Your day", prompts: ["Good morning, Alfred", "What should I prioritise?", "What did I miss yesterday?", "Show me my upcoming meetings"] },
  { group: "Projects", prompts: ["What's holding up the flat sale?", "How is London Visual Diary performing?", "When is the next Airbnb checkout?", "What are my outstanding HMRC tasks?"] },
  { group: "Actions", prompts: ["Create a task to follow up with the estate agent", "Mark the cleaning task as complete", "Reserve the flat for next weekend", "Create a project called Morning News. I want to build an automated daily news podcast."] },
];

export function ProposalCard({ message }: { message: ChatMessage }) {
  const { resolveProposal } = useChat();
  const p = message.reply!.proposal!;
  const pending = message.proposalState === "pending";
  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-accent/30 bg-accent-soft/40">
      <div className="px-3.5 py-3">
        <p className="text-[13.5px] font-semibold text-fg">{p.title}</p>
        <p className="mt-0.5 text-[12.5px] text-fg-2">{p.description}</p>
        {p.details && p.details.length > 0 && (
          <ul className="mt-2 space-y-0.5 text-[12.5px] text-fg-2">
            {p.details.map((d) => (
              <li key={d}>• {d}</li>
            ))}
          </ul>
        )}
        {p.simulatedNote && <p className="mt-2 text-[12px] text-muted">{p.simulatedNote}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-accent/20 bg-surface/60 px-3.5 py-2.5">
        {pending ? (
          <>
            <Button size="sm" variant="primary" onClick={() => resolveProposal(message.id, "confirm")}>
              <Check /> {p.confirmLabel}
            </Button>
            {p.canQueue && (
              <Button size="sm" variant="secondary" onClick={() => resolveProposal(message.id, "queue")}>
                <Inbox /> Add to Approvals
              </Button>
            )}
            {p.alternative && (
              <Button size="sm" variant="ghost" asChild>
                <Link href={p.alternative.href}>{p.alternative.label}</Link>
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => resolveProposal(message.id, "cancel")}>
              Cancel
            </Button>
          </>
        ) : (
          <p className="flex items-center gap-1.5 text-[12.5px] text-fg-2">
            {message.proposalState === "cancelled" ? <X className="size-3.5 text-muted" /> : <Check className="size-3.5 text-good" />}
            {message.proposalResult}
          </p>
        )}
      </div>
    </div>
  );
}

function AssistantBubble({ message, onSuggestion }: { message: ChatMessage; onSuggestion: (s: string) => void }) {
  const { speakMessage, speakingId, speech } = useChat();
  const reply = message.reply;
  const speaking = speakingId === message.id && speech.speaking;
  return (
    <div className="flex gap-3">
      <AlfredOrb size={26} state={speaking ? "speaking" : "idle"} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className={cn("prose-alfred text-[14px] leading-relaxed text-fg", message.error && "text-critical")}>
          <ReactMarkdown>{message.text}</ReactMarkdown>
        </div>
        {reply?.blocks && <ReplyBlocks blocks={reply.blocks} />}
        {reply?.proposal && <ProposalCard message={message} />}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {reply?.provider === "mock" && (
            <span className="text-[11px] text-muted" title="Answered by the built-in demo assistant using Alfred's fictional data (no AI service)">
              Demo assistant
            </span>
          )}
          {speech.supported && !message.error && (
            <button
              onClick={() => speakMessage(message)}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-muted transition hover:bg-surface-2 hover:text-fg"
              aria-label={speaking ? "Stop reading aloud" : "Read aloud"}
            >
              {speaking ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
              {speaking ? "Stop" : "Read aloud"}
            </button>
          )}
        </div>
        {reply?.suggestions && reply.suggestions.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {reply.suggestions.map((s) => (
              <button
                key={s}
                onClick={() => onSuggestion(s)}
                className="rounded-full border border-line bg-surface px-3 py-1 text-[12.5px] text-fg-2 transition hover:border-accent/40 hover:text-fg"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function ChatThread({ className, large }: { className?: string; large?: boolean }) {
  const { messages, thinking, send } = useChat();
  const { state } = useAlfred();
  const endRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, thinking]);

  if (!messages.length) {
    return (
      <div className={cn("flex flex-col items-center px-4 py-8 text-center", className)}>
        <AlfredOrb size={large ? 64 : 48} />
        <p className="mt-4 text-[17px] font-semibold tracking-tight text-fg">How can I help, {state.settings.userName}?</p>
        <p className="mt-1 max-w-sm text-[13px] text-muted">Ask about your day, your projects or what needs doing. I answer from Alfred&apos;s demo data and ask before changing anything important.</p>
        <div className={cn("mt-6 grid w-full gap-4 text-left", large ? "max-w-3xl sm:grid-cols-3" : "")}>
          {STARTER_PROMPTS.map((g) => (
            <div key={g.group}>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{g.group}</p>
              <div className="flex flex-col gap-1.5">
                {g.prompts.map((p) => (
                  <button key={p} onClick={() => send(p)} className="rounded-xl border border-line bg-surface px-3 py-2 text-left text-[13px] leading-snug text-fg-2 transition hover:border-accent/40 hover:text-fg">
                    {p}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-5 px-4 py-5", className)}>
      <AnimatePresence initial={false}>
        {messages.map((m) => (
          <motion.div key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            {m.role === "user" ? (
              <div className="flex justify-end">
                <p className="max-w-[85%] rounded-2xl rounded-br-md bg-fg px-3.5 py-2 text-[14px] leading-relaxed text-bg">{m.text}</p>
              </div>
            ) : (
              <AssistantBubble message={m} onSuggestion={(s) => send(s)} />
            )}
          </motion.div>
        ))}
      </AnimatePresence>
      {thinking && (
        <div className="flex items-center gap-3">
          <AlfredOrb size={26} state="thinking" />
          <span className="flex gap-1" aria-label="Alfred is thinking">
            {[0, 1, 2].map((i) => (
              <span key={i} className="size-1.5 rounded-full bg-muted" style={{ animation: `typing 1.2s ${i * 0.15}s infinite` }} />
            ))}
          </span>
        </div>
      )}
      <div ref={endRef} />
    </div>
  );
}

/** Text box with microphone. Spoken questions are answered aloud. */
export function Composer({ autoFocus, className, placeholder = "Ask Alfred anything…", onSent }: { autoFocus?: boolean; className?: string; placeholder?: string; onSent?: () => void }) {
  const { send, thinking } = useChat();
  const [value, setValue] = React.useState("");
  const ref = React.useRef<HTMLTextAreaElement>(null);
  const voice = useSpeechRecognition((text) => {
    void send(text, { speak: true });
    onSent?.();
  });

  React.useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [value]);

  const submit = () => {
    if (!value.trim() || thinking) return;
    void send(value);
    setValue("");
    onSent?.();
  };

  return (
    <div className={cn("rounded-2xl border border-line-strong bg-surface shadow-card transition focus-within:border-accent/50 focus-within:ring-4 focus-within:ring-accent/10", className)}>
      <textarea
        ref={ref}
        rows={1}
        value={voice.listening ? voice.interim || "" : value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={voice.listening ? "Listening…" : placeholder}
        aria-label="Message Alfred"
        className="block max-h-40 w-full resize-none bg-transparent px-4 pt-3 pb-1 text-[14.5px] leading-relaxed text-fg placeholder:text-muted outline-none"
      />
      <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5">
        <p className="truncate pl-1.5 text-[11.5px] text-muted">{voice.error ?? (voice.listening ? "Speak now. I'll answer out loud." : "Enter to send · Shift+Enter for a new line")}</p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => (voice.listening ? voice.stop() : voice.start())}
            className={cn(
              "flex size-8 items-center justify-center rounded-full transition [&_svg]:size-4",
              voice.listening ? "bg-critical text-white" : "text-fg-2 hover:bg-surface-2 hover:text-fg",
              !voice.supported && "opacity-50",
            )}
            aria-label={voice.listening ? "Stop listening" : "Speak to Alfred"}
            title={voice.supported ? (voice.listening ? "Stop listening" : "Speak to Alfred") : "Voice input isn't supported in this browser"}
          >
            {voice.listening ? <Square className="fill-current" /> : <Mic />}
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!value.trim() || thinking}
            className="flex size-8 items-center justify-center rounded-full bg-fg text-bg transition hover:opacity-90 disabled:opacity-30 [&_svg]:size-4"
            aria-label="Send"
          >
            <ArrowUp />
          </button>
        </div>
      </div>
    </div>
  );
}
