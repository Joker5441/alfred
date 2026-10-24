/**
 * Helpers for writing the fictional scenario relative to "today", so the demo
 * always looks current no matter when it is run.
 */
import { addDaysISO, addWorkdays, atLocal, isWeekendDate, nextWorkday, thisWeekendSaturday, toISODate } from "@/core/dates";
import type { ISODate, ISODateTime } from "@/core/types";

export interface SeedContext {
  now: Date;
  today: ISODate;
  isWeekend: boolean;
  /** Calendar day relative to today. */
  d(offset: number): ISODate;
  /** Moment on a calendar day relative to today. */
  at(offset: number, time: string): ISODateTime;
  /** Working day: 0 = today (or next Monday at weekends), 1 = the working day after, -1 = previous working day. */
  wd(n: number): ISODate;
  wat(n: number, time: string): ISODateTime;
  /** Saturday of "this weekend". */
  thisSat: ISODate;
  rand(): number;
  int(min: number, max: number): number;
  pick<T>(items: T[]): T;
}

/** Small deterministic random generator so every reset produces identical data. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSeedContext(now: Date): SeedContext {
  const today = toISODate(now);
  const rand = mulberry32(20261024);
  const firstWorkday = nextWorkday(today);
  const wd = (n: number) => (n >= 0 ? addWorkdays(firstWorkday, n) : addWorkdays(today, n));
  return {
    now,
    today,
    isWeekend: isWeekendDate(today),
    d: (offset) => addDaysISO(today, offset),
    at: (offset, time) => atLocal(addDaysISO(today, offset), time),
    wd,
    wat: (n, time) => atLocal(wd(n), time),
    thisSat: thisWeekendSaturday(today),
    rand,
    int: (min, max) => Math.floor(rand() * (max - min + 1)) + min,
    pick: (items) => items[Math.floor(rand() * items.length)],
  };
}
