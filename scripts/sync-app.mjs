// Copies what the site shows from the app's repo (StroopwafelCast/stroopwafelcast) into this one, before every dev
// and build run (astro.config.mjs calls it):
//   docs/guide/*.md     → src/content/docs/docs/*.md (Starlight pages; title from the H1, description from the first
//                         paragraph, links made to work on the site, GitHub alerts made Starlight asides)
//   docs/guide/README.md → the sidebar (its ## groups and their links)
//   compose.yaml        → public/compose.yaml, and its parts in src/generated/app.json (for the install wizard)
//   README.md           → src/generated/app.json (the "What it does" bullets, for the homepage)
// The app is read from APP_DIR (default ../stroopwafelcast, the local clone: previews guide edits before a release). CI checks
// it out at the latest release tag and passes APP_DIR=app and APP_REF=<tag>.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join, posix, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import GithubSlugger from "github-slugger"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const repo = "https://github.com/StroopwafelCast/stroopwafelcast"
const pagesOut = join(root, "src/content/docs/docs")
const generated = join(root, "src/generated")

/** What the site puts above a guide page that the install wizard (src/pages/install.astro) also covers. */
const wizardLinks = {
  "install.md": "The [install wizard](/install/) asks a few questions and makes your `compose.yaml`. This page has the manual steps.",
  "truenas.md": "StroopwafelCast is in the app catalog of TrueNAS. The [install wizard](/install/#truenas) has the steps for your system.",
}

export function appDir() {
  return resolve(root, process.env.APP_DIR ?? "../stroopwafelcast")
}

/** Syncs everything; returns the Starlight sidebar. Throws on a broken guide link, so a build never ships one. */
export function syncApp() {
  const app = appDir()
  const guide = join(app, "docs/guide")
  if (!existsSync(join(guide, "README.md")))
    throw new Error(`No guide at ${guide}: set APP_DIR to a checkout of StroopwafelCast/stroopwafelcast.`)
  const ref = process.env.APP_REF || "main"

  const toc = readToc(readFileSync(join(guide, "README.md"), "utf8"))
  const files = readdirSync(guide).filter((f) => f.endsWith(".md") && f !== "README.md")
  const pages = new Map(files.map((f) => [f, readFileSync(join(guide, f), "utf8")]))
  const listed = new Set(toc.flatMap((g) => g.items.map((i) => i.file)))
  for (const f of listed) if (!pages.has(f)) throw new Error(`docs/guide/README.md lists ${f}, which doesn't exist.`)
  for (const f of pages.keys()) if (!listed.has(f)) throw new Error(`docs/guide/${f} isn't in docs/guide/README.md.`)

  const anchors = new Map([...pages].map(([f, text]) => [f, headingSlugs(text)]))
  const errors = []
  rmSync(pagesOut, { recursive: true, force: true })
  mkdirSync(pagesOut, { recursive: true })
  for (const [file, text] of pages) {
    const { title, body } = splitTitle(text, file)
    const converted = convert(body, { file, ref, anchors, errors })
    const frontmatter = [
      "---",
      `title: ${JSON.stringify(title)}`,
      `description: ${JSON.stringify(describe(body))}`,
      `editUrl: ${JSON.stringify(`${repo}/edit/main/docs/guide/${file}`)}`,
      "---",
      "",
      ...(wizardLinks[file] ? [":::tip[Install wizard]", wizardLinks[file], ":::", ""] : []),
    ].join("\n")
    writeFileSync(join(pagesOut, file), frontmatter + converted)
  }
  if (errors.length) throw new Error("Broken links in the guide:\n  " + errors.join("\n  "))
  for (const dir of readdirSync(guide, { withFileTypes: true }).filter((d) => d.isDirectory()))
    cpSync(join(guide, dir.name), join(pagesOut, dir.name), { recursive: true })

  mkdirSync(join(root, "public"), { recursive: true })
  cpSync(join(app, "compose.yaml"), join(root, "public/compose.yaml"))

  mkdirSync(generated, { recursive: true })
  const features = readFeatures(readFileSync(join(app, "README.md"), "utf8"))
  const compose = readCompose(readFileSync(join(app, "compose.yaml"), "utf8"))
  writeFileSync(join(generated, "app.json"), JSON.stringify({ ref, features, compose }, null, 2) + "\n")

  return [
    ...toc.map((g) => ({
      label: g.label,
      items: g.items.map((i) => ({ label: i.label, slug: `docs/${i.file.replace(/\.md$/, "")}` })),
    })),
    { label: "Changelog", link: "/changelog/" },
  ]
}

/** An Astro integration that syncs the guide again when a page of it changes while `astro dev` runs. */
export function watchApp() {
  return {
    name: "stroopwafelcast-app-docs",
    hooks: {
      "astro:server:setup": ({ server, logger }) => {
        const app = appDir()
        const guide = join(app, "docs/guide")
        const watched = [guide, join(app, "README.md"), join(app, "compose.yaml")]
        server.watcher.add(watched)
        server.watcher.on("all", (_event, path) => {
          if (!watched.some((w) => path === w || path.startsWith(`${w}/`))) return
          try {
            syncApp()
            logger.info(`Synced ${relative(app, path)}` + (path === join(guide, "README.md") ? " (restart for the sidebar)" : ""))
          } catch (e) {
            logger.error(String(e.message ?? e))
          }
        })
      },
    },
  }
}

// ---- docs/guide/README.md → groups of { label, file } -------------------------------------------------------------

function readToc(text) {
  const groups = []
  for (const line of text.split("\n")) {
    const heading = /^## (.+)$/.exec(line)
    if (heading) groups.push({ label: heading[1].trim(), items: [] })
    const item = /^- \[([^\]]+)\]\(([^)#]+\.md)\)\s*$/.exec(line)
    if (item && groups.length) groups.at(-1).items.push({ label: item[1], file: item[2] })
  }
  return groups.filter((g) => g.items.length)
}

// ---- a page ----------------------------------------------------------------------------------------------------------

function splitTitle(text, file) {
  const m = /^# (.+)\n+/.exec(text)
  if (!m) throw new Error(`docs/guide/${file} doesn't start with a "# Title" line.`)
  return { title: m[1].trim(), body: text.slice(m[0].length) }
}

/** The first paragraph's first sentences (up to ~160 characters), as plain text: the page's meta description. */
function describe(body) {
  const para = body.split(/\n\s*\n/).find((p) => !/^\s*(#|-|\d+\.|>|```|\|)/.test(p)) ?? ""
  const sentences = plain(para.replace(/\s*\n\s*/g, " ")).split(/(?<=[.!?])\s+/)
  let text = sentences[0]
  for (const s of sentences.slice(1)) {
    if (s.endsWith(":") || text.length + s.length > 160) break
    text += " " + s
  }
  return text
}

function plain(md) {
  return md
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*\*|`/g, "")
    .trim()
}

/** The ids headings get (github-slugger, as on GitHub and in Astro). */
function headingSlugs(text) {
  const slugger = new GithubSlugger()
  const ids = new Set()
  let fence = false
  for (const line of text.split("\n")) {
    if (/^\s*```/.test(line)) fence = !fence
    const h = !fence && /^#{2,6} (.+)$/.exec(line)
    if (h) ids.add(slugger.slug(plain(h[1])))
  }
  return ids
}

const asides = { NOTE: "note", TIP: "tip", IMPORTANT: "note[Important]", WARNING: "caution", CAUTION: "danger" }

function convert(body, ctx) {
  const out = []
  let fence = false
  let aside = null
  for (const line of body.split("\n")) {
    if (/^\s*```/.test(line)) fence = !fence
    if (fence || /^\s*```/.test(line)) {
      out.push(line)
      continue
    }
    if (aside) {
      if (line.startsWith(">")) {
        out.push(links(line.replace(/^> ?/, ""), ctx))
        continue
      }
      out.push(":::")
      aside = null
    }
    const alert = /^> \[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*$/.exec(line)
    if (alert) {
      aside = alert[1]
      out.push(`:::${asides[aside]}`)
      continue
    }
    out.push(links(line, ctx))
  }
  if (aside) out.push(":::")
  return out.join("\n")
}

/** Rewrites one line's link targets (the text may hold inline code: [`compose.yaml`](../../compose.yaml)). */
function links(line, ctx) {
  return line.replace(/(!?)\[((?:[^\]`]|`[^`]*`)*)\]\(([^)\s]+)\)/g, (_, bang, text, target) =>
    `${bang}[${text}](${bang ? target : site(target, ctx)})`)
}

function site(target, { file, ref, anchors, errors }) {
  if (/^[a-z]+:/i.test(target) || target.startsWith("#")) {
    if (target.startsWith("#") && !anchors.get(file).has(target.slice(1)))
      errors.push(`${file}: no heading for ${target}`)
    return target
  }
  const [path, hash] = target.split("#")
  if (!path.includes("/") && path.endsWith(".md")) {
    if (!anchors.has(path)) {
      errors.push(`${file}: ${target} isn't a guide page`)
      return target
    }
    if (hash && !anchors.get(path).has(hash)) errors.push(`${file}: ${path} has no heading for #${hash}`)
    return `/docs/${path.replace(/\.md$/, "")}/${hash ? `#${hash}` : ""}`
  }
  // Elsewhere in the app's repo, relative to docs/guide/.
  const inRepo = posix.normalize(posix.join("docs/guide", path))
  if (inRepo.startsWith("..")) {
    errors.push(`${file}: ${target} leaves the repo`)
    return target
  }
  if (inRepo === "compose.yaml") return "/compose.yaml"
  return `${repo}/blob/${ref}/${inRepo}${hash ? `#${hash}` : ""}`
}

// ---- compose.yaml → the parts the install wizard puts together (src/lib/compose.ts) -------------------------------

/** Throws when a part isn't found, so the wizard never makes a file that the app's own compose.yaml doesn't match. */
function readCompose(text) {
  const lines = text.split("\n")
  const need = (value, what) => {
    if (!value?.length) throw new Error(`compose.yaml has no ${what}: the install wizard needs it (readCompose).`)
    return value
  }
  /** A commented-out block, uncommented: from the line that is `# <key>` to the end of its deeper comment lines. */
  const block = (key) => {
    const start = lines.indexOf(`    # ${key}`)
    if (start < 0) return []
    const rest = lines.slice(start + 1)
    const end = rest.findIndex((l) => !l.startsWith("    #   "))
    return [lines[start], ...rest.slice(0, end < 0 ? undefined : end)].map((l) => l.replace("    # ", "    "))
  }
  const mapping = (path) => new RegExp(`^\\s*#\\s+- (${path}:${path})$`, "m").exec(text)?.[1]

  const start = lines.indexOf("services:")
  const volumes = lines.indexOf("    volumes:")
  need(start >= 0 && volumes > start && lines.includes("      - ./config:/config") && "ok", "services, volumes or ./config")
  return {
    service: lines.slice(start, volumes).filter((l) => l.trim() && !l.trim().startsWith("#")),
    nvidia: need(block("deploy:"), "deploy: block"),
    dri: need(mapping("/dev/dri"), "/dev/dri line"),
    dvb: need(mapping("/dev/dvb"), "/dev/dvb line"),
    usb: need(mapping("/dev/bus/usb"), "/dev/bus/usb line"),
    usbRules: need(block("device_cgroup_rules:"), "device_cgroup_rules: block"),
  }
}

// ---- README.md's "What it does" → [{ title, html, icon }] ---------------------------------------------------------

const icons = [
  [/out of the box/i, "package-open"],
  [/import/i, "import"],
  [/film|series|movie/i, "film-02"],
  [/plays|transcoding/i, "play-circle"],
  [/dvd|disc/i, "cd"],
  [/blu-ray/i, "disc-3"],
  [/recording/i, "record"],
  [/phone/i, "smart-phone-01"],
  [/live tv/i, "tv-01"],
  [/radio/i, "radio-01"],
  [/music/i, "music-note-01"],
  [/tv/i, "game-controller-03"],
  [/people/i, "user-group"],
]

function readFeatures(readme) {
  const section = /^## What it does\n([\s\S]*?)(?=^## )/m.exec(readme)
  if (!section) throw new Error(`README.md has no "## What it does" section.`)
  const bullets = section[1].split(/^- /m).slice(1).map((b) => b.replace(/\s*\n\s*/g, " ").trim())
  return bullets.map((b) => {
    const m = /^\*\*(.+?)\*\*[:,]?\s*(.*)$/.exec(b)
    if (!m) throw new Error(`A "What it does" bullet doesn't start with a bold title: ${b}`)
    const title = m[1].replace(/[:,]$/, "")
    const text = m[2].charAt(0).toUpperCase() + m[2].slice(1)
    return { title, html: inlineHtml(text), icon: icons.find(([re]) => re.test(title))?.[1] ?? "checkmark-circle-02" }
  })
}

function inlineHtml(md) {
  return md
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sidebar = syncApp()
  console.log(`Synced ${sidebar.flatMap((g) => g.items ?? []).length} pages from ${appDir()}`)
}
