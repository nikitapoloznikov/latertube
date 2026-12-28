# McLuhanTube

A personal YouTube-style library: static site (`site/`), Chrome extension (`extension/`), daily Hacker News feed.

## Rule: Hacker News videos
- Every day, add YouTube videos posted to Hacker News that reached `minPoints`. Settings: `rules/hacker-news.json`.
- Run by `.github/workflows/site.yml` through `scripts/update-hn.mjs`. To run it now: `npm run update-hn`.
- Source is HN's public Algolia API. Do not scrape hackertube.org: its robots.txt disallows `/api/` and `/download/`.
- The feed starts on 2026-08-21, the date of the newest HN comment in HackerTube's dataset (exported 2026-10-31), so it continues where HackerTube stops. To refill a gap: `npm run update-hn -- --since YYYY-MM-DD`.
- Never drop old feed entries, except videos that YouTube has deleted or made private. Videos the user removed are listed under `hidden` in the private library, and the site filters them out.
- Lengths come from YouTube's embedded player (`site/duration.js`), run in headless Chrome by `npm run add-durations`. No API key.

## Working here
- No build step and no dependencies. `npm test`, `npm run serve`.
- `site/lib/` is the source for shared code. After editing it, run `npm run sync` to copy it to `extension/lib/` (a test checks this).
- Saved videos live in the private `latertube-library` repo. Never commit library data, tokens or watch history here: this repo is public.
- The site's origin holds a GitHub token in localStorage. Keep the CSP strict, load no third-party scripts, and escape all titles.
- Home and Up next are shuffled on every page load and stay put until the next one. Hacker News, search and library lists stay in date order.
- Videos with `watchedAt` (set when the watch page opens) are grey and pale in grids. Removing one from History restores it.
- Look: cozy early 90s strategy game (wood, parchment, bevels, pixel type) on YouTube's layout. All art is original: textures and logo come from `scripts/make-art.py`, icons from `site/icons.js`, the sidebar scene from `site/den.js`. Never copy art from real games.
- Fonts: Jersey 15 for text, numbers and the logo, Pixelify Sans only for page headings (its 5 looks like an S and its c like an o).
- The extension's buttons on youtube.com stay native to YouTube. Only its popup uses the retro look.
- The project was first called LaterTube. The repos, folder, URL and `lt.` storage keys still use that name.
