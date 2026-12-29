import { flagged, videoId } from "./lib/library.js";
import { store } from "./store.js";
import { probeDuration } from "./duration.js";
import { icon } from "./icons.js";

const $ = (selector, root = document) => root.querySelector(selector);
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const safeUrl = (value) => /^https:\/\/www\.youtube\.com\//.test(value ?? "") ? value : "https://www.youtube.com/";

const PAGES = [["", "Home", "home"], ["tv", "TV", "tv"], ["later", "Watch later", "later"], ["liked", "Liked", "like"], ["history", "History", "history"], ["settings", "Settings", "settings"]];
const LISTS = {
  later: { flag: "savedAt", title: "Watch later", empty: ["Nothing saved yet", "Use the Chrome extension on YouTube, or press Add and paste a link."] },
  liked: { flag: "likedAt", title: "Liked", empty: ["No liked videos", "Videos you like here will show up on this page."] },
  history: { flag: "watchedAt", title: "History", empty: ["No history yet", "Videos you watch here will show up on this page."] },
};
let feed = [], feedFailed = false, chip = "All", known = new Map(), player = null;

// ---------- data
const clock = (s) => { s = Math.round(s); const p = (n) => String(n).padStart(2, "0"); return s >= 3600 ? `${s / 3600 | 0}:${p((s % 3600) / 60 | 0)}:${p(s % 60)}` : `${s / 60 | 0}:${p(s % 60)}`; };
function ago(iso) {
  const seconds = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  for (const [name, size] of [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]]) {
    const n = Math.floor(seconds / size);
    if (n) return `${n} ${name}${n > 1 ? "s" : ""} ago`;
  }
  return "just now";
}
function index() {
  known = new Map(feed.map((v) => [v.id, v]));
  for (const v of Object.values(store.library.videos)) known.set(v.id, { ...known.get(v.id), ...v });
}
const plain = (v) => known.get(v.id) ?? v;
const everything = () => { const { hidden } = store.library; return [...known.values()].filter((v) => !hidden?.[v.id]).sort((a, b) => when(b).localeCompare(when(a))); };
const when = (v) => v.savedAt ?? v.postedAt ?? v.likedAt ?? v.watchedAt ?? "";

// Suggestions: a new random order on every page load, steady until the next one. Watched videos go last.
const seed = crypto.getRandomValues(new Uint32Array(1))[0];
const rank = (id) => { let h = seed; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 0x5bd1e995) ^ (h >>> 15); return (Math.imul(h ^ (h >>> 13), 0x5bd1e995) ^ (h >>> 16)) >>> 0; };
const suggested = () => everything().sort((a, b) => !!a.watchedAt - !!b.watchedAt || rank(a.id) - rank(b.id));

// ---------- pieces
/** A window: title bar, then content. */
const win = (title, body, className = "", note = "") => `<section class="win ${className}"><header class="bar"><h1>${esc(title)}</h1>${note ? `<span>${note}</span>` : ""}</header>${body}</section>`;
const hnLink = (v) => v.hnId ? `<a class="hn" href="https://news.ycombinator.com/item?id=${esc(v.hnId)}" target="_blank" rel="noopener">${v.points} points</a>` : "";
const saveLabel = (v) => v.savedAt ? "Remove from Watch later" : "Save to Watch later";
function card(v, flag) {
  const position = store.position(v.id), duration = v.duration || position?.duration;
  const date = flag ? v[flag] : when(v);
  const verb = flag === "watchedAt" ? "Watched" : flag === "likedAt" ? "Liked" : (flag || v.savedAt) ? "Saved" : "";
  return `<article class="card ${v.watchedAt ? "seen" : ""}" data-id="${v.id}">
    <a class="thumb" href="#/watch/${v.id}" tabindex="-1" aria-hidden="true"><img src="https://i.ytimg.com/vi/${v.id}/hq720.jpg" data-fallback="https://i.ytimg.com/vi/${v.id}/mqdefault.jpg" alt="" loading="lazy">
      ${duration ? `<span class="dur">${clock(duration)}</span>` : ""}
      ${position?.duration ? `<span class="progress"><i style="width:${Math.min(100, 100 * position.time / position.duration)}%"></i></span>` : ""}</a>
    <button class="save ${v.savedAt ? "on" : ""}" data-toggle="savedAt" title="${saveLabel(v)}" aria-label="${saveLabel(v)}">${icon(v.savedAt ? "check" : "later")}</button>
    <div class="info"><div>
      <a href="#/watch/${v.id}"><h3 class="title">${esc(v.title || "YouTube video")}</h3></a>
      ${v.channel ? `<p class="sub"><a href="${esc(safeUrl(v.channelUrl))}" target="_blank" rel="noopener">${esc(v.channel)}</a></p>` : ""}
      <p class="sub">${[hnLink(v), `${verb} ${ago(date)}`.trim()].filter(Boolean).join(" • ")}</p>
    </div><button class="more" data-more aria-label="More actions" aria-haspopup="menu">${icon("more")}</button></div></article>`;
}
const cards = (videos, layout, flag) => `<div class="${layout}">${videos.map((v) => card(v, flag)).join("")}</div>`;
const empty = (title, text) => `<div class="empty"><h2>${title}</h2><p>${text}</p></div>`;
const feedNotice = () => empty(feedFailed ? "Couldn't load the Hacker News feed" : "No videos here yet", feedFailed ? "Reload the page to try again." : "The feed updates once a day.");

function toast(text, undo) {
  const el = $("#toast");
  el.textContent = text;
  if (undo) { const button = document.createElement("button"); button.textContent = "Undo"; button.onclick = () => { el.classList.remove("show"); undo(); }; el.append(button); }
  el.classList.add("show");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove("show"), undo ? 7000 : 3000);
}

// ---------- pages
const count = (n) => `${n} video${n === 1 ? "" : "s"}`;
function homePage() {
  const all = suggested();
  const counts = new Map();
  for (const v of all) if (v.channel) counts.set(v.channel, (counts.get(v.channel) ?? 0) + 1);
  const channels = [...counts].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const filters = new Map([["All", () => true], ["Saved", (v) => v.savedAt], ["Hacker News", (v) => v.hnId], ["Unwatched", (v) => !v.watchedAt], ...channels.map(([name]) => [name, (v) => v.channel === name])]);
  if (!filters.has(chip)) chip = "All";
  const shown = all.filter(filters.get(chip));
  return win("Home", `<div class="chips">${[...filters.keys()].map((name) => `<button class="btn chip ${name === chip ? "on" : ""}" data-chip="${esc(name)}" aria-pressed="${name === chip}">${esc(name)}</button>`).join("")}</div>
    ${shown.length ? cards(shown, "grid") : chip === "Saved" ? empty(...LISTS.later.empty) : feedNotice()}`, "", count(shown.length));
}
function listPage(name) {
  const { flag, title, empty: text } = LISTS[name];
  const videos = flagged(store.library, flag).map(plain);
  const clear = name === "history" && videos.length ? `<div class="tools"><button class="btn" data-clear>Clear history</button></div>` : "";
  return win(title, clear + (videos.length ? cards(videos, "list", flag) : empty(...text)), "narrow", count(videos.length));
}
function searchPage(query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const videos = everything().filter((v) => { const text = `${v.title} ${v.channel ?? ""}`.toLowerCase(); return words.every((w) => text.includes(w)); });
  return win(`Search: ${query}`, videos.length ? cards(videos, "list") : empty("No results found", "Search covers your library and the Hacker News feed."), "narrow", count(videos.length));
}
const actions = (v) => `
  <button class="btn ${v.likedAt ? "on" : ""}" data-toggle="likedAt" aria-pressed="${!!v.likedAt}">${icon("like")}${v.likedAt ? "Liked" : "Like"}</button>
  <button class="btn ${v.savedAt ? "on" : ""}" data-toggle="savedAt" aria-pressed="${!!v.savedAt}">${icon(v.savedAt ? "check" : "later")}${v.savedAt ? "Saved" : "Save"}</button>
  <a class="btn" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener">${icon("open")}YouTube</a>
  <button class="btn" data-remove>${icon("trash")}Remove</button>`;
const upNext = (id) => {
  const rest = suggested().filter((v) => v.id !== id);
  return [...rest.filter((v) => v.savedAt && !v.watchedAt), ...rest.filter((v) => !v.savedAt && !v.watchedAt), ...rest.filter((v) => v.watchedAt)].slice(0, 20);
};
const startAt = (id) => { const p = store.position(id); return p && p.time < p.duration - 15 ? Math.floor(p.time) : 0; };
function playerFrame(v) {
  const params = new URLSearchParams({ autoplay: 1, enablejsapi: 1, origin: location.origin, rel: 0, start: startAt(v.id) });
  return `<div class="player"><iframe id="player" src="https://www.youtube.com/embed/${v.id}?${params}" title="${esc(v.title || "Video player")}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
}
function watchPage(id) {
  const v = known.get(id) ?? { id };
  const facts = [v.channel && `<a href="${esc(safeUrl(v.channelUrl))}" target="_blank" rel="noopener">${esc(v.channel)}</a>`,
    v.hnId && `<a class="hn" href="https://news.ycombinator.com/item?id=${esc(v.hnId)}" target="_blank" rel="noopener">${v.points} points, ${v.comments} comments</a> on Hacker News, ${ago(v.postedAt)}`].filter(Boolean).join("<br>");
  return `<div class="watch" data-id="${id}">${win(v.title || "YouTube video", `${playerFrame(v)}<div class="owner"><div class="facts">${facts}</div><div class="actions">${actions(v)}</div></div>`)}
    ${win("Up next", `<div class="next">${upNext(id).map((x) => card(x)).join("")}</div>`, "queue")}</div>`;
}
// ---------- TV: plays one video after another, for as long as the page is open
const CHANNELS = { All: () => true, Saved: (v) => v.savedAt };
const tv = { channel: "All", id: null, played: new Set(), failures: 0, off: false };
/** What to play next: unwatched first, in this visit's random order. Starts over once everything has been on. */
function upcoming() {
  const pool = suggested().filter((v) => CHANNELS[tv.channel](v) && v.id !== tv.id);
  return pool.find((v) => !tv.played.has(v.id)) ?? pool[0];
}
function tvPage() {
  const now = known.get(tv.id);
  if (!now || store.library.hidden?.[tv.id] || !CHANNELS[tv.channel](now)) tv.id = upcoming()?.id ?? null;
  const v = known.get(tv.id), tabs = Object.keys(CHANNELS).map((name) => `<button class="btn chip ${name === tv.channel ? "on" : ""}" data-channel="${name}" aria-pressed="${name === tv.channel}">${name}</button>`).join("");
  const waiting = !navigator.userActivation?.hasBeenActive; // browsers block sound until the first click
  const screen = !v ? empty("Nothing on this channel", tv.channel === "Saved" ? "Save some videos and they will play here." : "The feed updates once a day.")
    : tv.off || waiting ? `<div class="player off"><button class="btn primary" data-power>${icon("tv")}${tv.off ? "Try again" : "Turn on"}</button>${tv.off ? "<p>Several videos in a row wouldn't play. Check your connection.</p>" : ""}</div>` : playerFrame(v);
  return `<div class="tv" data-id="${tv.id ?? ""}">${win(v?.title ?? "TV", `${screen}<div class="owner"><div class="facts"></div><div class="actions"></div></div><div class="chips">${tabs}</div>`)}</div>`;
}
/** Updates everything around the screen without touching playback. */
function refreshTv() {
  const root = $(".tv"), v = known.get(tv.id), next = upcoming();
  root.dataset.id = tv.id ?? "";
  if (!v) return;
  $("h1", root).textContent = v.title;
  $(".facts", root).innerHTML = [esc(v.channel), next && `Next: ${esc(next.title)}`].filter(Boolean).join("<br>");
  $(".actions", root).innerHTML = `<button class="btn" data-next>${icon("next")}Next</button>
    <button class="btn ${v.savedAt ? "on" : ""}" data-toggle="savedAt" aria-pressed="${!!v.savedAt}">${icon(v.savedAt ? "check" : "later")}${v.savedAt ? "Saved" : "Save"}</button>
    <button class="btn" data-remove>${icon("trash")}Remove</button><button class="btn" data-full>${icon("full")}Full screen</button>`;
  document.title = `${v.title} - McLuhanTube`;
}
function rebuildTv() { player = null; clearTimeout(tv.watchdog); $("#view").innerHTML = tvPage(); refreshTv(); if ($("#player")) tuneIn(); }
/** Follows the video now on screen. */
function tuneIn() {
  player = { id: tv.id, saved: 0, tv: true, started: false };
  tv.played.add(tv.id);
  clearTimeout(tv.watchdog);
  tv.watchdog = setTimeout(() => skipBroken(), 45000); // long enough for an advert
  const frame = $("#player");
  frame.onload ??= () => {
    tell({ event: "listening", id: "player" });
    tell({ event: "command", func: "addEventListener", args: ["onError"] });
  };
}
const tell = (message) => $("#player")?.contentWindow.postMessage(JSON.stringify(message), "https://www.youtube.com");
function playNext() {
  const next = upcoming();
  if (!next) return;
  if (CHANNELS[tv.channel] && suggested().filter(CHANNELS[tv.channel]).every((v) => tv.played.has(v.id))) tv.played.clear();
  tv.id = next.id;
  if (!$("#player")) return rebuildTv();
  tuneIn(); // same player, so full screen and sound carry over
  tell({ event: "command", func: "loadVideoById", args: [next.id, startAt(next.id)] });
  refreshTv();
}
function skipBroken() {
  if (++tv.failures < 5) return playNext();
  tv.off = true; rebuildTv();
}
function tvMessage({ event, info }) {
  if (event === "onError") return skipBroken();
  if (info?.playerState === 1 && !player.started) { player.started = true; tv.failures = 0; clearTimeout(tv.watchdog); }
  if (info?.playerState === 0 && player.started) return playNext();
  // Zapping past something shouldn't count as watching it.
  if (player.started && info?.currentTime) {
    player.from ??= info.currentTime;
    if (!player.logged && info.currentTime - player.from > 30) { player.logged = true; store.setFlag("watchedAt", known.get(player.id), true); }
  }
}

function removedList() {
  const ids = Object.entries(store.library.hidden ?? {}).sort((a, b) => b[1].localeCompare(a[1]));
  return ids.length ? ids.map(([id]) => `<div class="row removed" data-id="${id}"><a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener">${esc(known.get(id)?.title || id)}</a><button class="btn text" data-restore>Restore</button></div>`).join("")
    : "<p>Videos you remove are listed here, so you can bring them back.</p>";
}
function settingsPage() {
  const status = store.connected
    ? `<p>Connected to <b>${esc(store.repo)}</b>. ${store.pending ? `${store.pending} change${store.pending > 1 ? "s" : ""} waiting to sync.` : "Everything is synced."}</p>
       <p class="error">${esc(store.error)}</p><div class="row"><button class="btn" data-sync>Sync now</button><button class="btn text" data-disconnect>Disconnect</button></div>`
    : `<p>Your library is saved only in this browser until you connect it to your private GitHub repo.</p>
       <ol><li><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Create a fine-grained token</a>.</li>
       <li>Under Repository access, choose "Only select repositories" and pick your library repo.</li>
       <li>Under Permissions, set Contents to "Read and write". Leave the rest alone.</li></ol>
       <form id="connect"><label>Library repo<input name="repo" value="${esc(store.repo)}" autocomplete="off"></label>
       <label>Token<input name="token" type="password" placeholder="github_pat_..." autocomplete="off"></label>
       <p class="error" role="alert"></p><button class="btn primary">Connect</button></form>`;
  return win("Settings", `<div class="settings"><h2>Library sync</h2>${status}
    <h2>Removed videos</h2>${removedList()}
    <h2>Hacker News</h2><p>New videos arrive daily through Hacker News' public search. Change the points cutoff in <a href="https://github.com/nikitapoloznikov/latertube/blob/main/rules/hacker-news.json" target="_blank" rel="noopener">rules/hacker-news.json</a>.</p></div>`, "narrow");
}

// ---------- routing
const route = () => { const [, page = "", arg = ""] = location.hash.split("/"); let value = ""; try { value = decodeURIComponent(arg); } catch {} return { page, arg: value }; };
function render() {
  index();
  const { page, arg } = route();
  const watching = page === "watch" && videoId(arg) === arg;
  const library = store.library;
  $("#nav").innerHTML = PAGES.map(([path, label, name]) => {
    const n = path === "later" ? flagged(library, "savedAt").length : 0;
    return `<a href="#/${path}" class="btn ${page === path ? "on" : ""}" title="${label}" ${page === path ? 'aria-current="page"' : ""}>${icon(name)}<span>${label}</span>${n ? `<b class="count">${n}</b>` : ""}</a>`;
  }).join("");
  const videos = [...known.values()].filter((v) => !library.hidden?.[v.id]), unwatched = videos.filter((v) => !v.watchedAt).length;
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  $("#statusbar").innerHTML = `<span>${date}</span><span>${store.error ? esc(store.error) : store.connected ? (store.pending ? "Syncing..." : "Library synced") : "Library saved in this browser only"}</span><span>${unwatched} unwatched</span>`;
  const view = $("#view");
  if (watching && $(".watch", view)?.dataset.id === arg) {
    // Same video: refresh the controls without restarting playback.
    $(".actions", view).innerHTML = actions(known.get(arg) ?? { id: arg });
    for (const el of view.querySelectorAll(".next .card")) if (library.hidden?.[el.dataset.id]) el.remove(); else el.outerHTML = card(known.get(el.dataset.id) ?? { id: el.dataset.id });
    return;
  }
  if (page === "tv" && $(".tv", view)) return refreshTv();
  clearTimeout(tv.watchdog);
  if (page === "tv") return rebuildTv();
  if (page === "settings" && $("#connect", view) && !store.connected) return; // don't wipe a half-typed token
  player = null;
  view.innerHTML = watching ? watchPage(arg) : LISTS[page] ? listPage(page) : page === "search" ? searchPage(arg) : page === "settings" ? settingsPage() : homePage();
  const title = watching ? known.get(arg)?.title : page === "search" ? arg : PAGES.find(([path]) => path && path === page)?.[1];
  document.title = title ? `${title} - McLuhanTube` : "McLuhanTube";
  if (watching) startWatching(arg);
}
async function navigate() {
  $("#view").innerHTML = "";
  render(); scrollTo(0, 0);
  const { page, arg } = route();
  $("#search").q.value = page === "search" ? arg : "";
}

// ---------- playback: YouTube's embed reports time via postMessage, so no third-party script is needed
async function startWatching(id) {
  const frame = $("#player");
  player = { id, saved: 0 };
  frame.addEventListener("load", () => frame.contentWindow.postMessage(JSON.stringify({ event: "listening", id: "player" }), "https://www.youtube.com"));
  if (!known.get(id)?.title) {
    try {
      const meta = await lookup(id);
      if (route().arg !== id) return;
      known.set(id, { ...known.get(id), ...meta });
      $(".watch h1").textContent = document.title = meta.title;
      frame.title = meta.title;
    } catch { /* the embed shows its own title */ }
  }
  if (route().arg === id) store.setFlag("watchedAt", known.get(id) ?? { id }, true);
}
addEventListener("message", (event) => {
  if (event.origin !== "https://www.youtube.com" || !player || event.source !== $("#player")?.contentWindow) return;
  let message; try { message = JSON.parse(event.data); } catch { return; }
  const current = player, { info } = message;
  if (player.tv) { tvMessage(message); if (player !== current || !player.started) return; }
  if (info?.duration) player.duration = info.duration;
  if (info?.currentTime > 5 && player.duration && Math.abs(info.currentTime - player.saved) > 4) {
    player.saved = info.currentTime;
    store.setPosition(player.id, info.currentTime, player.duration);
  }
});
async function lookup(id) {
  const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
  if (!response.ok) throw new Error("YouTube can't find that video, or it's private.");
  const info = await response.json();
  return { id, title: info.title, channel: info.author_name, channelUrl: info.author_url };
}

// ---------- removing
function openMenu(button) {
  const menu = $("#card-menu"), id = button.closest("[data-id]").dataset.id, v = known.get(id) ?? { id }, page = route().page;
  const item = (attribute, name, label) => `<button role="menuitem" ${attribute}>${icon(name)}${label}</button>`;
  menu.dataset.id = id;
  menu.innerHTML = item('data-toggle="savedAt"', v.savedAt ? "check" : "later", saveLabel(v))
    + (page === "liked" ? item('data-toggle="likedAt"', "like", "Remove from Liked") : "")
    + (v.watchedAt ? item('data-toggle="watchedAt"', "history", "Remove from History") : "")
    + item("data-remove", "trash", "Remove from McLuhanTube");
  menu.showPopover();
  menuScroll = scrollY;
  const box = button.getBoundingClientRect();
  menu.style.left = `${Math.max(8, Math.min(box.left, innerWidth - menu.offsetWidth - 8))}px`;
  menu.style.top = `${Math.max(8, box.bottom + menu.offsetHeight > innerHeight ? box.top - menu.offsetHeight : box.bottom)}px`;
  $("button", menu).focus({ focusVisible: false });
}
let menuScroll = 0;
addEventListener("scroll", () => { if (Math.abs(scrollY - menuScroll) > 24) $("#card-menu").hidePopover(); }, { passive: true });
function removeVideo(id) {
  const video = store.library.videos[id]; // keeps saved, liked and watched dates for Undo
  const wasWatching = route().page === "watch" && route().arg === id;
  if (route().page === "tv" && tv.id === id) playNext();
  store.remove(id);
  if (wasWatching) location.hash = "#/";
  toast("Video removed", () => store.restore(id, video));
}

// ---------- lengths: fill in library videos saved without one, one at a time
const probed = new Set();
let probing = false;
async function fillDurations() {
  if (probing) return;
  probing = true;
  for (;;) {
    const video = Object.values(store.library.videos).find((v) => !v.duration && !known.get(v.id)?.duration && !probed.has(v.id));
    if (!video) break;
    probed.add(video.id);
    const duration = await probeDuration(video.id);
    if (duration) store.setDuration(video.id, duration);
  }
  probing = false;
}

// ---------- events
document.addEventListener("click", (event) => {
  const target = event.target.closest("button"); if (!target) return;
  const { dataset } = target, menu = $("#card-menu");
  if ("more" in dataset) return openMenu(target);
  if (menu.contains(target)) menu.hidePopover();
  if ("remove" in dataset) return removeVideo(target.closest("[data-id]").dataset.id);
  if ("restore" in dataset) return store.restore(target.closest("[data-id]").dataset.id);
  if (dataset.toggle) {
    const id = target.closest("[data-id]").dataset.id, video = known.get(id) ?? { id }, on = !video[dataset.toggle];
    store.setFlag(dataset.toggle, video, on);
    toast(dataset.toggle === "savedAt" ? (on ? "Saved to Watch later" : "Removed from Watch later") : dataset.toggle === "watchedAt" ? "Removed from History" : on ? "Added to Liked" : "Removed from Liked");
  } else if ("next" in dataset) playNext();
  else if (dataset.channel) { tv.channel = dataset.channel; tv.off = false; if (!CHANNELS[tv.channel](known.get(tv.id) ?? {}) || !$("#player")) rebuildTv(); else { for (const el of document.querySelectorAll("[data-channel]")) { const on = el === target; el.classList.toggle("on", on); el.setAttribute("aria-pressed", on); } refreshTv(); } }
  else if ("power" in dataset) { tv.off = false; tv.failures = 0; rebuildTv(); }
  else if ("full" in dataset) $(".tv .player")?.requestFullscreen();
  else if (dataset.chip) { chip = dataset.chip; render(); scrollTo(0, 0); }
  else if ("clear" in dataset) { if (dataset.armed) store.clear("watchedAt"); else { dataset.armed = 1; target.textContent = "Click again to clear"; } }
  else if ("sync" in dataset) store.sync().then(() => toast(store.error || "Synced"));
  else if ("disconnect" in dataset) {
    if (store.pending && !dataset.armed) { dataset.armed = 1; target.textContent = "Discard unsynced changes and disconnect"; }
    else store.disconnect();
  }
});
document.addEventListener("submit", async (event) => {
  const form = event.target; event.preventDefault();
  if (form.id === "search") { const q = form.q.value.trim(); if (q) location.hash = `#/search/${encodeURIComponent(q)}`; }
  if (form.id === "connect") {
    const button = $("button", form); button.disabled = true; $(".error", form).textContent = "";
    try { await store.connect(form.token.value.trim(), form.repo.value.trim()); $("#view").innerHTML = ""; render(); toast("Library connected"); }
    catch (error) { $(".error", form).textContent = error.message; button.disabled = false; }
  }
});
// Without an HD thumbnail YouTube sends a 404 whose body is a 120px grey image, which still fires "load".
const useFallback = (img) => { if (img.dataset?.fallback) { img.src = img.dataset.fallback; delete img.dataset.fallback; } };
document.addEventListener("error", (event) => useFallback(event.target), true);
document.addEventListener("load", (event) => { if (event.target.naturalWidth === 120) useFallback(event.target); }, true);

const dialog = $("#add-dialog"), addForm = $("form", dialog);
$("#add").onclick = () => { addForm.reset(); $(".error", dialog).textContent = ""; dialog.showModal(); };
$(".text", dialog).onclick = $(".x", dialog).onclick = () => dialog.close();
addForm.addEventListener("submit", async (event) => {
  event.preventDefault(); event.stopPropagation();
  const id = videoId(addForm.url.value), error = $(".error", dialog), button = $(".primary", dialog);
  if (!id) { error.textContent = "That isn't a YouTube video link."; return; }
  button.disabled = true; error.textContent = "";
  try { store.setFlag("savedAt", known.get(id)?.title ? known.get(id) : await lookup(id), true); dialog.close(); toast("Saved to Watch later"); }
  catch (problem) { error.textContent = problem instanceof TypeError ? "Can't reach YouTube. Check your connection." : problem.message; }
  button.disabled = false;
});

$("#search button").innerHTML = icon("search");
$("#add").innerHTML = `${icon("add")}<span>Add</span>`; $(".x", dialog).innerHTML = icon("close"); $("#theme").innerHTML = icon("theme");
const setTheme = (theme) => { document.documentElement.dataset.theme = theme; };
setTheme(localStorage.getItem("lt.theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
$("#theme").onclick = () => { const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; localStorage.setItem("lt.theme", next); setTheme(next); };
addEventListener("keydown", (event) => { if (event.key === "/" && !event.target.closest("input, dialog")) { event.preventDefault(); $("#search").q.focus(); } });
addEventListener("hashchange", navigate);
addEventListener("focus", () => store.sync());
addEventListener("storage", (event) => { if (event.key?.startsWith("lt.") && event.key !== "lt.positions") render(); });
store.onChange(() => { render(); fillDurations(); });

try { const response = await fetch("data/hn.json", { cache: "no-cache" }); if (!response.ok) throw 0; feed = (await response.json()).videos; } catch { feedFailed = true; }
navigate(); store.sync(); fillDurations();
