# stroopwafelcast.org

The website of [StroopwafelCast](https://github.com/StroopwafelCast/stroopwafelcast): the homepage, the guide and the
changelog. Built with [Astro](https://astro.build/), [Starlight](https://starlight.astro.build/) and Tailwind, and
deployed to GitHub Pages.

```sh
npm install
npm run dev       # http://localhost:4321
npm run build     # output in dist/
```

## Where the content comes from

The guide is written in the app's repo, in [`docs/guide/`](https://github.com/StroopwafelCast/stroopwafelcast/tree/main/docs/guide),
so it changes together with the app. `scripts/sync-app.mjs` copies it in before every `dev` and `build`, together with
`compose.yaml` (served at `/compose.yaml`, and the source of the install wizard's files) and the feature list from the
app's README:

- **Locally** it reads `../stroopwafelcast` (set `APP_DIR` for another checkout), so edits to the guide show up while
  `npm run dev` runs.
- **The deploy** checks the app out at its latest release, so the site shows the guide of the version people get. Set
  the repository variable `APP_REF` (Settings → Secrets and variables → Actions → Variables) to a branch or tag to
  build from that instead.

The install wizard (`src/pages/install.astro`) is written here. It has the same steps as the guide's pages Install,
Windows, TrueNAS SCALE and Video conversion: when those change, change the wizard too.

The changelog is the app's GitHub releases, fetched at build time. The screenshots in `src/assets/screenshots/` are
made with `scripts/screenshots.sh` in the app's repo, from a demo library. `phone-app.jpg` is the phone app in an emulator, on the demo server. The logo, favicon and link preview picture
are drawn by the app's `scripts/render-logo.mjs`.

## Deploying

Every push to `main` deploys, and so does a daily run (a new release reaches the site within a day). After a release,
Actions → Deploy → **Run workflow** puts it on the site at once. GitHub turns scheduled runs off in a repository
without commits for 60 days; Actions shows a button to turn them back on.

Changes go to `main` by pull request: a ruleset refuses direct and force pushes and deleting `main`. A pull request
only builds the site, and merges once that build passes, as a merge commit (squash and rebase are off).
