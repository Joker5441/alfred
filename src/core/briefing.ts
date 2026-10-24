/**
 * The daily briefing, built only from (scoped) state. The dashboard card and
 * Alfred's "morning briefing" answer both use this, so they always agree.
 */
import { addDaysISO, toISODate } from "./dates";
import { capitalise, countOf, fmtDay, fmtTime, joinList, partOfDay } from "./format";
import {
  currentStay,
  flatSaleStatus,
  isCommitment,
  itemsOnDay,
  lvdKpis,
  nextCheckin,
  nextCheckout,
  openNotifications,
  openTasks,
  pendingApprovals,
  projectById,
  sortTasksSmart,
  unreadMessages,
  type CalendarItem,
} from "./queries";
import type { AlfredState, Task } from "./types";

export interface BriefingItem {
  text: string;
  projectId?: string;
  href?: string;
  tone?: "urgent" | "normal";
}

export interface Briefing {
  greeting: string;
  headline: string;
  sections: { id: "schedule" | "priorities" | "attention" | "projects"; title: string; items: BriefingItem[] }[];
  speech: string;
  counts: { meetings: number; remaining: number; tasksDue: number; overdue: number; attention: number; unread: number; approvals: number };
  todayItems: CalendarItem[];
  topTasks: Task[];
  excludedNote?: string;
}

const MEETING_KINDS = ["meeting", "call", "shoot", "appointment"];

export function buildBriefing(state: AlfredState, now: Date, opts: { userName: string; excludedNames?: string[] }): Briefing {
  const today = toISODate(now);
  const todayItems = itemsOnDay(state, today).filter((e) => !e.allDay);
  const meetings = todayItems.filter((e) => MEETING_KINDS.includes(e.kind) && !e.derivedFrom);
  const remaining = todayItems.filter((e) => new Date(e.end) > now && isCommitment(e));
  const open = openTasks(state);
  const due = open.filter((t) => t.dueDate === today);
  const overdue = open.filter((t) => t.dueDate && t.dueDate < today);
  const top = sortTasksSmart(open, now).slice(0, 3);
  const attention = openNotifications(state).filter((n) => n.severity !== "info");
  const unread = unreadMessages(state);
  const approvals = pendingApprovals(state);

  const greeting = `Good ${partOfDay(now)}, ${opts.userName}.`;
  const dueCount = due.length + overdue.length;
  const headline =
    `You have ${countOf(meetings.length, "meeting")} today, ${countOf(dueCount, "task")} due` +
    `${overdue.length ? ` (${overdue.length} overdue)` : ""} and ${countOf(attention.length, "item")} that need your attention.`;

  const schedule = remaining.length
    ? remaining.map((e) => ({ text: `${fmtTime(e.start)}  ${e.title}`, projectId: e.projectId, href: `/calendar?event=${e.id}` }))
    : [{ text: todayItems.length ? "Nothing else in your calendar today." : "Your calendar is clear today." }];

  const priorities = top.map((t) => ({
    text: `${t.title} · ${projectById(state, t.projectId)?.shortName ?? ""}${t.dueDate ? `, ${t.dueDate < today ? "overdue" : fmtDay(t.dueDate, now).toLowerCase()}` : ""}`,
    projectId: t.projectId,
    href: `/tasks?task=${t.id}`,
    tone: (t.priority === "urgent" || (t.dueDate && t.dueDate < today) ? "urgent" : "normal") as BriefingItem["tone"],
  }));

  const attentionItems = attention.slice(0, 4).map((n) => ({
    text: n.title,
    projectId: n.projectId,
    href: "/#attention",
    tone: (n.severity === "urgent" ? "urgent" : "normal") as BriefingItem["tone"],
  }));

  const projects: BriefingItem[] = [];
  const kpis = lvdKpis(state, now);
  if (kpis) {
    projects.push({
      text: `London Visual Diary: ${kpis.followers7d >= 0 ? "+" : ""}${kpis.followers7d} followers this week, ${countOf(kpis.newEnquiries, "new enquiry", "new enquiries")} (demo data).`,
      projectId: "lvd",
      href: "/projects/lvd",
    });
  }
  const stay = currentStay(state, now);
  const checkout = nextCheckout(state, now);
  const checkin = nextCheckin(state, now);
  if (checkout) {
    const followOn = checkin && checkin.checkIn === checkout.checkOut ? `; ${checkin.guestName} arrives the same day` : "";
    projects.push({
      text: `Airbnb: ${checkout.guestName} check out ${fmtDay(checkout.checkOut, now).toLowerCase()} at ${state.properties[0]?.checkOutTime ?? "11:00"}${followOn}.`,
      projectId: "airbnb",
      href: "/projects/airbnb",
    });
  } else if (stay) {
    projects.push({ text: `Airbnb: ${stay.guestName} are staying.`, projectId: "airbnb", href: "/projects/airbnb" });
  }
  if (projectById(state, "flat-sale")) {
    const sale = flatSaleStatus(state, now);
    const blocker = sale.outstandingDocs[0];
    if (sale.current) {
      projects.push({
        text: `Flat sale: at the ${sale.current.title.toLowerCase()} stage${blocker ? `, waiting on the ${blocker.title.replace(/\s*\(.*\)$/, "").toLowerCase()}` : ""}.`,
        projectId: "flat-sale",
        href: "/projects/flat-sale",
      });
    }
  }
  if (approvals.length) {
    projects.push({ text: `${capitalise(countOf(approvals.length, "action"))} waiting for your approval.`, href: "/approvals" });
  }

  const excludedNote = opts.excludedNames?.length
    ? `${joinList(opts.excludedNames)} ${opts.excludedNames.length === 1 ? "is" : "are"} paused in your privacy settings, so I've left ${opts.excludedNames.length === 1 ? "it" : "them"} out.`
    : undefined;

  // Spoken version: short sentences that sound natural through text-to-speech.
  const spoken: string[] = [greeting, headline];
  if (remaining[0]) {
    const next = remaining[0];
    spoken.push(`${new Date(next.start) <= now ? "Right now you have" : "Next up is"} ${next.title} at ${fmtTime(next.start)}.`);
  } else {
    spoken.push("There's nothing else in your calendar today.");
  }
  if (top[0]) spoken.push(`Your top priority is: ${top[0].title}.`);
  if (attention.length) spoken.push(`Also needing attention: ${joinList(attention.slice(0, 3).map((n) => n.title.replace(/\.$/, "")))}.`);
  if (checkout) spoken.push(`At the flat, ${checkout.guestName} check out ${fmtDay(checkout.checkOut, now).toLowerCase()}.`);
  if (excludedNote) spoken.push(excludedNote);
  spoken.push("Would you like more detail on any of these?");

  return {
    greeting,
    headline,
    sections: [
      { id: "schedule", title: remaining.length ? "Still to come today" : "Today", items: schedule },
      { id: "priorities", title: "Top priorities", items: priorities },
      { id: "attention", title: "Needs your attention", items: attentionItems },
      { id: "projects", title: "Across your projects", items: projects },
    ],
    speech: spoken.join(" "),
    counts: {
      meetings: meetings.length,
      remaining: remaining.length,
      tasksDue: dueCount,
      overdue: overdue.length,
      attention: attention.length,
      unread: unread.length,
      approvals: approvals.length,
    },
    todayItems,
    topTasks: top,
    excludedNote,
  };
}

/** Tomorrow's first commitment, used when today is over. */
export function firstTomorrow(state: AlfredState, now: Date): CalendarItem | undefined {
  const tomorrow = addDaysISO(toISODate(now), 1);
  return itemsOnDay(state, tomorrow).filter(isCommitment)[0];
}
