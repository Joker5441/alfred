/**
 * Lightweight, deterministic language helpers for the demo assistant:
 * normalising text, spotting projects and people, and understanding dates
 * such as "next weekend", "by Friday" or "12–14 Nov".
 */
import { addDaysISO, dayOfWeek, startOfWeekISO, thisWeekendSaturday, toISODate } from "../../dates";
import type { AlfredState, Contact, ISODate, Project, Task } from "../../types";

/** Escapes text so it can be used literally inside a RegExp. */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/* ------------------------------------------------------------------ */
/* Projects & people                                                   */
/* ------------------------------------------------------------------ */

const BUILT_IN_ALIASES: Record<string, RegExp> = {
  hmrc: /\bhmrc\b|digital correspondence|requirements review|steering group/,
  nuclear: /nuclear|\bukna\b|procure|process improvement|approval matrix|\bpmo\b/,
  lvd: /london visual diary|\blvd\b|photograph|instagram|\bphoto|portrait|\bshoots?\b|\bwebsite\b|enquir|\bclients?\b|followers/,
  airbnb: /airbnb|larkspur|short[- ]?let|rental|\bguests?\b|check[- ]?(in|out)s?|clean(ing|er)|turnover|\bthe flat\b.*\b(reserve|block|book|free|available|price|rate)|\b(reserve|block|book)\b.*\bflat\b/,
  "flat-sale": /flat sale|\bsale\b|selling|sell the flat|solicitor|conveyanc|estate agent|\bbuyers?\b|whitlock|\bexchange\b|completion|fensa|leasehold|crestway|survey/,
  personal: /\bpersonal\b|passport|dentist|birthday|\bcourse\b/,
};

/** Finds the project a sentence is about (built-in aliases, then user project names). */
/** Whole-word (or whole-phrase) match, so a custom project named "AI" doesn't match inside "email". */
function wordInText(norm: string, phrase: string): boolean {
  const p = phrase.trim().toLowerCase();
  if (!p) return false;
  const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(norm);
}

export function matchProject(norm: string, state: AlfredState): Project | undefined {
  for (const p of state.projects) {
    if (!p.builtIn && p.status === "active" && wordInText(norm, p.name)) return p;
  }
  for (const p of state.projects) {
    if (!p.builtIn && p.status === "active" && wordInText(norm, p.shortName)) return p;
  }
  // "Flat sale" phrases win over the Airbnb "flat" phrases.
  const order = ["flat-sale", "hmrc", "nuclear", "airbnb", "lvd", "personal"];
  for (const id of order) {
    const re = BUILT_IN_ALIASES[id];
    if (re?.test(norm)) {
      const p = state.projects.find((x) => x.id === id);
      if (p) return p;
    }
  }
  return undefined;
}

/** Projects mentioned anywhere in the text (all matches). */
export function mentionedProjects(norm: string, state: AlfredState): Project[] {
  return state.projects.filter((p) => {
    const re = BUILT_IN_ALIASES[p.id];
    return (re && re.test(norm)) || (!p.builtIn && wordInText(norm, p.name));
  });
}

// Ordered most-specific first, so the first role match wins (e.g. "managing agent" before a bare "agent").
const ROLE_WORDS: { re: RegExp; contactId: string }[] = [
  { re: /buyer'?s solicitor/, contactId: "c-fiona" },
  { re: /managing agent|crestway/, contactId: "c-crestway" },
  { re: /estate agent/, contactId: "c-hannah" },
  { re: /my solicitor|\bsolicitor\b|conveyancer/, contactId: "c-oliver" },
  { re: /\bcleaner\b/, contactId: "c-maria" },
  { re: /handyman/, contactId: "c-dev" },
  { re: /programme manager/, contactId: "c-priya" },
  { re: /product owner/, contactId: "c-grace" },
  { re: /\bagent\b/, contactId: "c-hannah" },
];

export function matchContact(norm: string, state: AlfredState): Contact | undefined {
  const specific = ROLE_WORDS.filter((r) => r.re.test(norm))
    .map((r) => state.contacts.find((c) => c.id === r.contactId))
    .find(Boolean);
  if (specific) return specific;
  for (const c of state.contacts) {
    const first = c.name.split(/[\s&]/)[0].toLowerCase();
    if (first.length > 2 && new RegExp(`\\b${escapeRegExp(first)}\\b`).test(norm)) return c;
  }
  return undefined;
}

/* ------------------------------------------------------------------ */
/* Dates                                                               */
/* ------------------------------------------------------------------ */

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const NUMBER_WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10, fourteen: 14 };

export type When =
  | { kind: "day"; date: ISODate; label: string }
  | { kind: "range"; start: ISODate; end: ISODate; label: string }
  | { kind: "weekend"; offset: number; sat: ISODate; label: string };

function monthIndex(word: string): number {
  return MONTHS.indexOf(word.slice(0, 3));
}

/** Resolve day + month to the next occurrence on or after today (or this year if close). */
function dayMonth(today: ISODate, day: number, month: number): ISODate {
  const year = Number(today.slice(0, 4));
  let candidate = toISODate(new Date(year, month, day));
  if (candidate < addDaysISO(today, -30)) candidate = toISODate(new Date(year + 1, month, day));
  return candidate;
}

function nextWeekday(today: ISODate, target: number, forceNextWeek: boolean): ISODate {
  if (forceNextWeek) {
    const monday = addDaysISO(startOfWeekISO(today), 7);
    return addDaysISO(monday, (target + 6) % 7);
  }
  const diff = (target - dayOfWeek(today) + 7) % 7;
  return addDaysISO(today, diff);
}

/** Understands the common ways people refer to a day or period. */
export function parseWhen(norm: string, today: ISODate): When | undefined {
  const m = (re: RegExp) => norm.match(re);

  if (/weekend after next/.test(norm)) {
    const sat = addDaysISO(thisWeekendSaturday(today), 14);
    return { kind: "weekend", offset: 2, sat, label: "the weekend after next" };
  }
  if (/next weekend/.test(norm)) return { kind: "weekend", offset: 1, sat: addDaysISO(thisWeekendSaturday(today), 7), label: "next weekend" };
  if (/(this|the) weekend|\bweekend\b/.test(norm)) return { kind: "weekend", offset: 0, sat: thisWeekendSaturday(today), label: "this weekend" };

  // Explicit ranges: "12-14 nov", "12th to 14th november", "from 12 to 14 nov", "between 3 and 5 december"
  const range = m(/(\d{1,2})(?:st|nd|rd|th)?\s*(?:-|–|to|and|until|till)\s*(\d{1,2})(?:st|nd|rd|th)?\s*(?:of\s+)?([a-z]{3,9})/);
  if (range && monthIndex(range[3]) >= 0) {
    const month = monthIndex(range[3]);
    const start = dayMonth(today, Number(range[1]), month);
    const end = dayMonth(start, Number(range[2]), month);
    return { kind: "range", start, end, label: `${range[1]}–${range[2]} ${range[3]}` };
  }
  const single = m(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/) ?? null;
  if (single) return { kind: "day", date: dayMonth(today, Number(single[1]), monthIndex(single[2])), label: `${single[1]} ${single[2]}` };
  const single2 = m(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?\b/);
  if (single2) return { kind: "day", date: dayMonth(today, Number(single2[2]), monthIndex(single2[1])), label: `${single2[2]} ${single2[1]}` };

  if (/day after tomorrow/.test(norm)) return { kind: "day", date: addDaysISO(today, 2), label: "the day after tomorrow" };
  if (/\btomorrow\b/.test(norm)) return { kind: "day", date: addDaysISO(today, 1), label: "tomorrow" };
  if (/\byesterday\b/.test(norm)) return { kind: "day", date: addDaysISO(today, -1), label: "yesterday" };
  if (/\btoday\b|\btonight\b|this (morning|afternoon|evening)/.test(norm)) return { kind: "day", date: today, label: "today" };

  if (/next week/.test(norm)) {
    const monday = addDaysISO(startOfWeekISO(today), 7);
    return { kind: "range", start: monday, end: addDaysISO(monday, 6), label: "next week" };
  }
  if (/this week|rest of the week/.test(norm)) {
    return { kind: "range", start: today, end: addDaysISO(startOfWeekISO(today), 6), label: "this week" };
  }
  if (/end of (the )?week/.test(norm)) return { kind: "day", date: nextWeekday(today, 5, false), label: "the end of the week" };

  const inN = m(/\bin (\d+|a|an|one|two|three|four|five|six|seven|ten|fourteen) (day|week)s?\b/);
  if (inN) {
    const n = Number(inN[1]) || NUMBER_WORDS[inN[1]] || 1;
    const days = inN[2] === "week" ? n * 7 : n;
    return { kind: "day", date: addDaysISO(today, days), label: `in ${inN[1]} ${inN[2]}${n > 1 ? "s" : ""}` };
  }

  const wd = m(/\b(next |this |on |by |until )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)\b/);
  if (wd) {
    const idx = WEEKDAYS.findIndex((d) => d.startsWith(wd[2].slice(0, 3)));
    const date = nextWeekday(today, idx, wd[1]?.trim() === "next");
    return { kind: "day", date, label: `${wd[1]?.trim() === "next" ? "next " : ""}${WEEKDAYS[idx][0].toUpperCase()}${WEEKDAYS[idx].slice(1)}` };
  }
  return undefined;
}

/** Strips date words so they don't end up in a task title. */
export function stripWhen(text: string): string {
  return text
    .replace(/\b(by|on|for|due|before|until)?\s*(next |this )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi, "")
    .replace(/\b(by |due |for )?(today|tonight|tomorrow|day after tomorrow|next week|this week|end of (the )?week|next weekend|this weekend)\b/gi, "")
    .replace(/\b(by |on |due )?\d{1,2}(st|nd|rd|th)?\s+(of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/gi, "")
    .replace(/\bin (\d+|a|one|two|three) (day|week)s?\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function parseAmount(norm: string): number | undefined {
  const m = norm.match(/£\s?(\d{2,4})|(\d{2,4})\s?(pounds|quid|gbp)/);
  if (!m) return undefined;
  return Number(m[1] ?? m[2]);
}

/* ------------------------------------------------------------------ */
/* Finding tasks by description                                        */
/* ------------------------------------------------------------------ */

const STOP = new Set(
  "a an the my me to for of on in at as is it its this that these those please can could would you mark marked tick ticked off complete completed done finish finished as task tasks todo item i ive i've have has had and with from just now".split(" "),
);

export function stem(word: string): string {
  let w = word.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith("ed")) w = w.slice(0, -2);
  else if (w.length > 4 && w.endsWith("es")) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith("s")) w = w.slice(0, -1);
  return w;
}

export function keywords(text: string): string[] {
  return text
    .split(/[^a-z0-9']+/i)
    .map((w) => w.toLowerCase())
    .filter((w) => w && !STOP.has(w))
    .map(stem)
    .filter((w) => w.length > 1);
}

/** Scores open tasks against a description; best match first. */
export function rankTasks(description: string, tasks: Task[]): { task: Task; score: number }[] {
  const words = keywords(description);
  if (words.length === 0) return [];
  return tasks
    .map((task) => {
      const titleWords = new Set(keywords(task.title));
      const tagWords = new Set(task.tags.map(stem));
      let score = 0;
      for (const w of words) {
        if (titleWords.has(w)) score += 3;
        else if ([...titleWords].some((t) => t.startsWith(w) || w.startsWith(t))) score += 2;
        if (tagWords.has(w)) score += 1;
      }
      return { task, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || (a.task.dueDate ?? "9999").localeCompare(b.task.dueDate ?? "9999"));
}

export function isAffirmative(norm: string): boolean {
  return /^(yes|yeah|yep|yup|sure|ok|okay|go on|go ahead|please|do it|absolutely|sounds good|y)\b/.test(norm);
}

export function isNegative(norm: string): boolean {
  return /^(no|nope|nah|not now|no thanks|cancel|never mind)\b/.test(norm);
}

export function sentenceCase(s: string): string {
  const t = s.trim().replace(/[.!?]+$/, "");
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}
