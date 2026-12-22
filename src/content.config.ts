import { defineCollection } from "astro:content"
import { z } from "astro/zod"
import { docsLoader } from "@astrojs/starlight/loaders"
import { docsSchema } from "@astrojs/starlight/schema"

const repo = "StroopwafelCast/stroopwafelcast"

/** The app's GitHub releases, newest first, their notes rendered as Markdown: the changelog, the version badge and the Windows download. */
const releases = defineCollection({
  loader: {
    name: "github-releases",
    async load({ store, logger, parseData, renderMarkdown }) {
      const headers: Record<string, string> = { Accept: "application/vnd.github+json" }
      if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
      let list: GitHubRelease[]
      try {
        const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100`, { headers })
        if (!res.ok) throw new Error(`GitHub answered ${res.status}`)
        list = await res.json()
      } catch (e) {
        // A deploy never goes out without its changelog; locally the last fetched copy stays.
        if (process.env.CI) throw e
        logger.warn(`Couldn't fetch the releases: ${e}`)
        return
      }
      store.clear()
      for (const r of list) {
        if (r.draft) continue
        const id = r.tag_name.replace(/^v/, "")
        const data = await parseData({
          id,
          data: {
            name: r.name || id,
            tag: r.tag_name,
            date: r.published_at,
            url: r.html_url,
            prerelease: r.prerelease,
            installer: r.assets.find((a) => a.name.endsWith("-setup.exe"))?.browser_download_url,
            spk: r.assets.find((a) => a.name.endsWith(".spk"))?.browser_download_url,
          },
        })
        store.set({ id, data, body: r.body ?? "", rendered: await renderMarkdown(r.body ?? "") })
      }
    },
  },
  schema: z.object({
    name: z.string(),
    tag: z.string(),
    date: z.coerce.date(),
    url: z.url(),
    prerelease: z.boolean(),
    // The Windows installer, for the install wizard.
    installer: z.url().optional(),
    // The Synology package, the same.
    spk: z.url().optional(),
  }),
})

interface GitHubRelease {
  tag_name: string
  name: string | null
  body: string | null
  published_at: string
  html_url: string
  draft: boolean
  prerelease: boolean
  assets: { name: string; browser_download_url: string }[]
}

export const collections = {
  docs: defineCollection({ loader: docsLoader(), schema: docsSchema() }),
  releases,
}
