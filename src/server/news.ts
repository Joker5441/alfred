/**
 * Live headlines for "Would you like a rundown of the news?".
 * Reads a public RSS feed (BBC News by default: free, no account or key).
 * Change it with NEWS_RSS_URL and NEWS_SOURCE_NAME in .env.local.
 */
import type { Headline, NewsFeed } from "@/core/assistant/types";
import { effectiveEnv } from "@/server/secrets";

const DEFAULT_FEED_URL = "https://feeds.bbci.co.uk/news/rss.xml";
const FRESH_FOR_MS = 15 * 60 * 1000;

let cache: { at: number; url: string; feed: NewsFeed } | null = null;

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
  const env = effectiveEnv();
  const feedUrl = env.NEWS_RSS_URL || DEFAULT_FEED_URL;
  const source = env.NEWS_SOURCE_NAME || "BBC News";
  if (cache && cache.url === feedUrl && Date.now() - cache.at < FRESH_FOR_MS) return cache.feed;
  const res = await fetch(feedUrl, { signal: AbortSignal.timeout(6000), headers: { "User-Agent": "Alfred personal assistant" } });
  if (!res.ok) throw new Error(`News feed returned ${res.status}`);
  const feed = { source, items: parseRss(await res.text()).slice(0, 8) };
  cache = { at: Date.now(), url: feedUrl, feed };
  return feed;
}
