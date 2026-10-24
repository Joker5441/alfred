/**
 * Human-friendly formatting used by both the UI and Alfred's spoken/written replies.
 * British English conventions: "Sat 24 Oct", £ amounts, no Oxford comma.
 */
import { format } from "date-fns";
import { dateOf, dayDiff, parseDate, toISODate } from "./dates";
import type { ISODate, ISODateTime } from "./types";

export function fmtTime(value: ISODateTime): string {
  return format(parseDate(value), "HH:mm");
}

/** "Sat 24 Oct" */
export function fmtDate(value: ISODate | ISODateTime): string {
  return format(parseDate(value), "EEE d MMM");
}

/** "Saturday 24 October" */
export function fmtLongDate(value: ISODate | ISODateTime | Date): string {
  const d = value instanceof Date ? value : parseDate(value);
  return format(d, "EEEE d MMMM");
}

/** "Today" / "Tomorrow" / "Yesterday" / "Thursday" (within a week) / "Mon 26 Oct" */
export function fmtDay(value: ISODate | ISODateTime, now: Date): string {
  const diff = dayDiff(toISODate(now), dateOf(value));
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1 && diff < 7) return format(parseDate(value), "EEEE");
  return fmtDate(value);
}

/** For mid-sentence use: "today", "tomorrow", "yesterday", but "Friday" and "Mon 26 Oct" keep their capitals. */
export function fmtDayLower(value: ISODate | ISODateTime, now: Date): string {
  const label = fmtDay(value, now);
  return label === "Today" || label === "Tomorrow" || label === "Yesterday" ? label.toLowerCase() : label;
}

/** Lower-case variant for use mid-sentence: "today", "tomorrow", "on Thursday", "on Mon 26 Oct". */
export function fmtDayInSentence(value: ISODate | ISODateTime, now: Date): string {
  const label = fmtDay(value, now);
  if (label === "Today" || label === "Tomorrow" || label === "Yesterday") return label.toLowerCase();
  return `on ${label}`;
}

export function fmtRelative(value: ISODateTime, now: Date): string {
  const ms = now.getTime() - parseDate(value).getTime();
  const min = Math.round(ms / 60000);
  if (min < 1 && min > -1) return "just now";
  if (min < 0) return `in ${fmtDuration(-min)}`;
  if (min < 60) return `${min} min ago`;
  const hours = Math.round(min / 60);
  const days = dayDiff(dateOf(value), toISODate(now));
  if (days === 0) return `${hours} h ago`;
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return fmtDate(value);
}

function fmtDuration(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  return `${h} h`;
}

export type DueTone = "overdue" | "today" | "soon" | "later" | "none";

export function fmtDue(dueDate: ISODate | undefined, now: Date): { label: string; tone: DueTone } {
  if (!dueDate) return { label: "No date", tone: "none" };
  const diff = dayDiff(toISODate(now), dueDate);
  if (diff < 0) return { label: diff === -1 ? "Overdue · yesterday" : `Overdue · ${-diff} days`, tone: "overdue" };
  if (diff === 0) return { label: "Due today", tone: "today" };
  if (diff === 1) return { label: "Tomorrow", tone: "soon" };
  if (diff < 7) return { label: format(parseDate(dueDate), "EEEE"), tone: diff <= 3 ? "soon" : "later" };
  return { label: fmtDate(dueDate), tone: "later" };
}

/** "Fri 6 – Sun 8 Nov" */
export function fmtRange(start: ISODate, end: ISODate): string {
  const a = parseDate(start);
  const b = parseDate(end);
  const sameMonth = a.getMonth() === b.getMonth();
  return sameMonth
    ? `${format(a, "EEE d")} – ${format(b, "EEE d MMM")}`
    : `${format(a, "EEE d MMM")} – ${format(b, "EEE d MMM")}`;
}

const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });
const num = new Intl.NumberFormat("en-GB");

export function fmtMoney(n: number): string {
  return gbp.format(n);
}

export function fmtNumber(n: number): string {
  return num.format(Math.round(n));
}

export function fmtCompact(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (Math.abs(n) >= 10_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return fmtNumber(n);
}

export function fmtPercent(n: number, digits = 1): string {
  return `${n.toFixed(digits)}%`;
}

export function fmtSigned(n: number, digits = 0): string {
  const s = Math.abs(n).toFixed(digits);
  return n > 0 ? `+${s}` : n < 0 ? `−${s}` : s;
}

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** "three meetings", "1 task" → words for small numbers read better aloud. */
export function countOf(n: number, singular: string, plural = `${singular}s`): string {
  const word = n >= 0 && n <= 10 ? WORDS[n] : String(n);
  return `${word} ${n === 1 ? singular : plural}`;
}

/** "a, b and c" */
export function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export function capitalise(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

export function partOfDay(now: Date): "morning" | "afternoon" | "evening" {
  const h = now.getHours();
  if (h < 12) return "morning";
  if (h < 18) return "afternoon";
  return "evening";
}

export function firstName(name: string): string {
  return name.split(/[\s&]/)[0] ?? name;
}
