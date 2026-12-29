# McLuhanTube

A YouTube-style home for videos worth watching later, without the recommendations. Inspired by [HackerTube](https://hackertube.org/about).

**Site:** https://nikitapoloznikov.github.io/latertube/

- **Site**: Watch later, Liked, History, search, and a daily feed of YouTube videos from Hacker News.
- **TV**: non-stop playback from your videos, with channels.
- **Chrome extension**: a Later button beside Like and Share, and one on every thumbnail.
- **Private library**: saves live in a private GitHub repo, not in this one.

## Set up
1. [Create a fine-grained token](https://github.com/settings/personal-access-tokens/new) with access to only `latertube-library` and Contents set to "Read and write".
2. On the site, open Settings and paste the token.
3. In Chrome, open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and pick the `extension` folder. Click the McLuhanTube icon and paste the token.

The token stays in your browser. Any other page on the same `github.io` address could read the site's copy, so only publish pages you trust there.

## Hacker News rule
Once a day a GitHub Action adds YouTube posts with 5 or more points from the last 7 days. Change this in `rules/hacker-news.json`.

To remove a video, open its ⋮ menu and choose "Remove from McLuhanTube". Restore it from Settings.

## Develop
`npm run serve`, `npm test`. No dependencies.

Not affiliated with YouTube, Google or Hacker News.
