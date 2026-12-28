// Library state in this browser: a cached remote copy plus ops not yet sent to GitHub.
import { applyOps, emptyLibrary } from "./lib/library.js";
import { DEFAULT_REPO, GitHubLibrary } from "./lib/github.js";

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const listeners = new Set();
const changed = () => listeners.forEach((listener) => listener());

let timer, flushing = null;
export const store = {
  error: "",
  onChange: (listener) => listeners.add(listener),
  get connected() { return Boolean(read("lt.token", "")); },
  get repo() { return read("lt.repo", DEFAULT_REPO); },
  get pending() { return read("lt.ops", []).length; },
  get library() { return applyOps(read("lt.library", emptyLibrary()), read("lt.ops", [])); },
  client: () => new GitHubLibrary({ token: read("lt.token", ""), repo: store.repo }),

  setFlag(flag, video, on) {
    const { id, title, channel, channelUrl, duration } = video;
    store.push({ type: "flag", flag, id, at: on ? new Date().toISOString() : null, meta: { title, channel, channelUrl, duration } });
  },
  remove: (id) => store.push({ type: "remove", id, at: new Date().toISOString() }),
  restore: (id, video) => store.push({ type: "restore", id, video }),
  setDuration: (id, duration) => store.push({ type: "duration", id, duration }),
  clear: (flag) => store.push({ type: "clear", flag }),
  push(op) {
    write("lt.ops", [...read("lt.ops", []), { ...op, key: crypto.randomUUID() }]);
    changed();
    clearTimeout(timer);
    timer = setTimeout(store.sync, 1200);
  },

  /** Sends pending ops, or just refreshes when there are none. */
  sync() {
    if (!store.connected) return Promise.resolve();
    return flushing ??= (async () => {
      const ops = read("lt.ops", []);
      try {
        const library = ops.length ? await store.client().commit(ops) : (await store.client().load()).library;
        if (!store.connected) return;
        const sent = new Set(ops.map((op) => op.key));
        write("lt.library", library);
        write("lt.ops", read("lt.ops", []).filter((op) => !sent.has(op.key)));
        store.error = "";
      } catch (error) { store.error = error.message; }
    })().finally(() => {
      flushing = null;
      changed();
      if (store.pending && !store.error) timer = setTimeout(store.sync, 1200);
    });
  },

  async connect(token, repo) {
    await new GitHubLibrary({ token, repo }).load(); // throws with a readable reason
    write("lt.token", token); write("lt.repo", repo);
    await store.sync();
  },
  disconnect() {
    for (const key of ["lt.token", "lt.library", "lt.ops"]) localStorage.removeItem(key);
    store.error = ""; changed();
  },

  position: (id) => read("lt.positions", {})[id],
  setPosition(id, time, duration) {
    const entries = Object.entries({ ...read("lt.positions", {}), [id]: { time, duration, at: Date.now() } });
    write("lt.positions", Object.fromEntries(entries.sort((a, b) => b[1].at - a[1].at).slice(0, 500)));
  },
};
