"use client";

import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { FilterChip, PageHeader } from "@/components/shared/page-header";
import { ProjectDot } from "@/components/shared/project-bits";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/overlays";
import { Card, EmptyState } from "@/components/ui/primitives";
import { colorTokens } from "@/config/colors";
import { addDaysISO, dateOf, parseDate, startOfWeekISO, toISODate } from "@/core/dates";
import { fmtDate, fmtDay, fmtTime } from "@/core/format";
import { calendarItems, projectById, type CalendarItem } from "@/core/queries";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";
import { useUi } from "@/store/ui-store";

type View = "agenda" | "week" | "month";
const HOUR_START = 7;
const HOUR_END = 22;
const ROW = 44;

export default function CalendarPage() {
  return (
    <React.Suspense>
      <CalendarView />
    </React.Suspense>
  );
}

function spansDay(e: CalendarItem, day: string) {
  const start = dateOf(e.start);
  const end = e.allDay ? addDaysISO(dateOf(e.end), -1) : dateOf(e.end);
  return start <= day && day <= end;
}

function CalendarView() {
  const { scoped, state, now } = useAlfred();
  const { openEvent, openNewTask } = useUi();
  const params = useSearchParams();
  const today = toISODate(now);
  const [view, setView] = React.useState<View>("agenda");
  const [anchor, setAnchor] = React.useState(today);
  const [hidden, setHidden] = React.useState<Set<string>>(new Set());

  React.useEffect(() => {
    const id = params.get("event");
    if (id) openEvent(id);
  }, [params, openEvent]);

  const items = calendarItems(scoped).filter((e) => !hidden.has(e.projectId));
  const toggle = (id: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const shift = (dir: number) => {
    if (view === "week") setAnchor(addDaysISO(anchor, dir * 7));
    else if (view === "month") {
      const d = parseDate(anchor);
      d.setDate(1);
      d.setMonth(d.getMonth() + dir);
      setAnchor(toISODate(d));
    } else setAnchor(addDaysISO(anchor, dir * 14));
  };

  const title =
    view === "month"
      ? parseDate(anchor).toLocaleString("en-GB", { month: "long", year: "numeric" })
      : view === "week"
        ? `Week of ${fmtDate(startOfWeekISO(anchor))}`
        : anchor === today
          ? "Next two weeks"
          : `From ${fmtDate(anchor)}`;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Calendar"
        description="Every project's meetings, shoots, check-ins and deadlines in one place. All events are fictional demo data."
        actions={
          <Button variant="secondary" onClick={() => openNewTask()}>
            <Plus /> New task
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="icon-sm" onClick={() => shift(-1)} aria-label="Previous">
            <ChevronLeft />
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setAnchor(today)}>
            Today
          </Button>
          <Button variant="secondary" size="icon-sm" onClick={() => shift(1)} aria-label="Next">
            <ChevronRight />
          </Button>
          <h2 className="ml-2 text-[15px] font-semibold text-fg">{title}</h2>
        </div>
        <Tabs value={view} onValueChange={(v) => setView(v as View)}>
          <TabsList>
            <TabsTrigger value="agenda">Agenda</TabsTrigger>
            <TabsTrigger value="week">Week</TabsTrigger>
            <TabsTrigger value="month">Month</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className="mb-5 flex flex-wrap gap-2">
        {scoped.projects.map((p) => (
          <FilterChip key={p.id} active={!hidden.has(p.id)} onClick={() => toggle(p.id)}>
            <ProjectDot project={p} /> {p.shortName}
          </FilterChip>
        ))}
      </div>

      {view === "agenda" && <Agenda items={items} from={anchor} now={now} onOpen={openEvent} />}
      {view === "week" && <Week items={items} anchor={anchor} now={now} onOpen={openEvent} />}
      {view === "month" && <Month items={items} anchor={anchor} today={today} onOpen={openEvent} onDay={(d) => { setAnchor(d); setView("week"); }} />}
      <p className="mt-4 text-[12px] text-muted">Airbnb check-ins and check-outs are shown automatically from the booking records. {state.projects.length > scoped.projects.length ? "Some projects are hidden by your privacy settings." : ""}</p>
    </div>
  );
}

function Agenda({ items, from, now, onOpen }: { items: CalendarItem[]; from: string; now: Date; onOpen: (id: string) => void }) {
  const { state } = useAlfred();
  const days = Array.from({ length: 14 }, (_, i) => addDaysISO(from, i));
  const withEvents = days.map((d) => ({ day: d, events: items.filter((e) => spansDay(e, d)) })).filter((d) => d.events.length);
  if (!withEvents.length) return <Card><EmptyState title="Nothing in the next two weeks" /></Card>;
  return (
    <div className="space-y-4">
      {withEvents.map(({ day, events }) => (
        <Card key={day} className="animate-rise overflow-hidden">
          <div className="flex items-baseline gap-2 border-b border-line px-5 py-2.5">
            <h3 className="text-[13.5px] font-semibold text-fg">{fmtDay(day, now)}</h3>
            <span className="text-[12px] text-muted">{fmtDate(day)}</span>
          </div>
          <div className="divide-y divide-line">
            {events.map((e) => {
              const project = projectById(state, e.projectId);
              const past = new Date(e.end) < now;
              return (
                <button key={e.id + day} onClick={() => onOpen(e.id)} className={cn("flex w-full items-center gap-4 px-5 py-3 text-left transition hover:bg-surface-2/60", past && "opacity-55")}>
                  <span className="w-24 shrink-0 text-[12.5px] tabular-nums text-fg-2">{e.allDay ? "All day" : `${fmtTime(e.start)} – ${fmtTime(e.end)}`}</span>
                  <span className={cn("h-8 w-[3px] shrink-0 rounded-full", colorTokens(project?.color).fill)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium text-fg">{e.title}</span>
                    <span className="flex items-center gap-2 text-[12px] text-muted">
                      {project?.shortName}
                      {e.location && <span className="truncate">· {e.location}</span>}
                    </span>
                  </span>
                  <span className="hidden rounded-md border border-line px-1.5 py-0.5 text-[11px] text-muted capitalize sm:block">{e.kind}</span>
                </button>
              );
            })}
          </div>
        </Card>
      ))}
    </div>
  );
}

function lanes(events: CalendarItem[]) {
  const sorted = [...events].sort((a, b) => a.start.localeCompare(b.start));
  const ends: number[] = [];
  return sorted.map((e) => {
    const start = new Date(e.start).getTime();
    let lane = ends.findIndex((end) => end <= start);
    if (lane === -1) lane = ends.length;
    ends[lane] = new Date(e.end).getTime();
    return { e, lane };
  }).map((x, _i, all) => ({ ...x, lanes: Math.max(...all.filter((y) => new Date(y.e.start) < new Date(x.e.end) && new Date(y.e.end) > new Date(x.e.start)).map((y) => y.lane)) + 1 }));
}

function Week({ items, anchor, now, onOpen }: { items: CalendarItem[]; anchor: string; now: Date; onOpen: (id: string) => void }) {
  const { state } = useAlfred();
  const monday = startOfWeekISO(anchor);
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(monday, i));
  const today = toISODate(now);
  const hours = Array.from({ length: HOUR_END - HOUR_START }, (_, i) => HOUR_START + i);
  return (
    <Card className="overflow-hidden">
      <div className="scroll-thin overflow-x-auto">
        <div className="min-w-[760px]">
          <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-line">
            <div />
            {days.map((d) => (
              <div key={d} className={cn("border-l border-line px-2 py-2 text-center", d === today && "bg-accent-soft/50")}>
                <p className="text-[11px] text-muted uppercase">{parseDate(d).toLocaleString("en-GB", { weekday: "short" })}</p>
                <p className={cn("text-[15px] font-semibold tabular-nums", d === today ? "text-accent" : "text-fg")}>{parseDate(d).getDate()}</p>
                <div className="mt-1 space-y-0.5">
                  {items.filter((e) => e.allDay && spansDay(e, d)).map((e) => (
                    <button key={e.id} onClick={() => onOpen(e.id)} className={cn("block w-full truncate rounded px-1 text-left text-[10.5px] text-fg", colorTokens(projectById(state, e.projectId)?.color).soft)}>
                      {e.title}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="relative grid grid-cols-[56px_repeat(7,1fr)]" style={{ height: hours.length * ROW }}>
            <div>
              {hours.map((h) => (
                <div key={h} className="pr-2 text-right text-[10.5px] text-muted tabular-nums" style={{ height: ROW }}>
                  {String(h).padStart(2, "0")}:00
                </div>
              ))}
            </div>
            {days.map((d) => {
              const dayEvents = items.filter((e) => !e.allDay && dateOf(e.start) === d);
              return (
                <div key={d} className={cn("relative border-l border-line", d === today && "bg-accent-soft/20")}>
                  {hours.map((h) => (
                    <div key={h} className="border-t border-line/60" style={{ height: ROW }} />
                  ))}
                  {d === today && now.getHours() >= HOUR_START && now.getHours() < HOUR_END && (
                    <div className="absolute right-0 left-0 z-10 h-px bg-critical" style={{ top: ((now.getHours() - HOUR_START) * 60 + now.getMinutes()) * (ROW / 60) }}>
                      <span className="absolute -top-1 -left-1 size-2 rounded-full bg-critical" />
                    </div>
                  )}
                  {lanes(dayEvents).map(({ e, lane, lanes: count }) => {
                    const s = new Date(e.start);
                    const en = new Date(e.end);
                    const top = Math.max(0, ((s.getHours() - HOUR_START) * 60 + s.getMinutes()) * (ROW / 60));
                    const height = Math.max(20, ((en.getTime() - s.getTime()) / 60000) * (ROW / 60) - 2);
                    const project = projectById(state, e.projectId);
                    return (
                      <button
                        key={e.id}
                        onClick={() => onOpen(e.id)}
                        className={cn("absolute overflow-hidden rounded-md border-l-[3px] px-1.5 py-0.5 text-left transition hover:brightness-110", colorTokens(project?.color).soft)}
                        style={{ top, height, left: `calc(${(lane / count) * 100}% + 2px)`, width: `calc(${100 / count}% - 4px)`, borderLeftColor: colorTokens(project?.color).css }}
                        title={e.title}
                      >
                        <p className="truncate text-[11px] leading-tight font-medium text-fg">{e.title}</p>
                        {height > 30 && <p className="truncate text-[10px] text-fg-2">{fmtTime(e.start)}</p>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Card>
  );
}

function Month({ items, anchor, today, onOpen, onDay }: { items: CalendarItem[]; anchor: string; today: string; onOpen: (id: string) => void; onDay: (d: string) => void }) {
  const { state } = useAlfred();
  const first = parseDate(anchor);
  first.setDate(1);
  const start = startOfWeekISO(toISODate(first));
  const days = Array.from({ length: 42 }, (_, i) => addDaysISO(start, i));
  const month = first.getMonth();
  return (
    <Card className="overflow-hidden">
      <div className="grid grid-cols-7 border-b border-line">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="px-2 py-2 text-center text-[11px] font-medium text-muted uppercase">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d) => {
          const dayEvents = items.filter((e) => spansDay(e, d));
          const inMonth = parseDate(d).getMonth() === month;
          return (
            <div key={d} className={cn("min-h-[104px] border-b border-l border-line p-1.5 first:border-l-0 [&:nth-child(7n+1)]:border-l-0", !inMonth && "bg-surface-2/40")}>
              <button onClick={() => onDay(d)} className={cn("mb-1 flex size-6 items-center justify-center rounded-full text-[12px] tabular-nums transition hover:bg-surface-3", d === today ? "bg-accent font-semibold text-white" : inMonth ? "text-fg" : "text-muted")}>
                {parseDate(d).getDate()}
              </button>
              <div className="space-y-0.5">
                {dayEvents.slice(0, 3).map((e) => (
                  <button key={e.id} onClick={() => onOpen(e.id)} className="flex w-full items-center gap-1 truncate rounded px-1 py-px text-left text-[11px] text-fg-2 hover:bg-surface-2">
                    <ProjectDot project={projectById(state, e.projectId)} className="size-1.5" />
                    <span className="truncate">{e.allDay ? "" : `${fmtTime(e.start)} `}{e.title}</span>
                  </button>
                ))}
                {dayEvents.length > 3 && (
                  <button onClick={() => onDay(d)} className="px-1 text-[11px] text-muted hover:text-fg">
                    +{dayEvents.length - 3} more
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
