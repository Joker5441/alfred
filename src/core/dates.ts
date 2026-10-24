/**
 * Date helpers shared by the seed data, business logic and assistant.
 *
 * Calendar days ("2026-10-24") are always interpreted in local time, never UTC,
 * so a task due "today" stays due today regardless of timezone offsets.
 */
import { addDays, differenceInCalendarDays, format } from "date-fns";
import type { ISODate, ISODateTime } from "./types";

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/;

/** Local calendar day → "YYYY-MM-DD". */
export function toISODate(d: Date): ISODate {
  return format(d, "yyyy-MM-dd");
}

/** Parse an ISODate (as local midnight) or an ISODateTime. */
export function parseDate(value: ISODate | ISODateTime): Date {
  if (DATE_RE.test(value)) {
    const [y, m, d] = value.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(value);
}

export function addDaysISO(date: ISODate, days: number): ISODate {
  return toISODate(addDays(parseDate(date), days));
}

/** Number of calendar days from `a` to `b` (positive when b is later). */
export function dayDiff(a: ISODate | ISODateTime | Date, b: ISODate | ISODateTime | Date): number {
  const da = a instanceof Date ? a : parseDate(a);
  const db = b instanceof Date ? b : parseDate(b);
  return differenceInCalendarDays(db, da);
}

/** Combine a calendar day and "HH:mm" into an exact moment. */
export function atLocal(date: ISODate, time: string): ISODateTime {
  const d = parseDate(date);
  const [h, m] = time.split(":").map(Number);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

/** The calendar day an ISO value falls on. */
export function dateOf(value: ISODate | ISODateTime): ISODate {
  return DATE_RE.test(value) ? value : toISODate(parseDate(value));
}

export function timeOf(value: ISODateTime): string {
  return format(parseDate(value), "HH:mm");
}

/** 0 = Sunday … 6 = Saturday */
export function dayOfWeek(date: ISODate): number {
  return parseDate(date).getDay();
}

export function isWeekendDate(date: ISODate): boolean {
  const d = dayOfWeek(date);
  return d === 0 || d === 6;
}

/** Each night of a stay: check-in day up to (not including) check-out day. */
export function eachNight(checkIn: ISODate, checkOut: ISODate): ISODate[] {
  const nights: ISODate[] = [];
  for (let d = checkIn; d < checkOut; d = addDaysISO(d, 1)) nights.push(d);
  return nights;
}

/** Monday of the week containing `date`. */
export function startOfWeekISO(date: ISODate): ISODate {
  const dow = dayOfWeek(date);
  return addDaysISO(date, dow === 0 ? -6 : 1 - dow);
}

/**
 * The Saturday of "this weekend": today if it's Saturday, yesterday if it's
 * Sunday, otherwise the coming Saturday.
 */
export function thisWeekendSaturday(today: ISODate): ISODate {
  const dow = dayOfWeek(today);
  if (dow === 6) return today;
  if (dow === 0) return addDaysISO(today, -1);
  return addDaysISO(today, 6 - dow);
}

/** Next working day on or after `date` (Mon–Fri). */
export function nextWorkday(date: ISODate): ISODate {
  let d = date;
  while (isWeekendDate(d)) d = addDaysISO(d, 1);
  return d;
}

/** Moves `n` working days from `date` (n may be negative). */
export function addWorkdays(date: ISODate, n: number): ISODate {
  let d = date;
  const step = n < 0 ? -1 : 1;
  let remaining = Math.abs(n);
  while (remaining > 0) {
    d = addDaysISO(d, step);
    if (!isWeekendDate(d)) remaining -= 1;
  }
  return d;
}

/**
 * Returns a copy of `value` with every ISO date / datetime string moved by
 * `days` calendar days. Used to keep the demo scenario current ("rolling dates").
 */
export function shiftDatesDeep<T>(value: T, days: number): T {
  if (days === 0) return value;
  const visit = (v: unknown): unknown => {
    if (typeof v === "string") {
      if (DATE_RE.test(v)) return addDaysISO(v, days);
      if (DATETIME_RE.test(v)) return addDays(new Date(v), days).toISOString();
      return v;
    }
    if (Array.isArray(v)) return v.map(visit);
    if (v && typeof v === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, inner] of Object.entries(v)) out[k] = visit(inner);
      return out;
    }
    return v;
  };
  return visit(value) as T;
}
