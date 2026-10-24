"use client";

/**
 * Reusable workspace sections. Specialised workspaces compose these, and
 * generic (user-created) workspaces are built entirely from them.
 */
import { AlertTriangle, Check, CheckCircle2, Circle, Clock3, Copy, Download, FileSpreadsheet, FileText, Flag, Link2, Mail, NotebookPen, Pin, Plus, Presentation, Sparkles, Trash2, Users, Workflow } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { TaskList } from "@/components/shared/tasks";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/overlays";
import { Badge, Card, CardHeader, EmptyState, Input, Label, Progress, Textarea } from "@/components/ui/primitives";
import { colorTokens } from "@/config/colors";
import { addDaysISO, toISODate } from "@/core/dates";
import { fmtDate, fmtDay, fmtDayLower, fmtRelative, fmtTime } from "@/core/format";
import { calendarItems, projectStats, sortTasksSmart } from "@/core/queries";
import type { DocumentStatus, MilestoneStatus, Project, ProjectDocument, Risk } from "@/core/types";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";
import { useUi } from "@/store/ui-store";

/* Stats strip --------------------------------------------------------- */

export function StatStrip({ items }: { items: { label: string; value: React.ReactNode; hint?: string; tone?: "critical" | "good" }[] }) {
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4">
      {items.map((i) => (
        <div key={i.label} className="bg-surface px-4 py-3.5">
          <p className="text-[12px] text-muted">{i.label}</p>
          <p className={cn("mt-1 text-[22px] font-semibold tracking-tight text-fg tabular-nums", i.tone === "critical" && "text-critical")}>{i.value}</p>
          {i.hint && <p className="text-[12px] text-muted">{i.hint}</p>}
        </div>
      ))}
    </div>
  );
}

export function ProjectStats({ project }: { project: Project }) {
  const { scoped, now } = useAlfred();
  const s = projectStats(scoped, project.id, now);
  return (
    <StatStrip
      items={[
        { label: "Open tasks", value: s.open, hint: `${s.done} completed` },
        { label: "Due today", value: s.dueToday, hint: s.overdue ? `${s.overdue} overdue` : "none overdue", tone: s.overdue ? "critical" : undefined },
        { label: "Progress", value: `${s.progress}%`, hint: "based on milestones" },
        { label: "Next up", value: s.nextEvent ? fmtDay(s.nextEvent.start, now) : "—", hint: s.nextEvent ? `${s.nextEvent.title}` : "nothing scheduled" },
      ]}
    />
  );
}

/* Tasks ------------------------------------------------------------- */

export function TasksSection({ project, title = "Tasks", tag, showDone = true }: { project: Project; title?: string; tag?: string; showDone?: boolean }) {
  const { scoped, now } = useAlfred();
  const { openNewTask } = useUi();
  const all = scoped.tasks.filter((t) => t.projectId === project.id && (!tag || t.tags.includes(tag)));
  const open = sortTasksSmart(all.filter((t) => t.status !== "done"), now);
  const done = all.filter((t) => t.status === "done").sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  const [showCompleted, setShowCompleted] = React.useState(false);
  return (
    <Card>
      <CardHeader
        title={title}
        description={`${open.length} open · ${done.length} done · also shown in your unified to-do list`}
        icon={<CheckCircle2 />}
        action={
          <Button size="sm" variant="secondary" onClick={() => openNewTask({ projectId: project.id })}>
            <Plus /> Add task
          </Button>
        }
      />
      <div className="px-2 pb-3">
        <TaskList tasks={open} showProject={false} empty={<EmptyState title="No open tasks" description="Add one, or ask Alfred to create it." />} />
        {showDone && done.length > 0 && (
          <div className="mt-2 border-t border-line pt-2">
            <button onClick={() => setShowCompleted(!showCompleted)} className="px-3 py-1 text-[12.5px] text-muted hover:text-fg">
              {showCompleted ? "Hide" : "Show"} {done.length} completed
            </button>
            {showCompleted && <TaskList tasks={done} showProject={false} dense />}
          </div>
        )}
      </div>
    </Card>
  );
}

/* Milestones / timeline ------------------------------------------------ */

const MS_STYLE: Record<MilestoneStatus, { label: string; icon: React.ReactNode; tone: string }> = {
  done: { label: "Done", icon: <Check />, tone: "bg-good text-white border-good" },
  in_progress: { label: "In progress", icon: <Clock3 />, tone: "bg-accent-soft text-accent border-accent/40" },
  at_risk: { label: "At risk", icon: <AlertTriangle />, tone: "bg-warning/15 text-[var(--status-warning)] border-warning/40" },
  blocked: { label: "Blocked", icon: <AlertTriangle />, tone: "bg-critical/15 text-critical border-critical/40" },
  upcoming: { label: "Upcoming", icon: <Circle />, tone: "bg-surface-2 text-muted border-line-strong" },
};

export function MilestoneTimeline({ project, title = "Milestones & timeline" }: { project: Project; title?: string }) {
  const { scoped, dispatch, now } = useAlfred();
  const [adding, setAdding] = React.useState(false);
  const [name, setName] = React.useState("");
  const [due, setDue] = React.useState(addDaysISO(toISODate(now), 14));
  const items = scoped.milestones.filter((m) => m.projectId === project.id).sort((a, b) => a.order - b.order);
  const done = items.filter((m) => m.status === "done").length;
  return (
    <Card>
      <CardHeader
        title={title}
        description={items.length ? `${done} of ${items.length} complete` : "No milestones yet"}
        icon={<Flag />}
        action={
          <Button size="sm" variant="ghost" onClick={() => setAdding(true)}>
            <Plus /> Add
          </Button>
        }
      />
      <div className="px-5 pb-5">
        {items.length > 0 && <Progress value={(done / items.length) * 100} color={colorTokens(project.color).css} className="mb-5" />}
        <ol className="relative">
          {items.map((m, i) => {
            const st = MS_STYLE[m.status];
            return (
              <li key={m.id} className="relative flex gap-4 pb-5 last:pb-0">
                {i < items.length - 1 && <span className={cn("absolute top-7 bottom-0 left-[13px] w-px", m.status === "done" ? "bg-good/50" : "bg-line")} />}
                <span className={cn("relative z-[1] flex size-7 shrink-0 items-center justify-center rounded-full border [&_svg]:size-3.5", st.tone)}>{st.icon}</span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className={cn("text-[13.5px] font-medium", m.status === "done" ? "text-fg-2" : "text-fg")}>{m.title}</p>
                    <Badge tone={m.status === "done" ? "good" : m.status === "at_risk" ? "warning" : m.status === "blocked" ? "critical" : m.status === "in_progress" ? "accent" : "neutral"}>{st.label}</Badge>
                  </div>
                  <p className="mt-0.5 text-[12.5px] text-muted">
                    {m.status === "done" ? `Completed ${fmtDate(m.completedAt ?? m.dueDate)}` : `Target ${fmtDate(m.dueDate)} · ${fmtDay(m.dueDate, now)}`}
                  </p>
                  {m.description && <p className="mt-1 text-[12.5px] leading-relaxed text-fg-2">{m.description}</p>}
                  {m.status !== "done" && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {m.status !== "in_progress" && (
                        <button className="rounded-md border border-line px-2 py-0.5 text-[11.5px] text-fg-2 hover:text-fg" onClick={() => dispatch({ type: "milestone.setStatus", milestoneId: m.id, status: "in_progress" })}>
                          Start
                        </button>
                      )}
                      <button className="rounded-md border border-line px-2 py-0.5 text-[11.5px] text-fg-2 hover:text-fg" onClick={() => dispatch({ type: "milestone.setStatus", milestoneId: m.id, status: "done" })}>
                        Mark done
                      </button>
                      {m.status !== "at_risk" && (
                        <button className="rounded-md border border-line px-2 py-0.5 text-[11.5px] text-fg-2 hover:text-fg" onClick={() => dispatch({ type: "milestone.setStatus", milestoneId: m.id, status: "at_risk" })}>
                          Flag at risk
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        {!items.length && <EmptyState icon={<Flag />} title="No milestones" description="Add key dates to see a timeline." />}
      </div>
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent title="Add milestone">
          <form
            className="space-y-4 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              void dispatch({ type: "milestone.create", projectId: project.id, title: name.trim(), dueDate: due });
              setName("");
              setAdding(false);
            }}
          >
            <div>
              <Label htmlFor="ms-name">Milestone</Label>
              <Input id="ms-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Pilot episode recorded" />
            </div>
            <div>
              <Label htmlFor="ms-due">Target date</Label>
              <Input id="ms-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="primary">
                Add milestone
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

/* Documents ------------------------------------------------------------ */

const DOC_STATUS: Record<DocumentStatus, { label: string; tone: "good" | "warning" | "critical" | "neutral" | "accent" }> = {
  not_started: { label: "Not started", tone: "neutral" },
  draft: { label: "Draft", tone: "accent" },
  in_review: { label: "In review", tone: "warning" },
  approved: { label: "Approved", tone: "good" },
  signed: { label: "Signed", tone: "good" },
  received: { label: "Received", tone: "good" },
  outstanding: { label: "Outstanding", tone: "critical" },
  sent: { label: "Sent", tone: "good" },
};

function DocIcon({ doc }: { doc: ProjectDocument }) {
  const icon = doc.format === "xlsx" ? <FileSpreadsheet /> : doc.format === "pptx" ? <Presentation /> : doc.format === "vsdx" ? <Workflow /> : <FileText />;
  return <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2 text-fg-2 [&_svg]:size-4">{icon}</span>;
}

export function DocumentsSection({ project, title = "Documents", filter }: { project: Project; title?: string; filter?: (d: ProjectDocument) => boolean }) {
  const { scoped, now } = useAlfred();
  const docs = scoped.documents.filter((d) => d.projectId === project.id && (!filter || filter(d)));
  return (
    <Card>
      <CardHeader title={title} description="Fictional document records: no real files are stored" icon={<FileText />} />
      <div className="divide-y divide-line border-t border-line">
        {docs.length === 0 && <EmptyState title="No documents yet" />}
        {docs.map((d) => (
          <div key={d.id} className="flex items-center gap-3 px-5 py-3">
            <DocIcon doc={d} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-medium text-fg">
                {d.title}
                {d.version && <span className="ml-1.5 text-[12px] font-normal text-muted">v{d.version}</span>}
              </p>
              <p className="truncate text-[12px] text-muted">
                {d.owner ? `${d.owner} · ` : ""}updated {fmtRelative(d.updatedAt, now)}
                {d.dueDate ? ` · due ${fmtDayLower(d.dueDate, now)}` : ""}
              </p>
              {d.note && <p className="mt-0.5 text-[12px] text-fg-2">{d.note}</p>}
            </div>
            <Badge tone={DOC_STATUS[d.status].tone}>{DOC_STATUS[d.status].label}</Badge>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* Risks ---------------------------------------------------------------- */

export function RisksSection({ project, title = "Risks, issues & dependencies" }: { project: Project; title?: string }) {
  const { scoped } = useAlfred();
  const risks = scoped.risks.filter((r) => r.projectId === project.id);
  const typeTone: Record<Risk["type"], "warning" | "critical" | "accent"> = { risk: "warning", issue: "critical", dependency: "accent" };
  return (
    <Card>
      <CardHeader title={title} description={`${risks.filter((r) => r.status !== "closed").length} open`} icon={<AlertTriangle />} />
      <div className="grid gap-3 px-5 pb-5 md:grid-cols-2">
        {risks.map((r) => (
          <div key={r.id} className="rounded-xl border border-line bg-surface-2/40 p-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={typeTone[r.type]} className="capitalize">
                {r.type}
              </Badge>
              <Badge tone={r.impact === "high" ? "critical" : r.impact === "medium" ? "warning" : "neutral"}>{r.impact} impact</Badge>
              {r.likelihood && <Badge tone="outline">{r.likelihood} likelihood</Badge>}
              <span className="ml-auto text-[11.5px] text-muted capitalize">{r.status}</span>
            </div>
            <p className="mt-2 text-[13.5px] font-medium text-fg">{r.title}</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-fg-2">{r.description}</p>
            {r.mitigation && <p className="mt-2 text-[12.5px] leading-relaxed text-muted">Mitigation: {r.mitigation}</p>}
            <p className="mt-2 text-[11.5px] text-muted">Owner: {r.owner}</p>
          </div>
        ))}
        {!risks.length && <EmptyState title="No risks logged" className="md:col-span-2" />}
      </div>
    </Card>
  );
}

/* People ---------------------------------------------------------------- */

export function PeopleSection({ project, title = "Stakeholders" }: { project: Project; title?: string }) {
  const { scoped } = useAlfred();
  const people = scoped.contacts.filter((c) => c.projectIds.includes(project.id));
  return (
    <Card>
      <CardHeader title={title} description="Fictional people" icon={<Users />} />
      <div className="grid gap-2 px-4 pb-4 sm:grid-cols-2">
        {people.map((c) => (
          <div key={c.id} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[13px] font-semibold text-fg-2">
              {c.name
                .split(/\s|&/)
                .filter(Boolean)
                .slice(0, 2)
                .map((w) => w[0])
                .join("")}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-medium text-fg">{c.name}</p>
              <p className="truncate text-[12px] text-muted">{c.role}</p>
              <p className="truncate text-[11.5px] text-muted">{c.email ?? c.phone ?? c.organisation}</p>
            </div>
          </div>
        ))}
        {!people.length && <EmptyState title="No contacts yet" className="sm:col-span-2" />}
      </div>
    </Card>
  );
}

/* Messages ---------------------------------------------------------------- */

export function MessagesSection({ project, title = "Communications" }: { project: Project; title?: string }) {
  const { scoped, now } = useAlfred();
  const messages = scoped.messages.filter((m) => m.projectId === project.id).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  return (
    <Card>
      <CardHeader title={title} description="Fictional messages · open one to draft a reply" icon={<Mail />} />
      <div className="divide-y divide-line border-t border-line">
        {messages.map((m) => (
          <Link key={m.id} href={`/inbox?message=${m.id}`} className="flex items-start gap-3 px-5 py-3 transition hover:bg-surface-2/60">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[12px] font-semibold text-fg-2">{m.fromName.charAt(0)}</span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center justify-between gap-2">
                <span className={cn("truncate text-[13.5px]", m.status === "unread" ? "font-semibold text-fg" : "text-fg")}>{m.fromName}</span>
                <span className="shrink-0 text-[11.5px] text-muted">{fmtRelative(m.receivedAt, now)}</span>
              </p>
              <p className="truncate text-[13px] text-fg-2">{m.subject}</p>
              <p className="truncate text-[12px] text-muted">{m.body.replace(/\n+/g, " ")}</p>
            </div>
            {m.status === "unread" && <span className="mt-2 size-2 rounded-full bg-accent" />}
            {m.status === "replied" && <Badge tone="good">Replied</Badge>}
          </Link>
        ))}
        {!messages.length && <EmptyState title="No messages" />}
      </div>
    </Card>
  );
}

/* Events ---------------------------------------------------------------- */

export function EventsSection({ project, title = "Upcoming", days = 21, filter }: { project: Project; title?: string; days?: number; filter?: (kind: string) => boolean }) {
  const { scoped, now } = useAlfred();
  const { openEvent } = useUi();
  const today = toISODate(now);
  const events = calendarItems(scoped).filter((e) => e.projectId === project.id && new Date(e.end) >= now && e.start.slice(0, 10) <= addDaysISO(today, days) && (!filter || filter(e.kind)));
  return (
    <Card>
      <CardHeader title={title} description={`Next ${days} days`} icon={<Clock3 />} />
      <div className="divide-y divide-line border-t border-line">
        {events.map((e) => (
          <button key={e.id} onClick={() => openEvent(e.id)} className="flex w-full items-center gap-4 px-5 py-3 text-left transition hover:bg-surface-2/60">
            <div className="w-16 shrink-0">
              <p className="text-[12.5px] font-medium text-fg">{fmtDay(e.start, now)}</p>
              <p className="text-[12px] text-muted tabular-nums">{e.allDay ? "All day" : fmtTime(e.start)}</p>
            </div>
            <span className={cn("h-8 w-[3px] rounded-full", colorTokens(project.color).fill)} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-medium text-fg">{e.title}</p>
              {e.location && <p className="truncate text-[12px] text-muted">{e.location}</p>}
            </div>
          </button>
        ))}
        {!events.length && <EmptyState title="Nothing coming up" />}
      </div>
    </Card>
  );
}

/* Notes ---------------------------------------------------------------- */

export function NotesSection({ project, title = "Notes & ideas" }: { project: Project; title?: string }) {
  const { scoped, dispatch } = useAlfred();
  const notes = scoped.notes.filter((n) => n.projectId === project.id).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  const [editing, setEditing] = React.useState<{ id?: string; title: string; body: string } | null>(null);
  return (
    <Card>
      <CardHeader
        title={title}
        icon={<NotebookPen />}
        action={
          <Button size="sm" variant="secondary" onClick={() => setEditing({ title: "", body: "" })}>
            <Plus /> New note
          </Button>
        }
      />
      <div className="grid gap-3 px-4 pb-4 md:grid-cols-2">
        {notes.map((n) => (
          <button key={n.id} onClick={() => setEditing({ id: n.id, title: n.title, body: n.body })} className="rounded-xl border border-line bg-surface-2/40 p-4 text-left transition hover:border-line-strong">
            <p className="flex items-center gap-1.5 text-[13.5px] font-semibold text-fg">
              {n.pinned && <Pin className="size-3.5 text-accent" />}
              {n.title}
            </p>
            <p className="mt-1.5 line-clamp-5 text-[12.5px] leading-relaxed whitespace-pre-wrap text-fg-2">{n.body}</p>
          </button>
        ))}
        {!notes.length && <EmptyState icon={<NotebookPen />} title="No notes yet" className="md:col-span-2" />}
      </div>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && (
          <DialogContent title={editing.id ? "Edit note" : "New note"} wide>
            <form
              className="space-y-3 p-5"
              onSubmit={(e) => {
                e.preventDefault();
                if (!editing.title.trim()) return;
                if (editing.id) void dispatch({ type: "note.update", noteId: editing.id, patch: { title: editing.title, body: editing.body } });
                else void dispatch({ type: "note.create", projectId: project.id, title: editing.title, body: editing.body });
                setEditing(null);
              }}
            >
              <Input autoFocus value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} placeholder="Title" aria-label="Note title" />
              <Textarea rows={10} value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} placeholder="Write anything…" aria-label="Note body" />
              <div className="flex justify-between">
                {editing.id ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-critical hover:text-critical"
                    onClick={() => {
                      void dispatch({ type: "note.delete", noteId: editing.id! });
                      setEditing(null);
                    }}
                  >
                    <Trash2 /> Delete
                  </Button>
                ) : (
                  <span />
                )}
                <Button type="submit" variant="primary">
                  Save note
                </Button>
              </div>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </Card>
  );
}

/* Build with Claude Code --------------------------------------------- */

const STEPS = [
  ["Describe", "Tell Alfred what you want this project to do, in plain English."],
  ["Specify", "Alfred turns it into a structured specification (below)."],
  ["Review", "You read it, edit it, and decide what's in the first version."],
  ["Build", "In a future version, Alfred hands the spec to Claude Code, which builds it on a separate branch."],
  ["Test & approve", "You try the new feature. Nothing goes live until you approve it."],
  ["Use", "The new capability appears inside this workspace."],
];

export function BuildSection({ project }: { project: Project }) {
  const { dispatch } = useAlfred();
  const [copied, setCopied] = React.useState(false);
  const spec = project.spec?.markdown;
  const copy = async () => {
    if (!spec) return;
    try {
      await navigator.clipboard.writeText(spec);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };
  const download = () => {
    if (!spec) return;
    const blob = new Blob([spec], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.id}-spec.md`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="space-y-5">
      <Card className="overflow-hidden">
        <div className="relative p-5">
          <div className="pointer-events-none absolute -top-16 -right-10 h-48 w-72 rounded-full bg-[radial-gradient(closest-side,var(--accent-soft),transparent)]" />
          <div className="relative flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-[15px] font-semibold text-fg">
                <Sparkles className="size-4 text-accent" /> Build with Claude Code
              </p>
              <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-fg-2">
                The long-term idea: describe a capability and Alfred coordinates Claude Code to build it. In this demo, Alfred prepares the specification. Building it is a step you take yourself in Claude Code.
              </p>
            </div>
            <Badge tone="demo">Simulation: Claude Code is not run from here</Badge>
          </div>
          <ol className="relative mt-5 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="rounded-xl border border-line bg-surface-2/40 p-3">
                <p className="flex items-center gap-1.5 text-[12px] font-semibold text-fg">
                  <span className={cn("flex size-5 items-center justify-center rounded-full text-[10.5px]", i < 3 ? "bg-accent text-white" : "bg-surface-3 text-muted")}>{i + 1}</span>
                  {title}
                </p>
                <p className="mt-1.5 text-[11.5px] leading-snug text-muted">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </Card>
      <Card>
        <CardHeader
          title="Project specification"
          description={spec ? "Copy this into a Claude Code session, or save it in the project's docs folder." : "Generate a specification from this project's description, goals and tasks."}
          icon={<FileText />}
          action={
            <div className="flex gap-1.5">
              <Button size="sm" variant="secondary" onClick={() => dispatch({ type: "project.generateSpec", projectId: project.id })}>
                <Sparkles /> {spec ? "Regenerate" : "Generate"}
              </Button>
              {spec && (
                <>
                  <Button size="sm" variant="secondary" onClick={copy}>
                    {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={download} aria-label="Download specification">
                    <Download />
                  </Button>
                </>
              )}
            </div>
          }
        />
        {spec ? (
          <div className="prose-alfred scroll-thin max-h-[560px] overflow-y-auto border-t border-line px-6 py-5 text-[13.5px] leading-relaxed text-fg-2 [&_h1]:mb-3 [&_h1]:text-[18px] [&_h1]:font-semibold [&_h1]:text-fg [&_h2]:mt-5 [&_h2]:mb-1.5 [&_h2]:text-[14px] [&_h2]:font-semibold [&_h2]:text-fg [&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-surface-2 [&_pre]:p-3">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{spec}</ReactMarkdown>
          </div>
        ) : (
          <EmptyState icon={<Link2 />} title="No specification yet" description="Press Generate to create one." />
        )}
      </Card>
    </div>
  );
}

