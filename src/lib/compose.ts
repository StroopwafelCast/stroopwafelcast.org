// Puts a compose.yaml together from the answers of the install wizard. The parts come from the app's own compose.yaml
// (scripts/sync-app.mjs), so an image name, a port or a device is written in one place only.

export interface ComposeParts {
  service: string[]
  nvidia: string[]
  dri: string
  dvb: string
  usb: string
  usbRules: string[]
}

export interface Folder {
  /** The path on the host. */
  path: string
  /** The path in the container: /media/movies. */
  mount: string
}

export interface Answers {
  gpu: "nvidia" | "intel" | "amd" | "none"
  tv: boolean
  radio: boolean
  /** Where /config is on the host. */
  config: string
  folders: Folder[]
  /** The user and group to run as; left out of the file when it's the default. */
  uid: string
  gid: string
}

export function composeYaml(parts: ComposeParts, a: Answers): string {
  const devices = [
    ...(a.gpu === "intel" || a.gpu === "amd" ? [parts.dri] : []),
    ...(a.tv ? [parts.dvb] : []),
  ]
  const lines = [
    "# Made with https://stroopwafelcast.org/install/",
    ...parts.service,
    ...(a.uid !== "1000" || a.gid !== "1000" ? ["    environment:", `      - PUID=${a.uid}`, `      - PGID=${a.gid}`] : []),
    "    volumes:",
    `      - ${scalar(`${a.config}:/config`)}`,
    ...(a.folders.length
      ? a.folders.map((f) => `      - ${scalar(`${f.path}:${f.mount}:ro`)}`)
      : ["      # Your media, one line for each folder:", "      # - /path/to/movies:/media/movies:ro"]),
    ...(a.radio ? [`      - ${parts.usb}`] : []),
    ...(devices.length ? ["    devices:", ...devices.map((d) => `      - ${d}`)] : []),
    ...(a.radio ? parts.usbRules : []),
    ...(a.gpu === "nvidia" ? parts.nvidia : []),
  ]
  return lines.join("\n") + "\n"
}

/** A YAML value: in quotes when it has more than plain path characters. Compose reads `$` as a variable, `$$` as a `$`. */
function scalar(value: string): string {
  return /^[\w./:@+-]+$/.test(value) ? value : JSON.stringify(value.replaceAll("$", "$$$$"))
}

/** What's wrong with a folder's path, or null. */
export function pathError(path: string): string | null {
  if (!path.startsWith("/")) return "Write the full path. It starts with /."
  if (path === "/") return "Choose a folder, not the whole disk."
  if (path.includes(":")) return "Docker does not accept a path with a colon."
  return null
}

export function cleanPath(path: string): string {
  const trimmed = path.trim()
  return trimmed.length > 1 ? trimmed.replace(/\/+$/, "") || "/" : trimmed
}

/**
 * Where each folder is in the container: /mnt/tank/Home Videos → /media/home-videos, with a number when that one is
 * taken. A media folder with everything in it is /media itself: the app's setup looks there for Movies, TV Shows, ….
 */
export function mountsFor(paths: string[]): Folder[] {
  const unique = [...new Set(paths)]
  if (unique.length === 1 && nameOf(unique[0]) === "media") return [{ path: unique[0], mount: "/media" }]
  const taken = new Set<string>()
  return unique.map((path) => {
    const name = nameOf(path)
    let mount = `/media/${name}`
    for (let n = 2; taken.has(mount); n++) mount = `/media/${name}-${n}`
    taken.add(mount)
    return { path, mount }
  })
}

function nameOf(path: string): string {
  return (
    (path.split("/").pop() ?? "")
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "folder"
  )
}
