"use client";

import {
  AlertCircle,
  ArrowRight,
  BellRing,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  FolderKanban,
  History,
  Home,
  KeyRound,
  Lock,
  Mail,
  PenLine,
  Plus,
  Sparkles,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { AlfredOrb } from "@/components/alfred/orb";
import { ActivityFeed } from "@/components/shared/activity-feed";
import { ProjectBadge, ProjectDot, ProjectIcon } from "@/components/shared/project-bits";
import { TaskList } from "@/components/shared/tasks";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/overlays";
import { Card, CardHeader, EmptyState, Progress } from "@/components/ui/primitives";
import { colorTokens } from "@/config/colors";
import { buildBriefing } from "@/core/briefing";
import { addDaysISO, toISODate } from "@/core/dates";
import { fmtDay, fmtRelative, fmtTime } from "@/core/format";
import { isProjectIncluded } from "@/core/privacy";
import { entityHref, itemsOnDay, openNotifications, openTasks, projectById, projectStats, sortTasksSmart } from "@/core/queries";
import type { AppNotification } from "@/core/types";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";
import { useChat } from "@/store/chat-store";
import { useUi } from "@/store/ui-store";

/* Daily briefing ------------------------------------------------------- */

export function BriefingCard() {
  const { state, scoped, now, excluded } = useAlfred();
  const { send, setOpen } = useChat();
  const b = React.useMemo(() => buildBriefing(scoped, now, { userName: state.settings.userName, excludedNames: excluded.map((p) => p.shortName) }), [scoped, now, state.settings.userName, excluded]);
  const icons: Record<string, React.ReactNode> = {
    schedule: <CalendarDays />,
    priorities: <ClipboardList />,
    attention: <BellRing />,
    projects: <FolderKanban />,
  };
  return (
    <Card className="animate-rise [animation-delay:100ms]">
      <CardHeader
        title="Daily briefing"
        description="Prepared by Alfred from your demo data"
        icon={<Sparkles />}
        action={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setOpen(true);
              void send("Give me my morning briefing");
            }}
          >
            Ask a follow-up <ArrowRight />
          </Button>
        }
      />
      <div className="grid gap-x-8 gap-y-5 px-5 pb-5 sm:grid-cols-2">
        {b.sections.map((s) => (
          <div key={s.id} className="min-w-0">
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted [&_svg]:size-3.5">
              {icons[s.id]}
              {s.title}
            </p>
            <ul className="space-y-1.5">
              {s.items.length === 0 && <li className="text-[13px] text-muted">Nothing here. Nice.</li>}
              {s.items.map((item, i) => (
                <li key={i} className="flex min-w-0 items-start gap-2 text-[13.5px] leading-snug">
                  {item.projectId ? <ProjectDot project={projectById(state, item.projectId)} className="mt-[6px]" /> : <span className="mt-[6px] size-2 shrink-0 rounded-full bg-line-strong" />}
                  {item.href ? (
                    <Link href={item.href} className={cn("min-w-0 text-fg-2 transition hover:text-fg", item.tone === "urgent" && "text-fg")}>
                      {item.text}
                    </Link>
                  ) : (
                    <span className="text-fg-2">{item.text}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {b.excludedNote && (
        <p className="flex items-center gap-2 border-t border-line px-5 py-2.5 text-[12.5px] text-muted">
          <Lock className="size-3.5" /> {b.excludedNote}
        </p>
      )}
    </Card>
  );
}

/* Today's calendar ----------------------------------------------------- */

export function TodaySchedule() {
  const { scoped, state, now } = useAlfred();
  const { openEvent } = useUi();
  const today = toISODate(now);
  const items = itemsOnDay(scoped, today).filter((e) => !e.allDay);
  const tomorrow = itemsOnDay(scoped, addDaysISO(today, 1)).filter((e) => !e.allDay).slice(0, 3);
  const nowIndex = items.findIndex((e) => new Date(e.end) > now);
  return (
    <Card className="animate-rise [animation-delay:140ms]">
      <CardHeader
        title="Today"
        description={`${items.length} item${items.length === 1 ? "" : "s"} in your calendar`}
        icon={<CalendarDays />}
        action={
          <Button variant="ghost" size="sm" asChild>
            <Link href="/calendar">
              Calendar <ArrowRight />
            </Link>
          </Button>
        }
      />
      <div className="px-3 pb-4">
        {items.length === 0 && <EmptyState icon={<CalendarDays />} title="Nothing scheduled today" description="Enjoy the space, or plan something with Alfred." />}
        <ol>
          {items.map((e, i) => {
            const past = new Date(e.end) <= now;
            const current = new Date(e.start) <= now && !past;
            const project = projectById(state, e.projectId);
            return (
              <li key={e.id}>
                {i === nowIndex && !current && (
                  <div className="my-1 flex items-center gap-2 px-2" aria-label="Now">
                    <span className="text-[10.5px] font-semibold tracking-wide text-critical uppercase">Now</span>
                    <span className="h-px flex-1 bg-critical/50" />
                  </div>
                )}
                <button onClick={() => openEvent(e.id)} className={cn("flex w-full items-stretch gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-surface-2/70", past && "opacity-50")}>
                  <span className="w-11 shrink-0 pt-0.5 text-[12.5px] font-medium tabular-nums text-fg-2">{fmtTime(e.start)}</span>
                  <span className={cn("w-[3px] shrink-0 rounded-full", colorTokens(project?.color).fill)} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[13.5px] font-medium text-fg">{e.title}</span>
                      {current && <span className="shrink-0 rounded-full bg-critical/15 px-1.5 text-[10.5px] font-semibold text-critical">Now</span>}
                    </span>
                    <span className="mt-0.5 flex items-center gap-2 text-[12px] text-muted">
                      {fmtTime(e.start)}–{fmtTime(e.end)}
                      {e.location && <span className="truncate">· {e.location}</span>}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        {items.length > 0 && nowIndex === -1 && <p className="px-2 pt-2 text-[12.5px] text-muted">That&apos;s everything for today.</p>}
        {tomorrow.length > 0 && (
          <div className="mt-3 border-t border-line px-2 pt-3">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Tomorrow</p>
            {tomorrow.map((e) => (
              <button key={e.id} onClick={() => openEvent(e.id)} className="flex w-full items-center gap-2 py-1 text-left text-[12.5px] text-fg-2 hover:text-fg">
                <span className="w-11 tabular-nums text-muted">{fmtTime(e.start)}</span>
                <ProjectDot project={projectById(state, e.projectId)} />
                <span className="truncate">{e.title}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

/* Unified to-do -------------------------------------------------------- */

export function TodoCard() {
  const { scoped, now } = useAlfred();
  const { openNewTask } = useUi();
  const [tab, setTab] = React.useState<"today" | "upcoming" | "all">("today");
  const today = toISODate(now);
  const open = sortTasksSmart(openTasks(scoped), now);
  const doneToday = scoped.tasks.filter((t) => t.status === "done" && t.completedAt && toISODate(new Date(t.completedAt)) === today);
  const lists = {
    today: open.filter((t) => t.dueDate && t.dueDate <= today),
    upcoming: open.filter((t) => t.dueDate && t.dueDate > today && t.dueDate <= addDaysISO(today, 7)),
    all: open,
  };
  const tasks = lists[tab];
  return (
    <Card className="flex animate-rise flex-col [animation-delay:180ms]">
      <CardHeader
        title="To-do"
        description={`${open.length} open across all projects${doneToday.length ? ` · ${doneToday.length} done today` : ""}`}
        icon={<CheckCircle2 />}
        action={
          <Button variant="ghost" size="icon-sm" onClick={() => openNewTask()} aria-label="New task">
            <Plus />
          </Button>
        }
      />
      <div className="px-5 pb-2">
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList>
            <TabsTrigger value="today">Today & overdue · {lists.today.length}</TabsTrigger>
            <TabsTrigger value="upcoming">Next 7 days · {lists.upcoming.length}</TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className="scroll-thin max-h-[440px] flex-1 overflow-y-auto px-2 pb-3">
        <TaskList
          tasks={tasks}
          empty={<EmptyState icon={<CheckCircle2 />} title={tab === "today" ? "Nothing due today" : "No tasks here"} description="Ask Alfred to create one, or use the + button." />}
        />
      </div>
      <div className="border-t border-line px-5 py-2.5">
        <Link href="/tasks" className="inline-flex items-center gap-1 text-[12.5px] text-muted transition hover:text-fg">
          Open all tasks <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </Card>
  );
}

/* Needs attention ------------------------------------------------------ */

const KIND_ICON: Record<AppNotification["kind"], React.ReactNode> = {
  email: <Mail />,
  enquiry: <Sparkles />,
  cleaning: <KeyRound />,
  sale: <Home />,
  deadline: <AlertCircle />,
  booking: <KeyRound />,
  maintenance: <Wrench />,
  system: <BellRing />,
};

export function NotificationItem({ n }: { n: AppNotification }) {
  const { state, scoped, dispatch, now } = useAlfred();
  const { openTask } = useUi();
  const router = useRouter();
  const project = projectById(state, n.projectId);
  const messageRef = n.links.find((l) => l.kind === "message");
  const primary = n.links[0];
  const review = () => {
    if (!primary) return;
    if (primary.kind === "task") openTask(primary.id);
    else router.push(entityHref(scoped, primary));
  };
  return (
    <div className="rounded-xl border border-line bg-surface-2/40 p-3 transition hover:border-line-strong">
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg [&_svg]:size-3.5",
            n.severity === "urgent" ? "bg-critical/12 text-critical" : n.severity === "attention" ? "bg-warning/15 text-[var(--status-warning)]" : "bg-surface-3 text-muted",
          )}
        >
          {KIND_ICON[n.kind]}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] leading-snug font-medium text-fg">{n.title}</p>
          <p className="mt-0.5 text-[12.5px] leading-snug text-fg-2">{n.body}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] text-muted">
            <ProjectBadge project={project} />
            <span>{fmtRelative(n.createdAt, now)}</span>
            {n.severity === "urgent" && <span className="font-medium text-critical">Urgent</span>}
          </div>
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5 pl-10">
        {n.actions.includes("review") && primary && (
          <Button size="sm" variant="secondary" className="h-7 px-2.5 text-[12px]" onClick={review}>
            Review
          </Button>
        )}
        {n.actions.includes("draft_reply") && messageRef && (
          <Button size="sm" variant="secondary" className="h-7 px-2.5 text-[12px]" onClick={() => router.push(`/inbox?message=${messageRef.id}&draft=1`)}>
            <PenLine /> Draft reply
          </Button>
        )}
        {n.actions.includes("resolve") && (
          <Button size="sm" variant="ghost" className="h-7 px-2.5 text-[12px]" onClick={() => dispatch({ type: "notification.resolve", notificationId: n.id })}>
            <CheckCircle2 /> Mark resolved
          </Button>
        )}
        {n.actions.includes("open_project") && project && (
          <Button size="sm" variant="ghost" className="h-7 px-2.5 text-[12px]" asChild>
            <Link href={`/projects/${project.id}`}>Open project</Link>
          </Button>
        )}
      </div>
    </div>
  );
}

export function AttentionCard() {
  const { scoped } = useAlfred();
  const items = openNotifications(scoped);
  return (
    <Card id="attention" className="animate-rise scroll-mt-20 [animation-delay:120ms]">
      <CardHeader title="Needs your attention" description={items.length ? `${items.length} open item${items.length === 1 ? "" : "s"}` : "All clear"} icon={<BellRing />} />
      <div className="space-y-2 px-4 pb-4">
        {items.length === 0 && <EmptyState icon={<CheckCircle2 />} title="You're all caught up" description="New emails, enquiries and deadlines will appear here." />}
        {items.map((n) => (
          <NotificationItem key={n.id} n={n} />
        ))}
      </div>
    </Card>
  );
}

/* Projects -------------------------------------------------------------- */

export function ProjectsCard() {
  const { state, now } = useAlfred();
  const projects = state.projects.filter((p) => p.status === "active");
  return (
    <Card className="animate-rise [animation-delay:160ms]">
      <CardHeader
        title="Projects"
        description={`${projects.length} workspaces`}
        icon={<FolderKanban />}
        action={
          <Button variant="ghost" size="sm" asChild>
            <Link href="/projects/new">
              <Plus /> New
            </Link>
          </Button>
        }
      />
      <div className="grid gap-1 px-3 pb-3">
        {projects.map((p) => {
          const included = isProjectIncluded(state.settings, p);
          const stats = projectStats(state, p.id, now);
          return (
            <Link key={p.id} href={`/projects/${p.id}`} className={cn("group flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-surface-2/70", !included && "opacity-55")}>
              <ProjectIcon project={p} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[13.5px] font-medium text-fg">{p.shortName}</p>
                  {included ? (
                    <span className="shrink-0 text-[11.5px] text-muted tabular-nums">
                      {stats.open} open{stats.overdue ? ` · ${stats.overdue} overdue` : ""}
                    </span>
                  ) : (
                    <span className="flex shrink-0 items-center gap-1 text-[11.5px] text-muted">
                      <Lock className="size-3" /> Excluded
                    </span>
                  )}
                </div>
                {included && (
                  <div className="mt-1.5 flex items-center gap-2">
                    <Progress value={stats.progress} color={colorTokens(p.color).css} className="h-1" />
                    <span className="w-8 shrink-0 text-right text-[11px] text-muted tabular-nums">{stats.progress}%</span>
                  </div>
                )}
                {included && stats.nextEvent && (
                  <p className="mt-1 truncate text-[11.5px] text-muted">
                    Next: {stats.nextEvent.title} · {fmtDay(stats.nextEvent.start, now)} {stats.nextEvent.allDay ? "" : fmtTime(stats.nextEvent.start)}
                  </p>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}

/* Recent activity ------------------------------------------------------ */

export function ActivityCard() {
  const { scoped } = useAlfred();
  return (
    <Card className="animate-rise [animation-delay:200ms]">
      <CardHeader
        title="Recent activity"
        icon={<History />}
        action={
          <Button variant="ghost" size="sm" asChild>
            <Link href="/activity">
              All <ArrowRight />
            </Link>
          </Button>
        }
      />
      <div className="px-5 pb-5">
        <ActivityFeed items={scoped.activity.slice(0, 6)} compact />
      </div>
    </Card>
  );
}

export function AlfredStatusCard() {
  const { setOpen } = useChat();
  return (
    <button onClick={() => setOpen(true)} className="card flex w-full items-center gap-3 p-4 text-left transition hover:border-line-strong">
      <AlfredOrb size={36} />
      <div>
        <p className="text-[13.5px] font-medium text-fg">Alfred is ready</p>
        <p className="text-[12px] text-muted">Demo assistant · fictional data · nothing leaves this computer</p>
      </div>
    </button>
  );
}
