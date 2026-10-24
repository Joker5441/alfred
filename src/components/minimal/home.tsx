"use client";

/**
 * The minimal home: a big greeting and a voice orb in the centre, tasks and
 * today's schedule on the left, London Visual Diary below, projects on the right.
 * Everything reads the same data as the classic dashboard.
 */
import { ArrowRight, ArrowUp, Mic, Plus } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { ProposalCard } from "@/components/alfred/chat";
import { AreaTrend } from "@/components/shared/charts";
import { ProjectDot, ProjectIcon } from "@/components/shared/project-bits";
import { TaskCheckbox } from "@/components/shared/tasks";
import { DemoBadge } from "@/components/ui/primitives";
import { buildBriefing } from "@/core/briefing";
import { toISODate } from "@/core/dates";
import { capitalise, countOf, fmtDate, fmtDue, fmtLongDate, fmtNumber, fmtPercent, fmtTime, partOfDay } from "@/core/format";
import { isProjectIncluded } from "@/core/privacy";
import { itemsOnDay, lvdKpis, openTasks, projectById, sortTasksSmart } from "@/core/queries";
import { useSpeechRecognition } from "@/hooks/use-speech";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";
import { useChat } from "@/store/chat-store";
import { useUi } from "@/store/ui-store";

type OrbMode = "idle" | "listening" | "thinking" | "speaking";

/* ------------------------------------------------------------------ */
/* Centre: greeting + voice                                            */
/* ------------------------------------------------------------------ */

function Greeting() {
  const { state, scoped, now, excluded } = useAlfred();
  const b = React.useMemo(
    () => buildBriefing(scoped, now, { userName: state.settings.userName, excludedNames: excluded.map((p) => p.shortName) }),
    [scoped, now, state.settings.userName, excluded],
  );
  const dueToday = b.counts.tasksDue - b.counts.overdue;
  const summary = [
    countOf(b.counts.meetings, "meeting"),
    `${countOf(dueToday, "task")} due today`,
    ...(b.counts.overdue ? [`${countOf(b.counts.overdue, "task")} overdue`] : []),
    `${countOf(b.counts.attention, "thing")} ${b.counts.attention === 1 ? "needs" : "need"} you`,
  ];
  return (
    <div className="animate-rise text-center">
      <p className="text-[14px] text-muted">{fmtLongDate(now)}</p>
      <h1 className="mt-3 text-[44px] leading-[1.02] font-semibold tracking-[-0.045em] text-fg sm:text-[64px] @5xl:text-[76px]">
        Good {partOfDay(now)}, {state.settings.userName}.
      </h1>
      <p className="mt-4 text-[15.5px] text-fg-2">{capitalise(summary.join(" · "))}</p>
    </div>
  );
}

function VoiceBars({ slow }: { slow?: boolean }) {
  return (
    <span className="flex h-12 items-center gap-[6px]" aria-hidden>
      {[0.55, 0.9, 1, 0.75, 0.5].map((h, i) => (
        <span
          key={i}
          className="block w-[5px] origin-center rounded-full bg-gradient-to-t from-[var(--orb-a)] via-[var(--orb-b)] to-[var(--orb-c)]"
          style={{ height: `${h * 48}px`, animation: `voice-bar ${slow ? 1.3 : 0.85}s ease-in-out ${i * 0.13}s infinite` }}
        />
      ))}
    </span>
  );
}

/** The big circle. Tap to talk; it shows when Alfred is listening, thinking or speaking. */
function VoiceOrb({ mode, onClick, label }: { mode: OrbMode; onClick: () => void; label: string }) {
  const active = mode !== "idle";
  const conic = "conic-gradient(from 0deg, var(--orb-a), var(--orb-b), var(--orb-c), var(--orb-a))";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={mode === "listening"}
      className="group relative flex size-[208px] items-center justify-center rounded-full transition-transform duration-300 hover:scale-[1.02] active:scale-[0.99] sm:size-[236px]"
    >
      <span aria-hidden className={cn("absolute -inset-10 rounded-full blur-3xl transition-opacity duration-500", active ? "opacity-60" : "opacity-30")} style={{ background: conic, animation: "orb-spin 14s linear infinite" }} />
      {mode === "listening" && (
        <>
          <span aria-hidden className="absolute inset-0 rounded-full border-2 border-[var(--orb-a)]" style={{ animation: "orb-ring 1.6s ease-out infinite" }} />
          <span aria-hidden className="absolute inset-0 rounded-full border-2 border-[var(--orb-b)]" style={{ animation: "orb-ring 1.6s ease-out 0.8s infinite" }} />
        </>
      )}
      <span aria-hidden className="absolute inset-0 rounded-full" style={{ background: conic, animation: `orb-spin ${mode === "thinking" ? "1.4s" : "10s"} linear infinite` }} />
      <span aria-hidden className="absolute inset-[3px] rounded-full bg-bg" />
      <span aria-hidden className="absolute inset-[3px] rounded-full bg-[radial-gradient(circle_at_50%_30%,color-mix(in_oklab,var(--orb-b)_18%,transparent),transparent_62%)]" />
      <span className="relative flex items-center justify-center">
        {mode === "idle" && <Mic className="size-10 text-fg transition-transform duration-300 group-hover:scale-110" strokeWidth={1.6} />}
        {(mode === "listening" || mode === "speaking") && <VoiceBars slow={mode === "speaking"} />}
        {mode === "thinking" && (
          <span className="flex gap-1.5" aria-hidden>
            {[0, 1, 2].map((i) => (
              <span key={i} className="size-2 rounded-full bg-fg-2" style={{ animation: `typing 1.2s ${i * 0.15}s infinite` }} />
            ))}
          </span>
        )}
      </span>
    </button>
  );
}

function plain(text: string, max: number): string {
  const t = text.replace(/\*\*/g, "").replace(/^\s*[>•]\s?/gm, "").replace(/\s*\n+\s*/g, " ").trim();
  if (t.length <= max) return t;
  return `${t.slice(0, t.lastIndexOf(" ", max)).replace(/[,;:]$/, "")}…`;
}

function VoiceCentre() {
  const { messages, thinking, send, setOpen, speech } = useChat();
  const [typing, setTyping] = React.useState(false);
  const [value, setValue] = React.useState("");
  const voice = useSpeechRecognition((text) => void send(text, { speak: true }));
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const mode: OrbMode = voice.listening ? "listening" : thinking ? "thinking" : speech.speaking ? "speaking" : "idle";

  const onOrb = () => {
    if (speech.speaking) return speech.cancel();
    if (voice.listening) return voice.stop();
    if (!voice.supported) return setTyping(true);
    voice.start();
  };
  const caption =
    mode === "listening"
      ? voice.interim || "Listening…"
      : mode === "thinking"
        ? "Thinking…"
        : mode === "speaking"
          ? "Speaking · tap to stop"
          : voice.supported
            ? "Tap to talk to Alfred"
            : "Tap to type to Alfred";

  return (
    <div className="mt-12 flex w-full flex-col items-center">
      <VoiceOrb mode={mode} onClick={onOrb} label={mode === "listening" ? "Stop listening" : mode === "speaking" ? "Stop speaking" : "Talk to Alfred"} />
      <p className={cn("mt-7 min-h-6 max-w-md text-center text-[15px]", mode === "listening" && voice.interim ? "text-fg" : "text-muted")} aria-live="polite">
        {caption}
      </p>
      {voice.error && <p className="mt-1 max-w-md text-center text-[12.5px] text-critical">{voice.error}</p>}

      {lastAssistant && mode !== "listening" && (
        <div key={lastAssistant.id} className="mt-5 w-full max-w-xl animate-fade-in text-center">
          {lastUser && <p className="text-[13px] text-muted">“{plain(lastUser.text, 90)}”</p>}
          <p className={cn("mt-2 text-[16px] leading-relaxed", lastAssistant.error ? "text-critical" : "text-fg")}>{plain(lastAssistant.text, 280)}</p>
          {lastAssistant.reply?.proposal && (
            <div className="mx-auto max-w-md text-left">
              <ProposalCard message={lastAssistant} />
            </div>
          )}
          <button onClick={() => setOpen(true)} className="mt-3 text-[13px] text-muted underline-offset-4 transition hover:text-fg hover:underline">
            Open the conversation
          </button>
        </div>
      )}

      {typing ? (
        <form
          className="mt-6 flex w-full max-w-md items-center gap-2 border-b border-line-strong pb-2 focus-within:border-accent"
          onSubmit={(e) => {
            e.preventDefault();
            if (!value.trim()) return;
            void send(value);
            setValue("");
          }}
        >
          <input
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Ask Alfred anything…"
            aria-label="Ask Alfred"
            className="min-w-0 flex-1 bg-transparent text-[15px] text-fg placeholder:text-muted outline-none"
          />
          <button type="submit" disabled={!value.trim()} className="flex size-8 items-center justify-center rounded-full bg-fg text-bg transition disabled:opacity-25" aria-label="Send">
            <ArrowUp className="size-4" />
          </button>
        </form>
      ) : (
        <button onClick={() => setTyping(true)} className="mt-4 text-[13px] text-muted underline-offset-4 transition hover:text-fg hover:underline">
          or type instead
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Left: tasks and today                                               */
/* ------------------------------------------------------------------ */

function Bar({ title, meta, action, footer, children }: { title: string; meta?: string; action?: React.ReactNode; footer?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="animate-rise rounded-[28px] border border-line bg-surface/50 p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[13px] font-semibold text-fg">
          {title}
          {meta && <span className="ml-2 font-normal text-muted">{meta}</span>}
        </h2>
        {action}
      </div>
      {children}
      {footer && <div className="mt-3 border-t border-line pt-3">{footer}</div>}
    </section>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-[12.5px] text-muted transition hover:text-fg">
      {children} <ArrowRight className="size-3.5" />
    </Link>
  );
}

function TasksBar() {
  const { scoped, state, now, dispatch } = useAlfred();
  const { openTask, openNewTask } = useUi();
  const today = toISODate(now);
  const open = sortTasksSmart(openTasks(scoped), now);
  const due = open.filter((t) => t.dueDate && t.dueDate <= today);
  const shown = (due.length ? due : open).slice(0, 7);
  return (
    <Bar
      title="Tasks"
      meta={due.length ? `${due.length} due` : `${open.length} open`}
      action={
        <button onClick={() => openNewTask()} className="rounded-full p-1 text-muted transition hover:bg-surface-2 hover:text-fg" aria-label="New task">
          <Plus className="size-4" />
        </button>
      }
      footer={<FooterLink href="/tasks">All tasks</FooterLink>}
    >
      {shown.length === 0 && <p className="py-2 text-[13px] text-muted">Nothing to do. Enjoy it.</p>}
      <ul className="space-y-0.5">
        {shown.map((t) => {
          const project = projectById(state, t.projectId);
          const dueInfo = fmtDue(t.dueDate, now);
          return (
            <li key={t.id} className="-mx-2 flex items-start gap-3 rounded-xl px-2 py-1.5 transition hover:bg-surface-2/60">
              <div className="pt-[2px]">
                <TaskCheckbox task={t} onToggle={() => dispatch({ type: "task.complete", taskId: t.id })} />
              </div>
              <button onClick={() => openTask(t.id)} className="min-w-0 flex-1 text-left">
                <span className="block text-[13.5px] leading-snug text-fg">{t.title}</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-muted">
                  <ProjectDot project={project} className="size-1.5" />
                  {project?.shortName}
                  {dueInfo.tone === "overdue" && <span className="text-critical">· overdue</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Bar>
  );
}

function TodayBar() {
  const { scoped, state, now } = useAlfred();
  const { openEvent } = useUi();
  const items = itemsOnDay(scoped, toISODate(now)).filter((e) => !e.allDay);
  return (
    <Bar title="Today" meta={items.length ? countOf(items.length, "item") : undefined} footer={<FooterLink href="/calendar">Calendar</FooterLink>}>
      {items.length === 0 && <p className="py-2 text-[13px] text-muted">Nothing scheduled today.</p>}
      <ol className="space-y-0.5">
        {items.map((e) => {
          const past = new Date(e.end) <= now;
          const current = new Date(e.start) <= now && !past;
          return (
            <li key={e.id}>
              <button onClick={() => openEvent(e.id)} className={cn("-mx-2 flex w-[calc(100%+1rem)] items-start gap-3 rounded-xl px-2 py-1.5 text-left transition hover:bg-surface-2/60", past && "opacity-45")}>
                <span className="w-11 shrink-0 pt-[1px] text-[12.5px] text-fg-2 tabular-nums">{fmtTime(e.start)}</span>
                <ProjectDot project={projectById(state, e.projectId)} className="mt-[7px] size-1.5" />
                <span className="min-w-0 flex-1 text-[13.5px] leading-snug text-fg">
                  {e.title}
                  {current && <span className="ml-1.5 text-[11px] font-semibold text-critical">now</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </Bar>
  );
}

/* ------------------------------------------------------------------ */
/* Below: London Visual Diary                                          */
/* ------------------------------------------------------------------ */

function Stat({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[12px] text-muted">{label}</p>
      <p className="mt-0.5 text-[22px] font-semibold tracking-tight text-fg tabular-nums">{value}</p>
      {note && <p className="truncate text-[11.5px] text-fg-2">{note}</p>}
    </div>
  );
}

function LvdStrip() {
  const { scoped, state, now } = useAlfred();
  const k = lvdKpis(scoped, now);
  const project = projectById(state, "lvd");
  if (!k || !project || !isProjectIncluded(state.settings, project)) return null;
  const data = scoped.metrics.slice(-30).map((m) => ({ label: fmtDate(m.date), value: m.followers }));
  return (
    <Link href="/projects/lvd" className="group mt-14 block w-full max-w-3xl animate-rise rounded-[28px] border border-line bg-surface/50 p-5 transition hover:border-line-strong">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-[13px] font-semibold text-fg">
          <ProjectDot project={project} /> London Visual Diary
          <ArrowRight className="size-3.5 text-muted transition group-hover:translate-x-0.5 group-hover:text-fg" />
        </p>
        <DemoBadge label="Demo analytics" />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-5 sm:grid-cols-4">
        <Stat label="Followers" value={fmtNumber(k.followers)} note={`+${fmtNumber(k.followers7d)} this week`} />
        <Stat label="Engagement" value={fmtPercent(k.engagement7d)} note="last 7 days" />
        <Stat label="Website visitors" value={fmtNumber(k.visitors30d)} note="last 30 days" />
        <Stat label="Enquiries" value={k.enquiries30d} note={`${k.newEnquiries} awaiting reply`} />
      </div>
      <AreaTrend data={data} color="var(--p-orange)" height={64} showAxis={false} className="mt-4" />
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Right: projects                                                     */
/* ------------------------------------------------------------------ */

function ProjectsButton() {
  const { state } = useAlfred();
  const projects = state.projects.filter((p) => p.status === "active");
  return (
    <Link
      href="/projects"
      className="group flex w-full animate-rise flex-col gap-8 rounded-[28px] border border-line bg-surface/50 p-5 transition hover:border-line-strong hover:bg-surface"
    >
      <div className="grid grid-cols-3 gap-2">
        {projects.slice(0, 6).map((p) => (
          <ProjectIcon key={p.id} project={p} className="aspect-square size-full rounded-2xl" />
        ))}
      </div>
      <div className="flex items-end justify-between gap-2">
        <div>
          <p className="text-[19px] font-semibold tracking-tight text-fg">Projects</p>
          <p className="text-[13px] text-muted">{countOf(projects.length, "workspace")}</p>
        </div>
        <span className="flex size-9 items-center justify-center rounded-full bg-fg text-bg transition group-hover:translate-x-0.5">
          <ArrowRight className="size-4" />
        </span>
      </div>
    </Link>
  );
}

/* ------------------------------------------------------------------ */

export function MinimalHome() {
  return (
    <div className="mx-auto max-w-[1440px] @container">
      <div className="grid gap-6 pt-2 @5xl:grid-cols-[288px_minmax(0,1fr)_224px] @5xl:gap-12 @5xl:pt-6">
        <section className="order-1 flex flex-col items-center @5xl:order-2" aria-label="Alfred">
          <Greeting />
          <VoiceCentre />
          <LvdStrip />
        </section>
        <aside className="order-2 space-y-5 @5xl:order-1" aria-label="Tasks and schedule">
          <TasksBar />
          <TodayBar />
        </aside>
        <aside className="order-3 @5xl:sticky @5xl:top-24 @5xl:self-start" aria-label="Projects">
          <ProjectsButton />
        </aside>
      </div>
    </div>
  );
}
