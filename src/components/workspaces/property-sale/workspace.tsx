"use client";

import { AlertTriangle, Check, CheckSquare, Flag, Sparkles } from "lucide-react";
import { ActivityFeed } from "@/components/shared/activity-feed";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import { Card, CardHeader, Progress } from "@/components/ui/primitives";
import { toISODate } from "@/core/dates";
import { fmtDate, fmtDay, fmtDayLower } from "@/core/format";
import { flatSaleStatus } from "@/core/queries";
import type { Project } from "@/core/types";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";
import { useChat } from "@/store/chat-store";
import { DocumentsSection, MessagesSection, PeopleSection, TasksSection } from "../sections";

function StageTracker({ project }: { project: Project }) {
  const { scoped, now } = useAlfred();
  const s = flatSaleStatus(scoped, now, project.id);
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {project.details?.keyFacts && (
            <p className="text-[12px] text-muted">{project.details.keyFacts.slice(0, 2).map((f) => `${f.label}: ${f.value}`).join(" · ")}</p>
          )}
          <p className="mt-0.5 text-[15px] font-semibold text-fg">
            Current stage: {s.current?.title ?? "Complete"} <span className="font-normal text-muted">· {s.progress}% through</span>
          </p>
        </div>
        {s.exchange && (
          <div className="text-right">
            <p className="text-[12px] text-muted">Target exchange</p>
            <p className="text-[15px] font-semibold text-fg tabular-nums">
              {fmtDate(s.exchange.dueDate)} <span className="text-[12.5px] font-normal text-muted">· {s.daysToExchange} days</span>
            </p>
          </div>
        )}
      </div>
      <ol className="mt-5 grid grid-cols-3 gap-y-4 sm:grid-cols-6">
        {s.stages.map((st, i) => {
          const done = st.status === "done";
          const current = st.id === s.current?.id;
          return (
            <li key={st.id} className="relative flex flex-col items-center text-center">
              {i > 0 && <span className={cn("absolute top-3.5 right-1/2 -z-0 h-0.5 w-full", done || current ? "bg-p-violet" : "bg-line")} />}
              <span
                className={cn(
                  "relative z-[1] flex size-7 items-center justify-center rounded-full border-2 text-[11px] font-semibold",
                  done ? "border-p-violet bg-p-violet text-white" : current ? "border-p-violet bg-surface text-fg ring-4 ring-p-violet/20" : "border-line-strong bg-surface text-muted",
                )}
              >
                {done ? <Check className="size-3.5" /> : i + 1}
              </span>
              <p className={cn("mt-2 px-1 text-[12px] leading-tight", current ? "font-semibold text-fg" : done ? "text-fg-2" : "text-muted")}>{st.title}</p>
              <p className="mt-0.5 text-[11px] text-muted">{done ? fmtDate(st.completedAt ?? st.dueDate) : `target ${fmtDate(st.dueDate)}`}</p>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

function Blockers({ project }: { project: Project }) {
  const { scoped, now } = useAlfred();
  const { send, setOpen } = useChat();
  const s = flatSaleStatus(scoped, now, project.id);
  return (
    <Card>
      <CardHeader
        title="What's holding it up"
        icon={<AlertTriangle />}
        action={
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setOpen(true);
              void send("What's holding up the flat sale?");
            }}
          >
            <Sparkles /> Ask Alfred
          </Button>
        }
      />
      <div className="space-y-2 px-5 pb-5">
        {s.outstandingDocs.map((d) => (
          <div key={d.id} className="rounded-xl border border-critical/25 bg-critical/5 p-3">
            <p className="text-[13.5px] font-medium text-fg">{d.title}</p>
            <p className="mt-0.5 text-[12.5px] text-fg-2">
              Waiting on {d.owner}. {d.note}
            </p>
          </div>
        ))}
        {s.overdue.map((t) => (
          <div key={t.id} className="rounded-xl border border-warning/30 bg-warning/5 p-3">
            <p className="text-[13.5px] font-medium text-fg">Overdue: {t.title}</p>
            <p className="mt-0.5 text-[12.5px] text-fg-2">Was due {fmtDayLower(t.dueDate!, now)}</p>
          </div>
        ))}
        {!s.outstandingDocs.length && !s.overdue.length && <p className="text-[13px] text-muted">Nothing is blocking the sale right now.</p>}
      </div>
    </Card>
  );
}

function Checklist({ project }: { project: Project }) {
  const { scoped, dispatch } = useAlfred();
  const items = scoped.checklist.filter((c) => c.projectId === project.id).sort((a, b) => a.order - b.order);
  const groups = Array.from(new Set(items.map((i) => i.group)));
  const done = items.filter((i) => i.done).length;
  return (
    <Card>
      <CardHeader title="Sale checklist" description={`${done} of ${items.length} done`} icon={<CheckSquare />} />
      <div className="px-5 pb-5">
        <Progress value={(done / Math.max(items.length, 1)) * 100} color="var(--p-violet)" className="mb-4" />
        <div className="grid gap-5 md:grid-cols-2">
          {groups.map((g) => (
            <div key={g}>
              <p className="mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">{g}</p>
              <ul className="space-y-0.5">
                {items
                  .filter((i) => i.group === g)
                  .map((i) => (
                    <li key={i.id}>
                      <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13.5px] transition hover:bg-surface-2/60">
                        <input type="checkbox" checked={i.done} onChange={() => dispatch({ type: "checklist.toggle", itemId: i.id }, { toast: false })} className="size-4 accent-[var(--p-violet)]" />
                        <span className={cn(i.done ? "text-muted line-through" : "text-fg")}>{i.label}</span>
                      </label>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

function KeyDates({ project }: { project: Project }) {
  const { scoped, now } = useAlfred();
  const s = flatSaleStatus(scoped, now, project.id);
  const deadlines = [...s.tasks.filter((t) => t.dueDate).slice(0, 4).map((t) => ({ id: t.id, title: t.title, date: t.dueDate! })), ...s.stages.filter((m) => m.status !== "done").map((m) => ({ id: m.id, title: m.title, date: m.dueDate }))].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <Card>
      <CardHeader title="Upcoming deadlines" icon={<Flag />} />
      <ul className="divide-y divide-line border-t border-line">
        {deadlines.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
            <span className="truncate text-[13px] text-fg">{d.title}</span>
            <span className={cn("shrink-0 text-[12.5px] tabular-nums", d.date < toISODate(now) ? "font-medium text-critical" : "text-muted")}>{fmtDay(d.date, now)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function PropertySaleWorkspace({ project }: { project: Project }) {
  const { scoped } = useAlfred();
  return (
    <div className="space-y-5">
      <StageTracker project={project} />
      <Tabs defaultValue="overview" className="space-y-5">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="correspondence">Correspondence</TabsTrigger>
          <TabsTrigger value="checklist">Checklist</TabsTrigger>
          <TabsTrigger value="people">People</TabsTrigger>
          <TabsTrigger value="timeline">Activity</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <Blockers project={project} />
            <KeyDates project={project} />
          </div>
          <TasksSection project={project} title="Outstanding actions" />
        </TabsContent>
        <TabsContent value="documents">
          <DocumentsSection project={project} title="Important documents" />
        </TabsContent>
        <TabsContent value="correspondence">
          <MessagesSection project={project} title="Estate agent & solicitor correspondence" />
        </TabsContent>
        <TabsContent value="checklist">
          <Checklist project={project} />
        </TabsContent>
        <TabsContent value="people">
          <PeopleSection project={project} title="Agents, solicitors & buyers" />
        </TabsContent>
        <TabsContent value="timeline">
          <Card className="p-5">
            <ActivityFeed items={scoped.activity.filter((a) => a.projectId === project.id)} />
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
