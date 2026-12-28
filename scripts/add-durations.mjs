// Fills in missing video lengths in site/data/hn.json by asking YouTube's embedded player in headless Chrome.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const FEED = new URL("../site/data/hn.json", import.meta.url);
const CHROME = [process.env.CHROME, "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((path) => path && existsSync(path));
if (!CHROME) throw new Error("Chrome not found. Set CHROME to its path.");

const feed = JSON.parse(await readFile(FEED, "utf8"));
const missing = feed.videos.filter((v) => !v.duration).slice(0, 600).map((v) => v.id);
if (!missing.length) { console.log("No lengths missing"); process.exit(); }

const page = `<!doctype html><body><script type="module">
import { probeDuration } from "/duration.js";
const queue = ${JSON.stringify(missing)}, found = {};
await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) { const id = queue.shift(); found[id] = await probeDuration(id); } }));
await fetch("/done", { method: "POST", body: JSON.stringify(found) });
</script>`;
const script = await readFile(new URL("../site/duration.js", import.meta.url));
let done;
const result = new Promise((resolve) => { done = resolve; });
const server = createServer(async (request, response) => {
  if (request.url === "/done") { let body = ""; for await (const part of request) body += part; response.end(); done(JSON.parse(body)); }
  else if (request.url === "/duration.js") response.setHeader("Content-Type", "text/javascript").end(script);
  else response.setHeader("Content-Type", "text/html").end(page);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const profile = await mkdtemp(join(tmpdir(), "latertube-"));
const chrome = spawn(CHROME, ["--headless=new", "--mute-audio", "--no-first-run", `--user-data-dir=${profile}`, `http://localhost:${server.address().port}/`], { stdio: "ignore" });
const exited = new Promise((resolve) => { chrome.once("exit", resolve); chrome.once("error", resolve); });
let limit;
const found = await Promise.race([result, exited.then(() => null), new Promise((resolve) => { limit = setTimeout(resolve, 180000, null); })]);
clearTimeout(limit); chrome.kill(); await exited;
server.closeAllConnections(); server.close();
await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
if (!found) throw new Error("Chrome stopped or timed out before reporting lengths");
for (const v of feed.videos) if (found[v.id]) v.duration = found[v.id];
await writeFile(FEED, JSON.stringify(feed, null, 1) + "\n");
console.log(`Added ${Object.values(found).filter(Boolean).length} of ${missing.length} missing lengths`);
