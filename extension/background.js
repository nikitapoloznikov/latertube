// Owns the GitHub token and all library writes. Pages only ever see saved ids.
import { emptyLibrary, videoId } from "./lib/library.js";
import { GitHubLibrary } from "./lib/github.js";

chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });

const settings = () => chrome.storage.local.get({ token: "", repo: "", library: emptyLibrary(), loadedAt: 0 });
let queue = Promise.resolve();
const inOrder = (task) => (queue = queue.catch(() => {}).then(task));

async function remember(library) {
  await chrome.storage.local.set({ library, loadedAt: Date.now() });
  const ids = savedIds(library);
  for (const tab of await chrome.tabs.query({ url: "https://www.youtube.com/*" })) chrome.tabs.sendMessage(tab.id, { type: "saved", ids }).catch(() => {});
  return ids;
}
const savedIds = (library) => Object.values(library.videos).filter((v) => v.savedAt).map((v) => v.id);

async function lookup(id) {
  const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, { credentials: "omit" });
  if (!response.ok) return {};
  const info = await response.json();
  return { title: info.title, channel: info.author_name, channelUrl: info.author_url };
}

const handlers = {
  async status() {
    const { token, repo, library, loadedAt } = await settings();
    if (token && Date.now() - loadedAt > 60000) {
      inOrder(async () => remember((await new GitHubLibrary({ token, repo }).load()).library)).catch(() => {});
    }
    return { connected: Boolean(token), repo, ids: savedIds(library) };
  },
  toggle: ({ id, on, meta = {} }) => inOrder(async () => {
    if (videoId(id) !== id) throw new Error("That isn't a YouTube video.");
    const { token, repo } = await settings();
    if (!token) throw new Error("Click the McLuhanTube icon in Chrome's toolbar to connect your library.");
    const found = on ? await lookup(id).catch(() => ({})) : {};
    const op = { type: "flag", flag: "savedAt", id, at: on ? new Date().toISOString() : null, meta: { ...meta, ...found } };
    return { ids: await remember(await new GitHubLibrary({ token, repo }).commit([op], on ? "Save video" : "Remove video")) };
  }),
  async connect({ token, repo }) {
    const { library } = await new GitHubLibrary({ token, repo }).load();
    await chrome.storage.local.set({ token, repo });
    return { ids: await remember(library) };
  },
  async disconnect() { await chrome.storage.local.clear(); await remember(emptyLibrary()); return {}; },
};

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  const fromPage = Boolean(sender.tab) && !sender.url?.startsWith(chrome.runtime.getURL(""));
  if (!Object.hasOwn(handlers, message.type) || (fromPage && !["status", "toggle"].includes(message.type))) return;
  handlers[message.type](message).then((result) => respond({ ok: true, ...result }), (error) => respond({ ok: false, error: error.message }));
  return true;
});
