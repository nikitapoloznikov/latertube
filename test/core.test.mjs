import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { applyOps, emptyLibrary, flagged, videoId } from "../site/lib/library.js";
import { GitHubLibrary } from "../site/lib/github.js";
import { mergeFeed, pickPosts } from "../scripts/update-hn.mjs";

const A = "rytQgMhjh5I", B = "C0heNYbhG3s";
const save = (id, at = "2026-01-01T00:00:00Z", meta) => ({ type: "flag", flag: "savedAt", id, at, meta });

test("videoId reads every YouTube URL form and rejects others", () => {
  for (const url of [A, `https://www.youtube.com/watch?v=${A}&t=3s`, `https://youtu.be/${A}?si=x`, `m.youtube.com/watch?v=${A}`,
    `https://youtube.com/shorts/${A}`, `https://www.youtube.com/live/${A}`]) assert.equal(videoId(url), A, url);
  for (const url of ["", null, "https://youtube.com/@chan", `https://evil.com/watch?v=${A}`, "https://youtube.com/watch?v=short",
    `https://notyoutube.com/watch?v=${A}`]) assert.equal(videoId(url), null, String(url));
});

test("flags are independent and videos without flags are dropped", () => {
  let lib = applyOps(emptyLibrary(), [save(A, undefined, { title: "T" }), { type: "flag", flag: "likedAt", id: A, at: "x" }]);
  lib = applyOps(lib, [save(A, null)]);
  assert.deepEqual(lib.videos[A], { id: A, title: "T", likedAt: "x" });
  assert.deepEqual(applyOps(lib, [{ type: "clear", flag: "likedAt" }]).videos, {});
});

test("removed videos stay hidden until restored or saved again", () => {
  const before = applyOps(emptyLibrary(), [save(A, "x", { title: "T" })]);
  const gone = applyOps(before, [{ type: "remove", id: A, at: "y" }]);
  assert.deepEqual([gone.videos, gone.hidden], [{}, { [A]: "y" }]);
  assert.deepEqual(applyOps(gone, [{ type: "restore", id: A, video: before.videos[A] }]), before);
  assert.deepEqual(applyOps(gone, [save(A)]).hidden, {});
  assert.deepEqual(applyOps(gone, [{ type: "flag", flag: "watchedAt", id: A, at: "z" }]).hidden, { [A]: "y" });
  assert.deepEqual(applyOps({ version: 1, videos: {} }, [save(A)]).hidden, {}, "libraries from before this feature");
});

test("a late duration never resurrects a removed video", () => {
  assert.deepEqual(applyOps(emptyLibrary(), [{ type: "duration", id: A, duration: 9 }]).videos, {});
});

test("flagged sorts newest first", () => {
  const lib = applyOps(emptyLibrary(), [save(A, "2026-01-01"), save(B, "2026-01-02")]);
  assert.deepEqual(flagged(lib, "savedAt").map((v) => v.id), [B, A]);
});

function fakeGitHub() {
  const state = { file: null, sha: 0, conflicts: 0, repo: true };
  const reply = (status, body) => ({ ok: status < 300, status, json: async () => body });
  state.fetch = async (url, { method, body } = {}) => {
    if (!state.repo) return reply(404);
    if (!url.includes("/contents/")) return reply(200, {});
    if (method === "PUT") {
      if (state.conflicts-- > 0) { state.onConflict?.(); return reply(409); }
      const data = JSON.parse(body);
      if (state.file && data.sha !== String(state.sha)) return reply(409);
      state.file = data.content; state.sha++;
      return reply(200, {});
    }
    return state.file ? reply(200, { content: state.file, sha: String(state.sha) }) : reply(404);
  };
  return state;
}

test("commit creates the file and round-trips unicode", async () => {
  const gh = fakeGitHub(), client = new GitHubLibrary({ token: "t", fetch: gh.fetch, wait: 0 });
  await client.commit([save(A, undefined, { title: "Привет 🎬" })]);
  assert.equal((await client.load()).library.videos[A].title, "Привет 🎬");
});

test("commit keeps another device's write after a conflict", async () => {
  const gh = fakeGitHub(), client = new GitHubLibrary({ token: "t", fetch: gh.fetch, wait: 0 });
  await client.commit([save(B)]);
  const withBoth = Buffer.from(JSON.stringify(applyOps(emptyLibrary(), [save(B), save("AAAAAAAAAAA")]))).toString("base64");
  gh.conflicts = 1; gh.onConflict = () => { gh.file = withBoth; gh.sha++; };
  assert.equal(Object.keys((await client.commit([save(A)])).videos).length, 3);
});

test("an invisible repo is an error, not an empty library", async () => {
  const gh = fakeGitHub(); gh.repo = false;
  await assert.rejects(new GitHubLibrary({ token: "t", fetch: gh.fetch }).load(), /can't see/);
});

test("HN rule: threshold, shorts, dedupe", () => {
  const hit = (url, points, objectID) => ({ url, points, objectID, title: "X [video]", num_comments: 1, created_at: "2026-01-01" });
  const rule = { minPoints: 5, includeShorts: false };
  const posts = pickPosts([hit(`https://youtu.be/${A}`, 5, "1"), hit(`https://www.youtube.com/watch?v=${A}`, 9, "2"),
    hit(`https://youtu.be/${B}`, 4, "3"), hit("https://youtube.com/shorts/AAAAAAAAAAA", 50, "4")], rule);
  assert.deepEqual(posts.map((p) => [p.id, p.hnId, p.title]), [[A, "2", "X"]]);
});

test("mergeFeed keeps history and refreshes scores", () => {
  const old = [{ id: A, hnId: "1", points: 5, title: "Real", postedAt: "2026-01-01" }];
  const feed = mergeFeed(old, [{ id: A, hnId: "1", points: 50, title: "HN", postedAt: "2026-01-01" }, { id: B, hnId: "2", points: 6, title: "B", postedAt: "2026-01-02" }]);
  assert.deepEqual(feed.map((v) => [v.id, v.points, v.title]), [[B, 6, "B"], [A, 50, "Real"]]);
});

test("extension/lib matches site/lib (run npm run sync)", async () => {
  for (const name of await readdir(new URL("../site/lib/", import.meta.url))) {
    const read = (dir) => readFile(new URL(`../${dir}/lib/${name}`, import.meta.url), "utf8");
    assert.equal(await read("extension"), await read("site"), name);
  }
});
