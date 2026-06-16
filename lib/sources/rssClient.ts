import type { RawFeedItem } from "@/types";

function text(xml: string, tag: string): string {
  const match = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`, "i"));
  return match?.[1]?.replace(/<[^>]+>/g, "").trim() ?? "";
}

export async function fetchRssFeed(url: string): Promise<RawFeedItem[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const requestInit: RequestInit & { next?: { revalidate: number } } = {
      headers: { "User-Agent": "Northstar/1.0" },
      next: { revalidate: 300 },
      signal: controller.signal,
    };
    const response = await fetch(url, requestInit);
    if (!response.ok) throw new Error(`RSS request failed (${response.status})`);
    const xml = await response.text();
    return [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].slice(0, 30).map((match, index) => {
      const item = match[1];
      const link = text(item, "link");
      return {
        id: text(item, "guid") || link || `${url}-${index}`,
        title: text(item, "title"),
        link,
        description: text(item, "description"),
        publishedAt: text(item, "pubDate"),
        source: text(item, "source"),
      };
    });
  } finally {
    clearTimeout(timeout);
  }
}
