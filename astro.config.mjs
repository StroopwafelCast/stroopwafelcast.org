import { defineConfig } from "astro/config"
import starlight from "@astrojs/starlight"
import tailwindcss from "@tailwindcss/vite"
import icon from "astro-icon"
import { syncApp, watchApp } from "./scripts/sync-app.mjs"

// The guide, compose.yaml and the homepage's feature list come from the app's repo (scripts/sync-app.mjs).
const sidebar = syncApp()
const site = "https://stroopwafelcast.org"

export default defineConfig({
  site,
  // Keeps the space between text and inline links that wrap onto their own line.
  compressHTML: false,
  redirects: { "/install": "/docs/install/", "/docs": "/docs/install/" },
  integrations: [
    starlight({
      title: "StroopwafelCast",
      description: "A self-hosted media server for films, series, music, live TV and radio.",
      logo: { src: "./src/assets/lockup.png", replacesTitle: true },
      favicon: "/favicon.svg",
      head: [
        { tag: "link", attrs: { rel: "apple-touch-icon", href: "/apple-touch-icon.png" } },
        { tag: "meta", attrs: { property: "og:image", content: `${site}/og.png` } },
        { tag: "meta", attrs: { name: "twitter:card", content: "summary_large_image" } },
      ],
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/StroopwafelCast/stroopwafelcast" }],
      sidebar,
      customCss: ["./src/styles/starlight.css"],
      lastUpdated: false,
      pagination: true,
    }),
    icon(),
    watchApp(),
  ],
  vite: { plugins: [tailwindcss()] },
})
