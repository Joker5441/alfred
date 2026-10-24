"use client";

import { ArrowUp, Mic, Square, Volume2, VolumeX } from "lucide-react";
import * as React from "react";
import { AlfredOrb } from "@/components/alfred/orb";
import { Button } from "@/components/ui/button";
import { buildBriefing } from "@/core/briefing";
import { fmtLongDate, partOfDay } from "@/core/format";
import { useSpeechRecognition } from "@/hooks/use-speech";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";
import { useChat } from "@/store/chat-store";

const QUICK = ["Good morning, Alfred", "What should I focus on?", "When is the next Airbnb checkout?", "What's holding up the flat sale?"];

export function DashboardHero() {
  const { state, scoped, now, excluded } = useAlfred();
  const { send, setOpen, speech } = useChat();
  const [value, setValue] = React.useState("");
  const [reading, setReading] = React.useState(false);
  const briefing = React.useMemo(
    () => buildBriefing(scoped, now, { userName: state.settings.userName, excludedNames: excluded.map((p) => p.shortName) }),
    [scoped, now, state.settings.userName, excluded],
  );
  const voice = useSpeechRecognition((text) => {
    setOpen(true);
    void send(text, { speak: true });
  });

  const isReading = reading && speech.speaking;

  const ask = (text: string) => {
    if (!text.trim()) return;
    setOpen(true);
    void send(text);
    setValue("");
  };

  const toggleRead = () => {
    if (isReading) {
      speech.cancel();
      setReading(false);
      return;
    }
    setReading(true);
    speech.speak(briefing.speech, { voiceName: state.settings.voice.voiceName, rate: state.settings.voice.rate });
  };

  return (
    <section className="relative animate-rise" aria-labelledby="greeting">
      <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-[38rem] rounded-full bg-[radial-gradient(closest-side,var(--accent-soft),transparent)] opacity-80 blur-2xl" aria-hidden />
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-muted">{fmtLongDate(now)} {now.getFullYear()}</p>
          <h1 id="greeting" className="mt-1 text-[32px] leading-tight font-semibold tracking-[-0.03em] text-fg sm:text-[40px]">
            Good {partOfDay(now)}, {state.settings.userName}.
          </h1>
          <p className="mt-2 max-w-2xl text-[15px] text-fg-2">{briefing.headline}</p>
        </div>
        {speech.supported && (
          <Button variant="secondary" onClick={toggleRead} className="rounded-full">
            {isReading ? <VolumeX /> : <Volume2 />}
            {isReading ? "Stop reading" : "Read briefing aloud"}
          </Button>
        )}
      </div>

      <form
        className="relative mt-6 flex items-center gap-2 rounded-2xl border border-line-strong bg-surface p-2 pl-3 shadow-card transition focus-within:border-accent/50 focus-within:ring-4 focus-within:ring-accent/10"
        onSubmit={(e) => {
          e.preventDefault();
          ask(value);
        }}
      >
        <AlfredOrb size={30} state={voice.listening ? "listening" : "idle"} />
        <input
          value={voice.listening ? voice.interim : value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={voice.listening ? "Listening…" : "Ask Alfred anything about your day, projects or plans…"}
          aria-label="Ask Alfred"
          className="h-10 min-w-0 flex-1 bg-transparent text-[15px] text-fg placeholder:text-muted outline-none"
        />
        <button
          type="button"
          onClick={() => (voice.listening ? voice.stop() : voice.start())}
          className={cn(
            "flex size-10 items-center justify-center rounded-xl transition [&_svg]:size-[18px]",
            voice.listening ? "bg-critical text-white" : "text-fg-2 hover:bg-surface-2 hover:text-fg",
          )}
          aria-label={voice.listening ? "Stop listening" : "Speak to Alfred"}
          title={voice.supported ? "Speak to Alfred" : "Voice input isn't supported in this browser. Type instead."}
        >
          {voice.listening ? <Square className="fill-current" /> : <Mic />}
        </button>
        <button type="submit" disabled={!value.trim()} className="flex size-10 items-center justify-center rounded-xl bg-fg text-bg transition hover:opacity-90 disabled:opacity-30 [&_svg]:size-[18px]" aria-label="Send">
          <ArrowUp />
        </button>
      </form>
      {voice.error && <p className="mt-2 text-[12.5px] text-critical">{voice.error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {QUICK.map((q) => (
          <button key={q} onClick={() => ask(q)} className="rounded-full border border-line bg-surface/70 px-3 py-1.5 text-[12.5px] text-fg-2 transition hover:border-accent/40 hover:text-fg">
            {q}
          </button>
        ))}
      </div>
    </section>
  );
}
