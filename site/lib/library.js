// Pure library logic, shared by the site and the extension.
// Shape: { version: 1, hidden: { [id]: removedAt },
//          videos: { [id]: { id, title, channel, channelUrl, duration, savedAt, likedAt, watchedAt } } }

export const FLAGS = ["savedAt", "likedAt", "watchedAt"];
const META = ["title", "channel", "channelUrl", "duration"];
const ID = /^[\w-]{11}$/;

export const emptyLibrary = () => ({ version: 1, videos: {}, hidden: {} });

/** YouTube video id from a URL or a bare id, or null. */
export function videoId(input) {
  const text = String(input ?? "").trim();
  if (ID.test(text)) return text;
  let url;
  try { url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`); } catch { return null; }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  let id = null;
  if (host === "youtu.be") id = url.pathname.split("/")[1];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = url.pathname === "/watch"
      ? url.searchParams.get("v")
      : url.pathname.match(/^\/(?:shorts|live|embed|v)\/([^/]+)/)?.[1];
  }
  return id && ID.test(id) ? id : null;
}

/** Ops are replayable, so they can be re-applied on top of a newer remote copy. */
export function applyOp(library, op) {
  const videos = { ...library.videos }, hidden = { ...library.hidden };
  if (op.type === "flag" && FLAGS.includes(op.flag) && ID.test(op.id)) {
    const video = { ...(videos[op.id] ?? { id: op.id }) };
    for (const key of META) if (op.meta?.[key]) video[key] = op.meta[key];
    if (op.at) video[op.flag] = op.at; else delete video[op.flag];
    videos[op.id] = video;
    if (op.at && op.flag !== "watchedAt") delete hidden[op.id]; // saving or liking brings a removed video back
  } else if (op.type === "clear" && FLAGS.includes(op.flag)) {
    for (const [id, { [op.flag]: _, ...rest }] of Object.entries(videos)) videos[id] = rest;
  }
  if (op.type === "remove" && ID.test(op.id)) {
    delete videos[op.id];
    hidden[op.id] = op.at;
  } else if (op.type === "restore" && ID.test(op.id)) {
    delete hidden[op.id];
    if (op.video) videos[op.id] = { ...op.video, ...videos[op.id] };
  } else if (op.type === "duration" && videos[op.id]) {
    videos[op.id] = { ...videos[op.id], duration: op.duration };
  }
  for (const [id, video] of Object.entries(videos)) {
    if (!FLAGS.some((flag) => video[flag])) delete videos[id];
  }
  return { ...library, version: 1, videos, hidden };
}

export const applyOps = (library, ops) => ops.reduce(applyOp, library);

export const flagged = (library, flag) =>
  Object.values(library.videos).filter((v) => v[flag]).sort((a, b) => b[flag].localeCompare(a[flag]));
