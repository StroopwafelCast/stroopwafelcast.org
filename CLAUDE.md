# stroopwafelcast.org

The website of StroopwafelCast (the app: `StroopwafelCast/stroopwafelcast`, cloned in `~/Projects/stroopwafelcast`): Astro 7 +
Starlight (the guide, the changelog) + Tailwind 4 (the homepage), on GitHub Pages at https://stroopwafelcast.org.
README.md has the commands and where the content comes from.

- **Writing style:** write replies, docs, commit messages and pull requests in the style of Simplified Technical English (ASD-STE100). Use short sentences (20 words at most for an instruction, 25 for a description), one idea in each sentence, active voice and simple tenses. Write instructions as commands. Use one name for each thing. Do not use idioms, contractions or semicolons. Technical names (code, commands, product terms) stay as they are. Keep the reasons: say why when it matters. Do not rewrite existing text only for style. This is STE style, not checked compliance, so do not call it STE-compliant.
- Node isn't on PATH in non-interactive shells: `export PATH=$HOME/.nvm/versions/node/v26.13.0/bin:$PATH`.
- **The guide isn't written here.** `src/content/docs/docs/`, `public/compose.yaml` and `src/generated/` are made by
  `scripts/sync-app.mjs` from the app's `docs/guide/`, `compose.yaml` and README (gitignored): change those in the app's
  repo. The sidebar is `docs/guide/README.md` there; the homepage's features are README's "What it does".
- **The install wizard** (`src/pages/install.astro`, `src/lib/compose.ts`) has the same steps as the guide's Install,
  Windows, TrueNAS SCALE and Video conversion pages. Keep them equal. Its compose blocks come from the app's
  `compose.yaml` (`readCompose` in the sync), which stops the build when one is missing.
- Here: the homepage (`src/pages/index.astro`, its components and `src/styles/global.css`), the changelog page, the
  Starlight theme (`src/styles/starlight.css`), the sync and the deploy. Both stylesheets share `src/styles/theme.css`,
  the logo's colours.
- Screenshots (`src/assets/screenshots/`) come from the app's `scripts/screenshots.sh` (a demo library: nothing of the
  user's own may appear on the site). `phone-app.jpg` is the phone app in an emulator, on the demo server. The logo files come from the app's `scripts/render-logo.mjs`.
- Check before committing: `npm run build` (it fails on a broken guide link) and `npm run check`. Look at pages
  headless (Playwright from the app's `web/node_modules`), never in a window on the user's display; phones too.
- Push only when the user asks. After a push, follow the deploy with `gh run watch`.
