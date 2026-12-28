# Design (approved 2026-12-29)

- **Site**: static, vanilla JS, on GitHub Pages. Hash routes. Plays videos in YouTube's embed.
- **Library**: `library.json` in a private repo. Every change is a replayable op (`site/lib/library.js`). Clients fetch the newest file, apply ops, and write with its `sha`; on a conflict they retry, so two devices don't overwrite each other.
- **Offline or unconnected**: the site queues ops in localStorage and sends them once connected. Playback position is local only.
- **Extension**: the service worker owns the token and writes. The content script only gets saved ids.
- **Hacker News**: a daily Action writes `site/data/hn.json`, which is public.
