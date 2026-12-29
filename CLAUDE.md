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
- Home and Up next are shuffled on every page load and stay put until the next one. Search and library lists stay in date order. There is no Hacker News page: the user removed it. Its videos appear on Home, which keeps a Hacker News filter.
- TV (`#/tv`) plays suggestions non-stop in one reused iframe. It skips videos that error, stops after 5 failures in a row, and logs a video to History only after 30 seconds.
- Videos with `watchedAt` (set when the watch page opens) are grey and pale in grids. Removing one from History restores it.
- Look: Transport Tycoon (1994) UI. Plain grey windows with title bars, 2px bevels, an icon toolbar on top, a status bar below, one flat green behind. Keep it restrained: the user rejected an earlier wood, parchment and fireplace version as overcooked. No textures on panels, no decorative scenes, no fake controls. Art is original (`scripts/make-art.py`, `site/icons.js`), never copied from the game.
- Fonts: Jersey 10 at exactly 20px everywhere, so its pixels stay sharp. Show emphasis with colour, not size.
- The extension's buttons on youtube.com stay native to YouTube. Only its popup uses this look.
- The project was first called LaterTube. The repos, folder, URL and `lt.` storage keys still use that name.
