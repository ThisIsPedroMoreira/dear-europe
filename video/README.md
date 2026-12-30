# How it works

The 34-second film is made with [HyperFrames](https://hyperframes.heygen.com/). It is silent. The video loads when the visitor opens the guide. The site's language selects the WebVTT track. The same steps are available as text.

Use Node 24, a local Playwright browser, FFmpeg and FFprobe on PATH. The headless browser for HyperFrames may download on first use. All commands start at the repository root.

```sh
npm ci
npm ci --prefix video
npm run build
npm run start -- --hostname 127.0.0.1 --port 3036
```

With the local site running, use a second terminal.

```sh
node video/capture.mjs
npm run captions
npm run check --prefix video
npm run render --prefix video
ffmpeg -y -v error -ss 2.45 -i public/how-it-works.mp4 -frames:v 1 -vf scale=1280:-2 -q:v 3 public/film-poster.jpg
```

Set SITE to the production build URL and BROWSER_CHANNEL to a locally installed Playwright browser channel if needed. The capture script uses the project's fonts, icon, map and real setup panel. It fills the three data-dependent composition templates from the public audit extract. Change templates in templates/, regenerate and review before rendering. Edit the other three compositions directly. Source files are included, generated working assets and renderer caches are ignored. Rendering can vary with GPU, browser, fonts and encoder versions. [Specification](SPEC.md) and [visual checks](REVIEW.md).
