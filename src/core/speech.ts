/**
 * Makes Alfred's replies sound natural when spoken, whichever voice reads them
 * (browser voice or a neural voice such as ElevenLabs). Pure functions, no browser APIs.
 */

const HOURS = ["twelve", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven"];
const DAYS: Record<string, string> = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };
const MONTHS: Record<string, string> = {
  Jan: "January", Feb: "February", Mar: "March", Apr: "April", May: "May", Jun: "June", Jul: "July",
  Aug: "August", Sep: "September", Sept: "September", Oct: "October", Nov: "November", Dec: "December",
};

/** 9:30 → "half past nine", 14:00 → "two o'clock", 12:00 → "noon". */
export function spokenClock(hours: number, minutes: number): string {
  if (hours === 12 && minutes === 0) return "noon";
  if (hours === 0 && minutes === 0) return "midnight";
  const word = (h: number) => HOURS[h % 12];
  if (minutes === 0) return `${word(hours)} o'clock`;
  if (minutes === 15) return `quarter past ${word(hours)}`;
  if (minutes === 30) return `half past ${word(hours)}`;
  if (minutes === 45) return `quarter to ${word(hours + 1)}`;
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")}`;
}

/**
 * Describes a calendar item for speech:
 * "Portrait session: Amara Okafor" at 10:00 → "the portrait session with Amara Okafor at ten o'clock".
 */
export function spokenEvent(title: string, start: string): string {
  let t = title.replace(/\s*\([^)]*\)/g, "").replace(/\s*&\s*/g, " and ").trim();
  const colon = t.match(/^(.+?):\s+(.+)$/);
  if (colon) {
    const isName = /^[A-Z][\w'’-]*( (and )?[A-Z][\w'’-]*)*$/.test(colon[2]);
    t = `${colon[1]} ${isName ? "with" : "for"} ${colon[2]}`;
  }
  if (!/^[A-Z0-9]{2,}\b/.test(t)) t = t.charAt(0).toLowerCase() + t.slice(1);
  const article = /^(dinner|lunch|breakfast|brunch|drinks|coffee)\b/.test(t) ? "" : "the ";
  const d = new Date(start);
  return `${article}${t} at ${spokenClock(d.getHours(), d.getMinutes())}${d.getHours() >= 17 ? " this evening" : ""}`;
}

/** Rewrites written text into something that reads aloud naturally. */
export function prepareSpeech(text: string): string {
  let t = text;
  t = t.replace(/\*\*|__|`/g, "");
  t = t.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  t = t.replace(/^\s*>\s?/gm, "");
  t = t.replace(/^\s*(?:[•*-]|\d+\.)\s+(.*?)\s*$/gm, (_, item: string) => (/[.!?]$/.test(item) ? item : `${item}.`));
  t = t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "");
  t = t.replace(/£\s?(\d[\d,]*)(?:\.\d{2})?/g, "$1 pounds");
  t = t.replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (\d{1,2})(?: (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec))?\b/g, (_, d: string, n: string, m?: string) => `${DAYS[d]} ${n}${m ? ` ${MONTHS[m]}` : ""}`);
  t = t.replace(/\b(\d{1,2}) (Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\b/g, (_, n: string, m: string) => `${n} ${MONTHS[m]}`);
  t = t.replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g, (_, h: string, m: string) => spokenClock(Number(h), Number(m)));
  t = t.replace(/\s*–\s*/g, " to ").replace(/\s*—\s*/g, ", ");
  t = t.replace(/\s*·\s*/g, ", ");
  t = t.replace(/\s*&\s*/g, " and ");
  t = t.replace(/\s*\(([^)]*)\)/g, ", $1,");
  t = t.replace(/\be\.g\.\s?/gi, "for example ").replace(/\bvs\.?(?=\s)/g, "versus");
  t = t.replace(/\s*\n+\s*/g, " ");
  t = t.replace(/,\s*([.,!?:;])/g, "$1").replace(/\s{2,}/g, " ");
  return t.trim();
}

/** Splits text into chunks of whole sentences, so speech starts quickly and pauses naturally. */
export function splitForSpeech(text: string, max = 260): string[] {
  const sentences = text.match(/[^.!?]+[.!?]+["'’”)\]]*|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
  const chunks: string[] = [];
  let current = "";
  for (const s of sentences) {
    if (current && (current + " " + s).length > max) {
      chunks.push(current);
      current = s;
    } else {
      current = current ? `${current} ${s}` : s;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}
