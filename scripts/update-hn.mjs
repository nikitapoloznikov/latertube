// The Hacker News rule: add recent YouTube posts that reached minPoints to site/data/hn.json.
// Source is HN's public search API. Settings live in rules/hacker-news.json.
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { videoId } from "../site/lib/library.js";

const RULE = new URL("../rules/hacker-news.json", import.meta.url);
const FEED = new URL("../site/data/hn.json", import.meta.url);

/** Best-scoring post per video, as feed entries. */
export function pickPosts(hits, rule) {
  const best = new Map();
  for (const hit of hits) {
    const id = videoId(hit.url);
    if (!id || (hit.points ?? 0) < rule.minPoints) continue;
    if (!rule.includeShorts && /\/shorts\//.test(hit.url)) continue;
    if ((best.get(id)?.points ?? -1) >= hit.points) continue;
    best.set(id, {
      id, title: hit.title.replace(/\s*\[video\]\s*$/i, ""), hnId: hit.objectID,
      points: hit.points, comments: hit.num_comments ?? 0, postedAt: hit.created_at,
    });
  }
  return [...best.values()];
}

/** Keeps old entries, refreshes scores, never drops a lower-scoring repost over a better one. */
export function mergeFeed(existing, fresh) {
  const feed = new Map(existing.map((v) => [v.id, v]));
  for (const video of fresh) {
    const old = feed.get(video.id);
    if (old && old.hnId !== video.hnId && old.points > video.points) continue;
    feed.set(video.id, { ...old, ...video, title: old?.title ?? video.title });
  }
  return [...feed.values()].sort((a, b) => b.postedAt.localeCompare(a.postedAt));
}

async function search(rule, from) {
  const since = Math.floor((from ?? Date.now() - rule.lookbackDays * 86400e3) / 1000);
  const hits = await Promise.all(["youtube.com", "youtu.be"].map(async (query) => {
    const params = new URLSearchParams({
      query, tags: "story", restrictSearchableAttributes: "url", hitsPerPage: "1000",
      numericFilters: `created_at_i>${since},points>=${rule.minPoints}`,
    });
    const response = await fetch(`https://hn.algolia.com/api/v1/search_by_date?${params}`, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`HN search failed: ${response.status}`);
    const { hits, nbHits } = await response.json();
    if (nbHits > hits.length) throw new Error(`HN returned ${hits.length} of ${nbHits} posts. Use a later --since date.`);
    return hits;
  }));
  return hits.flat();
}

/** Title and channel from YouTube. Returns null when the video is deleted or private. */
async function describe(video) {
  const url = `https://www.youtube.com/watch?v=${video.id}`;
  const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(15000) });
  if (response.status === 400 || response.status === 404) return null;
  if (!response.ok) { // 401 means embedding is off (keep the HN title) or the video is private (which has no thumbnail)
    const thumbnail = await fetch(`https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`, { method: "HEAD", signal: AbortSignal.timeout(15000) });
    return thumbnail.status === 404 ? null : video;
  }
  const info = await response.json();
  return { ...video, title: info.title, channel: info.author_name, channelUrl: info.author_url };
}

async function main() {
  const rule = JSON.parse(await readFile(RULE, "utf8"));
  const current = JSON.parse(await readFile(FEED, "utf8").catch(() => '{"videos":[]}'));
  const known = new Set(current.videos.filter((v) => v.channel).map((v) => v.id));
  const sinceArg = process.argv.indexOf("--since"); // backfill: npm run update-hn -- --since 2026-10-31
  const from = sinceArg > 0 ? Date.parse(process.argv[sinceArg + 1]) : undefined;
  if (Number.isNaN(from)) throw new Error("--since needs a date like 2026-10-31");
  // Recheck entries YouTube gave no details for: some have since been deleted or made private.
  const unsure = current.videos.filter((v) => !v.channel);
  const gone = new Set((await Promise.all(unsure.map(async (v) => await describe(v).catch(() => v) ? null : v.id))).filter(Boolean));
  const kept = current.videos.filter((v) => !gone.has(v.id));
  const posts = pickPosts(await search(rule, from), rule);
  const described = [];
  for (let i = 0; i < posts.length; i += 10) { // ten at a time, to be gentle on YouTube
    described.push(...await Promise.all(posts.slice(i, i + 10).map((v) => known.has(v.id) ? v : describe(v).catch(() => v))));
  }
  const videos = mergeFeed(kept, described.filter(Boolean));
  // Keep a freshly fetched YouTube title over an earlier HN fallback.
  const titles = new Map(described.filter((v) => v?.channel).map((v) => [v.id, v.title]));
  for (const v of videos) if (titles.has(v.id)) v.title = titles.get(v.id);
  await writeFile(FEED, JSON.stringify({ updatedAt: new Date().toISOString(), videos }, null, 1) + "\n");
  console.log(`${posts.length} posts matched, ${videos.length - kept.length} new, ${gone.size} unavailable removed, ${videos.length} total`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
