# stroopwafelcast.org

The website of StroopwafelCast (the app: `StroopwafelCast/stroopwafelcast`, cloned in `~/Projects/marquee`): Astro 7 +
Starlight (the guide, the changelog) + Tailwind 4 (the homepage), on GitHub Pages at https://stroopwafelcast.org.
README.md has the commands and where the content comes from.

- Node isn't on PATH in non-interactive shells: `export PATH=$HOME/.nvm/versions/node/v26.13.0/bin:$PATH`.
- **The guide isn't written here.** `src/content/docs/docs/`, `public/compose.yaml` and `src/generated/` are made by
  `scripts/sync-app.mjs` from the app's `docs/guide/`, `compose.yaml` and README (gitignored): change those in the app's
  repo. The sidebar is `docs/guide/README.md` there; the homepage's features are README's "What it does".
- Here: the homepage (`src/pages/index.astro`, its components and `src/styles/global.css`), the changelog page, the
  Starlight theme (`src/styles/starlight.css`), the sync and the deploy. Both stylesheets share `src/styles/theme.css`,
  the logo's colours.
- Screenshots (`src/assets/screenshots/`) come from the app's `scripts/screenshots.sh` (a demo library: nothing of the
  user's own may appear on the site). The logo files come from the app's `scripts/render-logo.mjs`.
- Check before committing: `npm run build` (it fails on a broken guide link) and `npm run check`. Look at pages
  headless (Playwright from the app's `web/node_modules`), never in a window on the user's display; phones too.
- Push only when the user asks. After a push, follow the deploy with `gh run watch`.
