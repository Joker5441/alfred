/**
 * Read-only questions about the state. Shared by the dashboard, workspaces and
 * Alfred, so every screen and every answer agrees. Pass in *scoped* state
 * (see privacy.ts) for anything shown in unified views or used by the assistant.
 */
import { addDaysISO, atLocal, dateOf, dayDiff, dayOfWeek, eachNight, parseDate, thisWeekendSaturday, toISODate } from "./dates";
import { fmtDate } from "./format";
import type {
  AlfredState,
  AppNotification,
  Booking,
  CalendarEvent,
  EntityRef,
  ID,
  ISODate,
  Message,
  Project,
  Property,
  Task,
} from "./types";

/* ------------------------------------------------------------------ */
/* Lookups                                                             */
/* ------------------------------------------------------------------ */

export function projectById(state: AlfredState, id: ID | undefined): Project | undefined {
  return state.projects.find((p) => p.id === id);
}

export function activeProjects(state: AlfredState): Project[] {
  return state.projects.filter((p) => p.status === "active");
}

const COLLECTION: Record<EntityRef["kind"], keyof AlfredState> = {
  project: "projects",
  task: "tasks",
  event: "events",
  message: "messages",
  contact: "contacts",
  notification: "notifications",
  milestone: "milestones",
  approval: "approvals",
  booking: "bookings",
  document: "documents",
  note: "notes",
  enquiry: "enquiries",
  post: "posts",
  websiteChange: "websiteChanges",
  risk: "risks",
};

export function findEntity(state: AlfredState, ref: EntityRef): Record<string, unknown> | undefined {
  const items = state[COLLECTION[ref.kind]] as unknown as { id: string }[];
  return items.find((i) => i.id === ref.id) as Record<string, unknown> | undefined;
}

/** Short human label for a linked record, e.g. "Task · Prepare slides…". */
export function entityLabel(state: AlfredState, ref: EntityRef): string | undefined {
  const e = findEntity(state, ref);
  if (!e) return undefined;
  const pick = (...keys: string[]) => keys.map((k) => e[k]).find((v) => typeof v === "string") as string | undefined;
  switch (ref.kind) {
    case "message":
      return `${e.fromName}: ${e.subject}`;
    case "booking":
      return `${e.guestName} · ${fmtDate(e.checkIn as string)}`;
    case "enquiry":
      return `${e.clientName} · ${e.package}`;
    case "contact":
      return `${e.name} · ${e.role}`;
    default:
      return pick("title", "name", "label");
  }
}

/** Where to go in the app to see a linked record. */
export function entityHref(state: AlfredState, ref: EntityRef): string {
  const e = findEntity(state, ref) as { projectId?: string } | undefined;
  switch (ref.kind) {
    case "project":
      return `/projects/${ref.id}`;
    case "task":
      return `/tasks?task=${ref.id}`;
    case "message":
      return `/inbox?message=${ref.id}`;
    case "event":
      return `/calendar?event=${ref.id}`;
    case "approval":
      return `/approvals#${ref.id}`;
    default:
      return e?.projectId ? `/projects/${e.projectId}` : "/";
  }
}

/* ------------------------------------------------------------------ */
/* Tasks                                                               */
/* ------------------------------------------------------------------ */

const PRIORITY_WEIGHT = { urgent: 40, high: 28, medium: 16, low: 6 } as const;
export const PRIORITY_ORDER = ["urgent", "high", "medium", "low"] as const;

/** Higher = more important right now. Combines priority with how soon it's due. */
export function taskScore(task: Task, now: Date): number {
  let score = PRIORITY_WEIGHT[task.priority];
  if (task.dueDate) {
    const days = dayDiff(toISODate(now), task.dueDate);
    if (days < 0) score += 35 + Math.min(-days * 2, 10);
    else if (days === 0) score += 30;
    else if (days === 1) score += 18;
    else if (days <= 3) score += 10;
    else if (days <= 7) score += 4;
  }
  if (task.status === "in_progress") score += 3;
  if (task.status === "waiting") score -= 6;
  return score;
}

/** Open tasks first, sorted by importance; completed tasks last (most recent first). */
export function sortTasksSmart(tasks: Task[], now: Date): Task[] {
  return [...tasks].sort((a, b) => {
    const ad = a.status === "done";
    const bd = b.status === "done";
    if (ad !== bd) return ad ? 1 : -1;
    if (ad && bd) return (b.completedAt ?? "").localeCompare(a.completedAt ?? "");
    const diff = taskScore(b, now) - taskScore(a, now);
    if (diff !== 0) return diff;
    return (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || a.title.localeCompare(b.title);
  });
}

export function openTasks(state: AlfredState): Task[] {
  return state.tasks.filter((t) => t.status !== "done");
}

export function overdueTasks(state: AlfredState, now: Date): Task[] {
  const today = toISODate(now);
  return openTasks(state).filter((t) => t.dueDate && t.dueDate < today);
}

export function tasksDueOn(state: AlfredState, date: ISODate): Task[] {
  return openTasks(state).filter((t) => t.dueDate === date);
}

/* ------------------------------------------------------------------ */
/* Calendar                                                            */
/* ------------------------------------------------------------------ */

/** A calendar entry: either a stored event or one derived from an Airbnb booking. */
export interface CalendarItem extends CalendarEvent {
  derivedFrom?: EntityRef;
}

/** Stored events plus check-ins, check-outs and owner blocks derived from bookings. */
export function calendarItems(state: AlfredState): CalendarItem[] {
  const property = state.properties[0];
  const derived: CalendarItem[] = [];
  for (const b of state.bookings) {
    if (b.status !== "confirmed" || !property) continue;
    const ref: EntityRef = { kind: "booking", id: b.id };
    if (b.type === "guest") {
      derived.push({
        id: `bk:${b.id}:in`,
        projectId: b.projectId,
        title: `Check-in: ${b.guestName}`,
        kind: "appointment",
        start: atLocal(b.checkIn, property.checkInTime),
        end: atLocal(b.checkIn, addMinutes(property.checkInTime, 30)),
        location: property.name,
        links: [ref],
        derivedFrom: ref,
      });
      derived.push({
        id: `bk:${b.id}:out`,
        projectId: b.projectId,
        title: `Checkout: ${b.guestName}`,
        kind: "appointment",
        start: atLocal(b.checkOut, property.checkOutTime),
        end: atLocal(b.checkOut, addMinutes(property.checkOutTime, 30)),
        location: property.name,
        links: [ref],
        derivedFrom: ref,
      });
    } else if (b.type === "owner") {
      derived.push({
        id: `bk:${b.id}:block`,
        projectId: b.projectId,
        title: `Flat reserved: ${b.notes ?? "owner stay"}`,
        kind: "personal",
        allDay: true,
        start: atLocal(b.checkIn, "00:00"),
        end: atLocal(b.checkOut, "00:00"),
        location: property.name,
        links: [ref],
        derivedFrom: ref,
      });
    }
  }
  return [...state.events, ...derived].sort((a, b) => a.start.localeCompare(b.start));
}

function addMinutes(time: string, minutes: number): string {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Items that touch a calendar day (multi-day blocks included). */
export function itemsOnDay(state: AlfredState, date: ISODate): CalendarItem[] {
  return calendarItems(state).filter((e) => {
    const start = dateOf(e.start);
    const end = e.allDay ? addDaysISO(dateOf(e.end), -1) : dateOf(e.end);
    return start <= date && date <= end;
  });
}

export function itemsBetween(state: AlfredState, from: ISODate, to: ISODate): CalendarItem[] {
  return calendarItems(state).filter((e) => dateOf(e.start) >= from && dateOf(e.start) <= to);
}

/** Meetings, calls, shoots and appointments (not focus blocks or deadlines). */
export function isCommitment(e: CalendarEvent): boolean {
  return ["meeting", "call", "shoot", "appointment", "personal"].includes(e.kind) && !e.allDay;
}

/* ------------------------------------------------------------------ */
/* Inbox, notifications, approvals                                     */
/* ------------------------------------------------------------------ */

export function unreadMessages(state: AlfredState): Message[] {
  return state.messages.filter((m) => m.status === "unread").sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

const SEVERITY = { urgent: 0, attention: 1, info: 2 } as const;

export function openNotifications(state: AlfredState): AppNotification[] {
  return state.notifications
    .filter((n) => n.status === "open")
    .sort((a, b) => SEVERITY[a.severity] - SEVERITY[b.severity] || b.createdAt.localeCompare(a.createdAt));
}

export function pendingApprovals(state: AlfredState) {
  return state.approvals.filter((a) => a.status === "pending").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* ------------------------------------------------------------------ */
/* Short-let (Airbnb)                                                  */
/* ------------------------------------------------------------------ */

export function mainProperty(state: AlfredState): Property | undefined {
  return state.properties[0];
}

export function confirmedBookings(state: AlfredState): Booking[] {
  return state.bookings.filter((b) => b.status === "confirmed").sort((a, b) => a.checkIn.localeCompare(b.checkIn));
}

export function guestBookings(state: AlfredState): Booking[] {
  return confirmedBookings(state).filter((b) => b.type === "guest");
}

export function currentStay(state: AlfredState, now: Date): Booking | undefined {
  const today = toISODate(now);
  return guestBookings(state).find((b) => b.checkIn <= today && today < b.checkOut);
}

/** The next guest departure from now (today's counts if checkout time hasn't passed). */
export function nextCheckout(state: AlfredState, now: Date): Booking | undefined {
  const property = mainProperty(state);
  return guestBookings(state)
    .filter((b) => new Date(atLocal(b.checkOut, property?.checkOutTime ?? "11:00")) >= now)
    .sort((a, b) => a.checkOut.localeCompare(b.checkOut))[0];
}

export function nextCheckin(state: AlfredState, now: Date): Booking | undefined {
  const property = mainProperty(state);
  return guestBookings(state).find((b) => new Date(atLocal(b.checkIn, property?.checkInTime ?? "15:00")) >= now);
}

export function nightlyRate(property: Property, night: ISODate): { rate: number; reason: string } {
  const override = property.priceOverrides.find((o) => o.start <= night && night <= o.end);
  if (override) return { rate: override.rate, reason: override.reason };
  const dow = dayOfWeek(night);
  return dow === 5 || dow === 6 ? { rate: property.weekendRate, reason: "Weekend rate" } : { rate: property.weekdayRate, reason: "Weekday rate" };
}

export interface Availability {
  available: boolean;
  nights: ISODate[];
  conflicts: Booking[];
  estimatedValue: number;
}

/** Is the flat free for these nights? Lists clashing bookings and what the nights would earn. */
export function checkAvailability(state: AlfredState, propertyId: ID, checkIn: ISODate, checkOut: ISODate): Availability {
  const property = state.properties.find((p) => p.id === propertyId);
  const nights = eachNight(checkIn, checkOut);
  const conflicts = confirmedBookings(state).filter((b) => b.propertyId === propertyId && b.checkIn < checkOut && b.checkOut > checkIn);
  const estimatedValue = property ? nights.reduce((s, n) => s + nightlyRate(property, n).rate, 0) : 0;
  return { available: conflicts.length === 0, nights, conflicts, estimatedValue };
}

/** Friday-to-Sunday stays for "this weekend" (offset 0), "next weekend" (offset 1), … */
export function weekendStay(today: ISODate, offset: number): { checkIn: ISODate; checkOut: ISODate } {
  const sat = addDaysISO(thisWeekendSaturday(today), offset * 7);
  return { checkIn: addDaysISO(sat, -1), checkOut: addDaysISO(sat, 1) };
}

export function findFreeWeekend(state: AlfredState, propertyId: ID, today: ISODate, startOffset: number) {
  for (let o = startOffset; o < startOffset + 10; o += 1) {
    const stay = weekendStay(today, o);
    if (stay.checkIn < today) continue;
    if (checkAvailability(state, propertyId, stay.checkIn, stay.checkOut).available) return stay;
  }
  return undefined;
}

/** Share of nights booked by guests between two days (inclusive). */
export function occupancy(state: AlfredState, from: ISODate, to: ISODate): number {
  const nights = eachNight(from, addDaysISO(to, 1));
  const booked = nights.filter((n) => guestBookings(state).some((b) => b.checkIn <= n && n < b.checkOut)).length;
  return nights.length ? (booked / nights.length) * 100 : 0;
}

export function revenueByMonth(state: AlfredState, now: Date, months = 6): { month: string; label: string; revenue: number; occupancy: number }[] {
  const result: { month: string; label: string; revenue: number; occupancy: number }[] = [];
  const today = toISODate(now);
  for (let i = months - 1; i >= 0; i -= 1) {
    const d = parseDate(today);
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    const first = toISODate(d);
    const last = toISODate(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    const end = last < today ? last : today;
    let revenue = 0;
    for (const b of guestBookings(state)) {
      const nights = eachNight(b.checkIn, b.checkOut).filter((n) => n >= first && n <= end);
      revenue += nights.length * (b.nightlyRate ?? 0);
    }
    result.push({
      month: first.slice(0, 7),
      label: parseDate(first).toLocaleString("en-GB", { month: "short" }),
      revenue,
      occupancy: Math.round(occupancy(state, first, end)),
    });
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* London Visual Diary                                                 */
/* ------------------------------------------------------------------ */

export function lvdKpis(state: AlfredState, now: Date) {
  const m = state.metrics;
  if (m.length === 0) return undefined;
  const last = m[m.length - 1];
  const back = (days: number) => m[Math.max(0, m.length - 1 - days)];
  const sum = (from: number, to: number, key: "websiteVisitors" | "profileVisits" | "reach") =>
    m.slice(Math.max(0, m.length - from), m.length - to).reduce((s, x) => s + x[key], 0);
  const avg = (from: number, to: number) => {
    const slice = m.slice(Math.max(0, m.length - from), m.length - to);
    return slice.reduce((s, x) => s + x.engagementRate, 0) / Math.max(slice.length, 1);
  };
  const today = toISODate(now);
  const enquiries30 = state.enquiries.filter((e) => dayDiff(dateOf(e.receivedAt), today) <= 30);
  const newEnquiries = state.enquiries.filter((e) => e.stage === "new");
  const topPost = state.posts
    .filter((p) => p.status === "published" && p.performance)
    .sort((a, b) => (b.performance?.reach ?? 0) - (a.performance?.reach ?? 0))[0];
  return {
    followers: last.followers,
    followers7d: last.followers - back(7).followers,
    followers30d: last.followers - back(30).followers,
    engagement7d: avg(7, 0),
    engagementPrev7d: avg(14, 7),
    visitors30d: sum(30, 0, "websiteVisitors"),
    visitorsPrev30d: sum(60, 30, "websiteVisitors"),
    profileVisits30d: sum(30, 0, "profileVisits"),
    enquiries30d: enquiries30.length,
    newEnquiries: newEnquiries.length,
    pipelineValue: state.enquiries.filter((e) => e.stage === "new" || e.stage === "contacted").reduce((s, e) => s + e.value, 0),
    bookedValue: state.enquiries.filter((e) => e.stage === "booked").reduce((s, e) => s + e.value, 0),
    topPost,
  };
}

/* ------------------------------------------------------------------ */
/* Flat sale                                                           */
/* ------------------------------------------------------------------ */

export function flatSaleStatus(state: AlfredState, now: Date, projectId = "flat-sale") {
  const today = toISODate(now);
  const stages = state.milestones.filter((m) => m.projectId === projectId).sort((a, b) => a.order - b.order);
  const current = stages.find((s) => s.status !== "done");
  const done = stages.filter((s) => s.status === "done").length;
  const outstandingDocs = state.documents.filter((d) => d.projectId === projectId && d.status === "outstanding");
  const tasks = sortTasksSmart(state.tasks.filter((t) => t.projectId === projectId && t.status !== "done"), now);
  const overdue = tasks.filter((t) => t.dueDate && t.dueDate < today);
  const exchange = stages.find((s) => /exchange/i.test(s.title));
  const completion = stages.find((s) => /completion/i.test(s.title));
  const checklist = state.checklist.filter((c) => c.projectId === projectId);
  return {
    stages,
    current,
    progress: stages.length ? Math.round(((done + (current ? 0.5 : 0)) / stages.length) * 100) : 0,
    outstandingDocs,
    tasks,
    overdue,
    exchange,
    completion,
    daysToExchange: exchange ? dayDiff(today, exchange.dueDate) : undefined,
    checklistDone: checklist.filter((c) => c.done).length,
    checklistTotal: checklist.length,
  };
}

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

export function projectStats(state: AlfredState, projectId: ID, now: Date) {
  const today = toISODate(now);
  const tasks = state.tasks.filter((t) => t.projectId === projectId);
  const open = tasks.filter((t) => t.status !== "done");
  const milestones = state.milestones.filter((m) => m.projectId === projectId);
  const doneMilestones = milestones.filter((m) => m.status === "done").length;
  const inProgress = milestones.some((m) => m.status === "in_progress" || m.status === "at_risk");
  const progress = milestones.length
    ? Math.round(((doneMilestones + (inProgress ? 0.5 : 0)) / milestones.length) * 100)
    : tasks.length
      ? Math.round(((tasks.length - open.length) / tasks.length) * 100)
      : 0;
  const nextEvent = calendarItems(state)
    .filter((e) => e.projectId === projectId && new Date(e.end) >= now)
    .sort((a, b) => a.start.localeCompare(b.start))[0];
  return {
    open: open.length,
    overdue: open.filter((t) => t.dueDate && t.dueDate < today).length,
    dueToday: open.filter((t) => t.dueDate === today).length,
    done: tasks.length - open.length,
    progress,
    nextEvent,
    unread: state.messages.filter((m) => m.projectId === projectId && m.status === "unread").length,
    alerts: state.notifications.filter((n) => n.projectId === projectId && n.status === "open").length,
  };
}

/* ------------------------------------------------------------------ */
/* Yesterday                                                           */
/* ------------------------------------------------------------------ */

export function yesterdaySummary(state: AlfredState, now: Date) {
  const today = toISODate(now);
  const yesterday = addDaysISO(today, -1);
  const onDay = (iso: string | undefined) => !!iso && dateOf(iso) === yesterday;
  return {
    date: yesterday,
    messages: state.messages.filter((m) => onDay(m.receivedAt)).sort((a, b) => a.receivedAt.localeCompare(b.receivedAt)),
    completed: state.tasks.filter((t) => t.status === "done" && onDay(t.completedAt)),
    events: itemsOnDay(state, yesterday).filter(isCommitment),
    enquiries: state.enquiries.filter((e) => onDay(e.receivedAt)),
    activity: state.activity.filter((a) => onDay(a.at)),
  };
}
