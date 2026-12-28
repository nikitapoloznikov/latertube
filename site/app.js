import { flagged, videoId } from "./lib/library.js";
import { store } from "./store.js";
import { probeDuration } from "./duration.js";

const $ = (selector, root = document) => root.querySelector(selector);
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const safeUrl = (value) => /^https:\/\/www\.youtube\.com\//.test(value ?? "") ? value : "https://www.youtube.com/";
const PATHS = {
  menu: "M3 6h18v1.5H3zm0 5.25h18v1.5H3zm0 5.25h18V18H3z",
  search: "M10.5 3a7.5 7.5 0 1 0 4.7 13.3l5.2 5.2 1.1-1.1-5.2-5.2A7.5 7.5 0 0 0 10.5 3m0 1.5a6 6 0 1 1 0 12 6 6 0 0 1 0-12",
  add: "M11.25 4h1.5v7.25H20v1.5h-7.25V20h-1.5v-7.25H4v-1.5h7.25z",
  theme: "M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9m-1.6 1.7A8.5 8.5 0 0 0 19.2 13.500 7.500 7.500 0 1 1 10.400 4.700",
  home: "m12 3 9 7.500V21h-7v-6h-4v6H3V10.500zm0 2-7.500 6.200v8.300h4v-6h7v6h4v-8.300z",
  later: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m0 1.500a8.500 8.500 0 1 1 0 17 8.500 8.500 0 0 1 0-17M11.250 7v5.400l4.400 2.600.75-1.300-3.650-2.150V7z",
  hn: "M3 3h18v18H3zm1.500 1.500v15h15v-15zM8 7h1.700l2.300 4.300L14.300 7H16l-3.250 5.900V17h-1.500v-4.100z",
  like: "M12 20.600 4.300 13a5.200 5.200 0 0 1 7.700-7 5.200 5.200 0 0 1 7.700 7zm0-2.100 6.600-6.600a3.700 3.700 0 0 0-5.700-4.700L12 8.200l-.9-1a3.700 3.700 0 0 0-5.700 4.700z",
  history: "M12.500 3a9 9 0 0 0-8.700 6.700L2 8.200 1 9.400l3.500 3 3-3.500-1.100-1-1.200 1.400A7.500 7.500 0 1 1 5.600 15l-1.400.6A9 9 0 1 0 12.500 3m-.75 4v5.400l4.400 2.600.75-1.300-3.650-2.150V7z",
  settings: "M10 2h4l.6 2.700 1.700 1 2.600-.8 2 3.400-2 1.900v2l2 1.900-2 3.400-2.600-.8-1.700 1L14 22h-4l-.6-2.700-1.700-1-2.600.8-2-3.400 2-1.900v-2l-2-1.900 2-3.400 2.600.8 1.700-1zm2 6a4 4 0 1 0 0 8 4 4 0 0 0 0-8m0 1.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5",
  check: "m9.500 18.300-6-6 1.100-1.100 4.900 4.900L19.900 5.700 21 6.800z",
  more: "M12 4.500a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3m0 6a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3m0 6a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3",
  trash: "M9 3h6l1 2h4v1.500H4V5h4zM5.500 8H7v11.500h10V8h1.500v13h-13zM9.500 9.500H11V18H9.500zm3.500 0h1.500V18H13z",
  open: "M13 3h8v8h-1.500V5.600l-9 9-1.100-1.100 9-9H13zM4 5h6v1.500H5.500v12h12V14H19v6H4z",
};
const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${PATHS[name]}"/></svg>`;

const PAGES = [["", "Home", "home"], ["later", "Watch later", "later"], ["hn", "Hacker News", "hn"], ["liked", "Liked", "like"], ["history", "History", "history"], ["settings", "Settings", "settings"]];
const LISTS = {
  later: { flag: "savedAt", title: "Watch later", empty: ["Nothing saved yet", "Use the Chrome extension on YouTube, or press Add and paste a link."] },
  liked: { flag: "likedAt", title: "Liked", empty: ["No liked videos", "Videos you like here will show up on this page."] },
  history: { flag: "watchedAt", title: "History", empty: ["No history yet", "Videos you watch here will show up on this page."] },
};
const COLORS = ["#0b57d0", "#8e24aa", "#00796b", "#c2410c", "#ad1457", "#5d4037", "#2e7d32", "#455a64"];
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
const avatar = (v) => {
  const name = v.channel || v.title || "?";
  const color = COLORS[[...name].reduce((n, c) => n + c.codePointAt(0), 0) % COLORS.length];
  return `<div class="avatar" style="background:${color}" aria-hidden="true">${esc([...name][0].toUpperCase())}</div>`;
};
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
    <div class="info">${avatar(v)}<div>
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
function homePage() {
  const all = suggested();
  const counts = new Map();
  for (const v of all) if (v.channel) counts.set(v.channel, (counts.get(v.channel) ?? 0) + 1);
  const channels = [...counts].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const filters = new Map([["All", () => true], ["Saved", (v) => v.savedAt], ["Hacker News", (v) => v.hnId], ["Unwatched", (v) => !v.watchedAt], ...channels.map(([name]) => [name, (v) => v.channel === name])]);
  if (!filters.has(chip)) chip = "All";
  const shown = all.filter(filters.get(chip));
  return `<div class="chips">${[...filters.keys()].map((name) => `<button class="chip ${name === chip ? "on" : ""}" data-chip="${esc(name)}" aria-pressed="${name === chip}">${esc(name)}</button>`).join("")}</div>
    ${shown.length ? cards(shown, "grid") : chip === "Saved" ? empty(...LISTS.later.empty) : feedNotice()}`;
}
function hnPage() {
  const { hidden } = store.library, videos = feed.filter((v) => !hidden?.[v.id]).map(plain);
  return `<div class="head"><div><h1>Hacker News</h1><p class="sub">YouTube videos upvoted on Hacker News, newest first.</p></div></div>${videos.length ? cards(videos, "grid") : feedNotice()}`;
}
function listPage(name) {
  const { flag, title, empty: text } = LISTS[name];
  const videos = flagged(store.library, flag).map(plain);
  return `<div class="head"><div><h1>${title}</h1><p class="sub">${videos.length} video${videos.length === 1 ? "" : "s"}</p></div>
    ${name === "history" && videos.length ? `<button class="pill" data-clear>Clear history</button>` : ""}</div>${videos.length ? cards(videos, "list", flag) : empty(...text)}`;
}
function searchPage(query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const videos = everything().filter((v) => { const text = `${v.title} ${v.channel ?? ""}`.toLowerCase(); return words.every((w) => text.includes(w)); });
  return videos.length ? cards(videos, "list") : empty("No results found", "Search covers your library and the Hacker News feed.");
}
const actions = (v) => `
  <button class="pill ${v.likedAt ? "on" : ""}" data-toggle="likedAt" aria-pressed="${!!v.likedAt}">${icon("like")}${v.likedAt ? "Liked" : "Like"}</button>
  <button class="pill ${v.savedAt ? "on" : ""}" data-toggle="savedAt" aria-pressed="${!!v.savedAt}">${icon(v.savedAt ? "check" : "later")}${v.savedAt ? "Saved" : "Save"}</button>
  <a class="pill" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener">${icon("open")}YouTube</a>
  <button class="pill" data-remove>${icon("trash")}Remove</button>`;
const upNext = (id) => {
  const rest = suggested().filter((v) => v.id !== id);
  return [...rest.filter((v) => v.savedAt && !v.watchedAt), ...rest.filter((v) => !v.savedAt && !v.watchedAt), ...rest.filter((v) => v.watchedAt)].slice(0, 20);
};
function watchPage(id) {
  const v = known.get(id) ?? { id };
  const position = store.position(id);
  const start = position && position.time < position.duration - 15 ? Math.floor(position.time) : 0;
  const params = new URLSearchParams({ autoplay: 1, enablejsapi: 1, origin: location.origin, rel: 0, start });
  return `<div class="watch" data-id="${id}"><section>
    <div class="player"><iframe id="player" src="https://www.youtube.com/embed/${id}?${params}" title="${esc(v.title || "Video player")}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
    <h1>${esc(v.title || "YouTube video")}</h1>
    <div class="owner">${v.channel ? `<a class="who" href="${esc(safeUrl(v.channelUrl))}" target="_blank" rel="noopener">${avatar(v)}${esc(v.channel)}</a>` : "<span></span>"}<div class="actions">${actions(v)}</div></div>
    ${v.hnId ? `<div class="box">Posted to Hacker News ${ago(v.postedAt)}. <a href="https://news.ycombinator.com/item?id=${esc(v.hnId)}" target="_blank" rel="noopener">${v.points} points, ${v.comments} comments</a></div>` : ""}
    </section><aside class="next"><h2>Up next</h2>${upNext(id).map((x) => card(x)).join("")}</aside></div>`;
}
function removedList() {
  const ids = Object.entries(store.library.hidden ?? {}).sort((a, b) => b[1].localeCompare(a[1]));
  return ids.length ? ids.map(([id]) => `<div class="row removed" data-id="${id}"><a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener">${esc(known.get(id)?.title || id)}</a><button class="text" data-restore>Restore</button></div>`).join("")
    : "<p>Videos you remove are listed here, so you can bring them back.</p>";
}
function settingsPage() {
  const status = store.connected
    ? `<p>Connected to <b>${esc(store.repo)}</b>. ${store.pending ? `${store.pending} change${store.pending > 1 ? "s" : ""} waiting to sync.` : "Everything is synced."}</p>
       <p class="error">${esc(store.error)}</p><div class="row"><button class="pill" data-sync>Sync now</button><button class="text" data-disconnect>Disconnect</button></div>`
    : `<p>Your library is saved only in this browser until you connect it to your private GitHub repo.</p>
       <ol><li><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Create a fine-grained token</a>.</li>
       <li>Under Repository access, choose "Only select repositories" and pick your library repo.</li>
       <li>Under Permissions, set Contents to "Read and write". Leave the rest alone.</li></ol>
       <form id="connect"><label>Library repo<input name="repo" value="${esc(store.repo)}" autocomplete="off"></label>
       <label>Token<input name="token" type="password" placeholder="github_pat_..." autocomplete="off"></label>
       <p class="error" role="alert"></p><button class="primary">Connect</button></form>`;
  return `<div class="settings"><h1>Settings</h1><h2>Library sync</h2>${status}
    <h2>Removed videos</h2>${removedList()}
    <h2>Hacker News</h2><p>New videos arrive daily through Hacker News' public search. Change the points cutoff in <a href="https://github.com/nikitapoloznikov/latertube/blob/main/rules/hacker-news.json" target="_blank" rel="noopener">rules/hacker-news.json</a>.</p></div>`;
}

// ---------- routing
const route = () => { const [, page = "", arg = ""] = location.hash.split("/"); let value = ""; try { value = decodeURIComponent(arg); } catch {} return { page, arg: value }; };
function render() {
  index();
  const { page, arg } = route();
  const watching = page === "watch" && videoId(arg) === arg;
  document.body.classList.toggle("watching", watching);
  const library = store.library;
  $("#side").innerHTML = PAGES.map(([path, label, name]) => {
    const n = path === "later" ? flagged(library, "savedAt").length : 0;
    return `${path === "settings" ? "<hr>" : ""}<a href="#/${path}" class="${page === path ? "on" : ""}" ${page === path ? 'aria-current="page"' : ""}>${icon(name)}${label}${n ? `<span class="count">${n}</span>` : ""}</a>`;
  }).join("");
  const view = $("#view");
  if (watching && $(".watch", view)?.dataset.id === arg) {
    // Same video: refresh the controls without restarting playback.
    $(".actions", view).innerHTML = actions(known.get(arg) ?? { id: arg });
    for (const el of view.querySelectorAll(".next .card")) if (library.hidden?.[el.dataset.id]) el.remove(); else el.outerHTML = card(known.get(el.dataset.id) ?? { id: el.dataset.id });
    return;
  }
  if (page === "settings" && $("#connect", view) && !store.connected) return; // don't wipe a half-typed token
  player = null;
  view.innerHTML = watching ? watchPage(arg) : LISTS[page] ? listPage(page) : page === "hn" ? hnPage() : page === "search" ? searchPage(arg) : page === "settings" ? settingsPage() : homePage();
  const title = watching ? known.get(arg)?.title : page === "search" ? arg : PAGES.find(([path]) => path && path === page)?.[1];
  document.title = title ? `${title} - LaterTube` : "LaterTube";
  if (watching) startWatching(arg);
}
async function navigate() {
  document.body.classList.remove("menu-open");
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
  let info; try { info = JSON.parse(event.data).info; } catch { return; }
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
    + item("data-remove", "trash", "Remove from LaterTube");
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
  } else if (dataset.chip) { chip = dataset.chip; render(); scrollTo(0, 0); }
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
$(".text", dialog).onclick = () => dialog.close();
addForm.addEventListener("submit", async (event) => {
  event.preventDefault(); event.stopPropagation();
  const id = videoId(addForm.url.value), error = $(".error", dialog), button = $(".primary", dialog);
  if (!id) { error.textContent = "That isn't a YouTube video link."; return; }
  button.disabled = true; error.textContent = "";
  try { store.setFlag("savedAt", known.get(id)?.title ? known.get(id) : await lookup(id), true); dialog.close(); toast("Saved to Watch later"); }
  catch (problem) { error.textContent = problem instanceof TypeError ? "Can't reach YouTube. Check your connection." : problem.message; }
  button.disabled = false;
});

$("#menu").innerHTML = icon("menu"); $("#search button").innerHTML = icon("search");
$("#add").innerHTML = `${icon("add")}<span>Add</span>`; $("#add").setAttribute("aria-label", "Add a video"); $("#theme").innerHTML = icon("theme");
$("#menu").onclick = () => document.body.classList.toggle(innerWidth <= 800 ? "menu-open" : "collapsed");
$("#scrim").onclick = () => document.body.classList.remove("menu-open");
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
