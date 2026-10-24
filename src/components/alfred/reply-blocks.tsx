"use client";

/** Rich cards under Alfred's replies. They render live records, so they stay up to date. */
import { ArrowRight, Check, KeyRound } from "lucide-react";
import Link from "next/link";
import { DueLabel, TaskRow } from "@/components/shared/tasks";
import { ProjectBadge, ProjectIcon } from "@/components/shared/project-bits";
import type { ReplyBlock } from "@/core/assistant/types";
import { fmtDay, fmtMoney, fmtRange, fmtRelative, fmtTime } from "@/core/format";
import { calendarItems, projectById, projectStats } from "@/core/queries";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";
import { useUi } from "@/store/ui-store";

export function ReplyBlocks({ blocks }: { blocks: ReplyBlock[] }) {
  return (
    <div className="mt-3 space-y-2">
      {blocks.map((b, i) => (
        <Block key={i} block={b} />
      ))}
    </div>
  );
}

function Frame({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-xl border border-line bg-surface", className)}>
      {title && <p className="border-b border-line px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{title}</p>}
      {children}
    </div>
  );
}

function Block({ block }: { block: ReplyBlock }) {
  const { state, scoped, now } = useAlfred();
  const { openEvent } = useUi();
  switch (block.type) {
    case "tasks": {
      const tasks = block.taskIds.map((id) => state.tasks.find((t) => t.id === id)).filter((t): t is NonNullable<typeof t> => !!t);
      if (!tasks.length) return null;
      return (
        <Frame title={block.title}>
          <div className="p-1">
            {tasks.map((t) => (
              <TaskRow key={t.id} task={t} dense />
            ))}
          </div>
        </Frame>
      );
    }
    case "events": {
      const all = calendarItems(scoped);
      const events = block.eventIds.map((id) => all.find((e) => e.id === id)).filter((e): e is NonNullable<typeof e> => !!e);
      if (!events.length) return null;
      return (
        <Frame title={block.title}>
          <div className="divide-y divide-line">
            {events.map((e) => (
              <button key={e.id} onClick={() => openEvent(e.id)} className="flex w-full items-center gap-3 px-3 py-2 text-left transition hover:bg-surface-2">
                <span className="w-12 shrink-0 text-[12px] tabular-nums text-muted">{e.allDay ? "All day" : fmtTime(e.start)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] text-fg">{e.title}</span>
                  <span className="flex items-center gap-2 text-[11.5px] text-muted">
                    {fmtDay(e.start, now)}
                    <ProjectBadge project={projectById(state, e.projectId)} />
                  </span>
                </span>
              </button>
            ))}
          </div>
        </Frame>
      );
    }
    case "messages": {
      const messages = block.messageIds.map((id) => state.messages.find((m) => m.id === id)).filter((m): m is NonNullable<typeof m> => !!m);
      return (
        <Frame title={block.title}>
          <div className="divide-y divide-line">
            {messages.map((m) => (
              <Link key={m.id} href={`/inbox?message=${m.id}`} className="block px-3 py-2 transition hover:bg-surface-2">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-[13px] font-medium text-fg">{m.fromName}</span>
                  <span className="shrink-0 text-[11.5px] text-muted">{fmtRelative(m.receivedAt, now)}</span>
                </span>
                <span className="block truncate text-[12.5px] text-fg-2">{m.subject}</span>
              </Link>
            ))}
          </div>
        </Frame>
      );
    }
    case "metrics":
      return (
        <Frame title={block.title}>
          <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
            {block.items.map((m) => (
              <div key={m.label} className="bg-surface px-3 py-2.5">
                <p className="truncate text-[11.5px] text-muted">{m.label}</p>
                <p className="mt-0.5 text-[16px] font-semibold tracking-tight text-fg tabular-nums">{m.value}</p>
                {m.delta && (
                  <p className="flex items-center gap-1 text-[11.5px] text-fg-2">
                    <span className={cn("size-1.5 rounded-full", m.tone === "up" ? "bg-good" : m.tone === "down" ? "bg-critical" : "bg-muted")} />
                    {m.delta}
                  </p>
                )}
              </div>
            ))}
          </div>
        </Frame>
      );
    case "booking": {
      const b = state.bookings.find((x) => x.id === block.bookingId);
      if (!b) return null;
      return (
        <Frame>
          <Link href="/projects/airbnb" className="flex items-center gap-3 px-3 py-2.5 transition hover:bg-surface-2">
            <span className="flex size-8 items-center justify-center rounded-lg border border-p-magenta/30 bg-p-magenta/10">
              <KeyRound className="size-4 text-p-magenta" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium text-fg">{b.guestName}</span>
              <span className="block text-[12px] text-muted">
                {fmtRange(b.checkIn, b.checkOut)} · {b.guests} guest{b.guests === 1 ? "" : "s"}
                {b.total ? ` · ${fmtMoney(b.total)}` : ""}
              </span>
            </span>
            <ArrowRight className="size-4 text-muted" />
          </Link>
        </Frame>
      );
    }
    case "project": {
      const p = projectById(state, block.projectId);
      if (!p) return null;
      const stats = projectStats(state, p.id, now);
      return (
        <Frame>
          <Link href={`/projects/${p.id}`} className="flex items-center gap-3 px-3 py-2.5 transition hover:bg-surface-2">
            <ProjectIcon project={p} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium text-fg">{p.name}</span>
              <span className="block text-[12px] text-muted">{stats.open} open tasks</span>
            </span>
            <ArrowRight className="size-4 text-muted" />
          </Link>
        </Frame>
      );
    }
    case "stages": {
      const stages = state.milestones.filter((m) => m.projectId === block.projectId).sort((a, b) => a.order - b.order);
      return (
        <Frame>
          <div className="flex items-center gap-1 overflow-x-auto px-3 py-3">
            {stages.map((s, i) => (
              <div key={s.id} className="flex shrink-0 items-center gap-1">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11.5px] whitespace-nowrap",
                    s.status === "done" ? "border-good/30 bg-good/10 text-fg-2" : s.status === "upcoming" ? "border-line text-muted" : "border-accent/40 bg-accent-soft font-medium text-fg",
                  )}
                >
                  {s.status === "done" && <Check className="size-3 text-good" />}
                  {s.title}
                </span>
                {i < stages.length - 1 && <span className="h-px w-3 bg-line-strong" />}
              </div>
            ))}
          </div>
          {stages.find((s) => s.status !== "done" && s.status !== "upcoming") && (
            <div className="border-t border-line px-3 py-1.5">
              <DueLabel dueDate={stages.find((s) => s.status !== "done" && s.status !== "upcoming")!.dueDate} />
            </div>
          )}
        </Frame>
      );
    }
    case "links":
      return (
        <div className="flex flex-wrap gap-1.5">
          {block.links.map((l) => (
            <Link key={l.href} href={l.href} className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-[12.5px] text-fg-2 transition hover:border-line-strong hover:text-fg">
              {l.label} <ArrowRight className="size-3.5" />
            </Link>
          ))}
        </div>
      );
    case "notice":
      return <p className={cn("rounded-lg border px-3 py-2 text-[12.5px]", block.tone === "warning" ? "border-warning/30 bg-warning/10" : "border-line bg-surface-2")}>{block.text}</p>;
  }
}
