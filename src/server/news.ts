/**
 * Live headlines for "Would you like a rundown of the news?".
 * Reads a public RSS feed (BBC News by default: free, no account or key).
 * Change it with NEWS_RSS_URL and NEWS_SOURCE_NAME in .env.local.
 */
import type { Headline, NewsFeed } from "@/core/assistant/types";

const FEED_URL = process.env.NEWS_RSS_URL || "https://feeds.bbci.co.uk/news/rss.xml";
const SOURCE = process.env.NEWS_SOURCE_NAME || "BBC News";
const FRESH_FOR_MS = 15 * 60 * 1000;

let cache: { at: number; feed: NewsFeed } | null = null;

function decode(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}

/** Extracts items from RSS XML without an XML library. */
export function parseRss(xml: string): Headline[] {
  const items: Headline[] = [];
  for (const match of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)) {
    const body = match[1];
    const field = (tag: string) => decode(body.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`))?.[1] ?? "");
    const title = field("title");
    if (title) items.push({ title, summary: field("description"), link: field("link") });
  }
  return items;
}

export async function fetchHeadlines(): Promise<NewsFeed> {
  if (cache && Date.now() - cache.at < FRESH_FOR_MS) return cache.feed;
  const res = await fetch(FEED_URL, { signal: AbortSignal.timeout(6000), headers: { "User-Agent": "Alfred personal assistant" } });
  if (!res.ok) throw new Error(`News feed returned ${res.status}`);
  const feed = { source: SOURCE, items: parseRss(await res.text()).slice(0, 8) };
  cache = { at: Date.now(), feed };
  return feed;
}
