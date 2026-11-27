"use client";

/**
 * One-time welcome tour, shown the first time Alfred opens in a browser.
 * It introduces what Alfred is, flags that it's a safe demo, points to the main
 * parts (including Settings), explains API keys in plain English (and that a
 * temporary voice key is already set up), and shows how to connect real services
 * and reshape Alfred with Claude Code.
 * "Seen" is remembered per browser in localStorage; Settings has a "replay" button
 * that re-opens it via the "alfred:show-tour" window event.
 */
import { CalendarDays, FlaskConical, FolderKanban, KeyRound, ListChecks, Settings as SettingsIcon, Sparkles } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { createPortal } from "react-dom";
import { AlfredOrb } from "@/components/alfred/orb";
import { Button } from "@/components/ui/button";
import { cn, readLocal, writeLocal } from "@/lib/utils";

export const WELCOME_TOUR_EVENT = "alfred:show-tour";
const SEEN_KEY = "alfred.welcomeTour.seen";

function Badge({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("flex items-center justify-center rounded-2xl bg-accent-soft text-accent", className)}>{children}</span>;
}

interface Slide {
  key: string;
  art: React.ReactNode;
  title: string;
  body: React.ReactNode;
  settingsLink?: boolean;
}

const SLIDES: Slide[] = [
  {
    key: "meet",
    art: <AlfredOrb size={72} />,
    title: "Meet Alfred",
    body: (
      <>
        <p>
          Your personal <strong className="text-fg">chief of staff</strong> — one calm place for your work, side businesses, property and life. Talk to him, or just type.
        </p>
        <p className="mt-3">He looks after your tasks, your calendar, your messages and each of your projects — and he&apos;s built to be shaped around <strong className="text-fg">you</strong>.</p>
      </>
    ),
  },
  {
    key: "demo",
    art: (
      <Badge className="size-16 [&_svg]:size-7">
        <FlaskConical />
      </Badge>
    ),
    title: "A safe demo, for now",
    body: (
      <>
        <p>
          Everything you see — the people, messages, bookings and numbers — is realistic but <strong className="text-fg">completely made up</strong>, and nothing ever leaves this computer.
        </p>
        <p className="mt-3">So explore freely and change anything you like. It&apos;s a safe sandbox, and you can reset it to the start at any time.</p>
      </>
    ),
  },
  {
    key: "around",
    art: (
      <div className="flex items-center gap-2.5">
        <Badge className="size-12 [&_svg]:size-6">
          <ListChecks />
        </Badge>
        <Badge className="size-12 [&_svg]:size-6">
          <CalendarDays />
        </Badge>
        <Badge className="size-12 [&_svg]:size-6">
          <FolderKanban />
        </Badge>
      </div>
    ),
    title: "Find your way around",
    body: (
      <>
        <p>
          Your <strong className="text-fg">tasks</strong> and today&apos;s <strong className="text-fg">schedule</strong> sit on the left. Tap the glowing circle to <strong className="text-fg">talk</strong> to Alfred, or type.
        </p>
        <p className="mt-3">
          Click <strong className="text-fg">Projects</strong> to open your six workspaces — each one has its own tabs for things like clients, bookings, documents and figures.
        </p>
      </>
    ),
  },
  {
    key: "settings",
    art: (
      <Badge className="size-16 [&_svg]:size-7">
        <SettingsIcon />
      </Badge>
    ),
    title: "Make it yours",
    body: (
      <>
        <p>
          Open <strong className="text-fg">Settings</strong> to change your name, how Alfred speaks, your privacy, and whether you see the calm <strong className="text-fg">minimal</strong> view or the full <strong className="text-fg">dashboard</strong>.
        </p>
        <p className="mt-3">
          It&apos;s also where you add <strong className="text-fg">API keys</strong> — more on those next.
        </p>
      </>
    ),
    settingsLink: true,
  },
  {
    key: "keys",
    art: (
      <Badge className="size-16 [&_svg]:size-7">
        <KeyRound />
      </Badge>
    ),
    title: "What's an API key?",
    body: (
      <>
        <p>
          An <strong className="text-fg">API key</strong> is simply a password that lets Alfred use a service from another company — like a natural, human-sounding voice.
        </p>
        <p className="mt-3">
          Arun has already popped in a <strong className="text-fg">voice key</strong> (from a company called <strong className="text-fg">ElevenLabs</strong>) so Alfred speaks beautifully from day one. It&apos;s only there to get you going and will <strong className="text-fg">expire before long</strong> — when the voice stops working, make your own (quick, and free to start) and paste it into <strong className="text-fg">Settings → API keys</strong>.
        </p>
      </>
    ),
  },
  {
    key: "connect",
    art: (
      <Badge className="size-16 [&_svg]:size-7">
        <Sparkles />
      </Badge>
    ),
    title: "Connect it to your world",
    body: (
      <>
        <p>
          Nothing&apos;s linked to the real world yet. When you&apos;re ready to connect your <strong className="text-fg">email, WhatsApp, calendar</strong> and more — or to add and rename workspaces — the easiest way is to open Alfred in <strong className="text-fg">Claude Code</strong> and simply tell <strong className="text-fg">Claude</strong> what you&apos;d like.
        </p>
        <p className="mt-3 rounded-xl border border-line bg-surface-2/60 px-3 py-2 text-[12.5px] text-muted">
          <strong className="text-fg-2">Arun&apos;s tip:</strong> when you set Alfred up, start a Claude Code session, then just ask Claude to connect you and tailor Alfred to your life.
        </p>
      </>
    ),
  },
];

export function WelcomeTour() {
  const [open, setOpen] = React.useState(false);
  const [step, setStep] = React.useState(0);

  // First run (per browser): open shortly after the page settles.
  React.useEffect(() => {
    if (readLocal(SEEN_KEY, false)) return;
    const id = window.setTimeout(() => setOpen(true), 400);
    return () => window.clearTimeout(id);
  }, []);

  // "Replay the welcome tour" from Settings.
  React.useEffect(() => {
    const show = () => {
      setStep(0);
      setOpen(true);
    };
    window.addEventListener(WELCOME_TOUR_EVENT, show);
    return () => window.removeEventListener(WELCOME_TOUR_EVENT, show);
  }, []);

  const finish = React.useCallback(() => {
    writeLocal(SEEN_KEY, true);
    setOpen(false);
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, finish]);

  if (!open) return null;

  const slide = SLIDES[step];
  const last = step === SLIDES.length - 1;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Welcome to Alfred" className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 animate-fade-in bg-black/60 backdrop-blur-[2px]" onClick={finish} />
      <div className="card animate-fade-in relative z-10 flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden !rounded-2xl shadow-float">
        <div className="flex shrink-0 flex-col items-center gap-4 bg-gradient-to-b from-accent-soft to-transparent px-6 pt-8 pb-5 text-center">
          {slide.art}
          <h2 className="text-[20px] font-semibold tracking-tight text-fg">{slide.title}</h2>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 text-center text-[14px] leading-relaxed text-fg-2">
          {slide.body}
          {slide.settingsLink && (
            <div className="pt-3">
              <Button asChild variant="secondary" size="sm">
                <Link href="/settings" onClick={finish}>
                  <SettingsIcon /> Open Settings
                </Link>
              </Button>
            </div>
          )}
        </div>
        <div className="flex shrink-0 justify-center gap-1.5 pt-4 pb-1">
          {SLIDES.map((s, i) => (
            <span key={s.key} className={cn("h-1.5 rounded-full transition-all", i === step ? "w-5 bg-accent" : "w-1.5 bg-line")} aria-hidden />
          ))}
        </div>
        <div className="mt-2 flex shrink-0 items-center justify-between gap-3 border-t border-line px-5 py-3">
          {last ? (
            <span />
          ) : (
            <button onClick={finish} className="text-[13px] text-muted transition hover:text-fg">
              Skip
            </button>
          )}
          <div className="flex gap-2">
            {step > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setStep((s) => s - 1)}>
                Back
              </Button>
            )}
            {last ? (
              <Button variant="primary" size="sm" onClick={finish}>
                Start using Alfred
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={() => setStep((s) => s + 1)}>
                Next
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
