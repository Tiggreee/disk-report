import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, readdir } from "node:fs/promises";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";

export type FileInfo = { path: string; size: number };
export type Folder = { path: string; size: number };
export type Report = { total: number; rebuildable: Folder[]; duplicates: string[][]; skipped: number };

/**
 * A folder is rebuildable only when a tool can create it again.
 * "target", "dist" and "build" are common names, so they count only next to the project file that produces them.
 */
export function isRebuildable(name: string, siblings: Set<string>): boolean {
  if (["node_modules", ".next", "__pycache__"].includes(name)) return true;
  if (name === "target") return siblings.has("pom.xml") || siblings.has("Cargo.toml");
  if (name === "dist" || name === "build") return siblings.has("package.json");
  return false;
}

/** Walks a folder without following links. Nothing is ever modified. */
export async function scan(root: string, minDuplicateBytes = 1_000_000): Promise<Report> {
  const rebuildable: Folder[] = [];
  const candidates: FileInfo[] = [];
  let skipped = 0;

  async function walk(dir: string, insideRebuildable: boolean): Promise<number> {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      skipped++;
      return 0;
    }
    const names = new Set(entries.map((entry) => entry.name));
    let size = 0;
    for (const entry of entries) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        const marked = !insideRebuildable && isRebuildable(entry.name, names);
        const inner = await walk(path, insideRebuildable || marked);
        if (marked) rebuildable.push({ path, size: inner });
        size += inner;
      } else if (entry.isFile()) {
        const info = await lstat(path).catch(() => undefined);
        if (!info) {
          skipped++;
          continue;
        }
        size += info.size;
        if (!insideRebuildable && info.size >= minDuplicateBytes) candidates.push({ path, size: info.size });
      }
    }
    return size;
  }

  const total = await walk(root, false);
  rebuildable.sort((a, b) => b.size - a.size);
  return { total, rebuildable, duplicates: await findDuplicates(candidates), skipped };
}

async function sha256(path: string): Promise<string> {
  const hash = createHash("sha256");
  await pipeline(createReadStream(path), hash);
  return hash.digest("hex");
}

/** Files can only be equal if they have the same size, so only those are hashed. */
export async function findDuplicates(files: FileInfo[]): Promise<string[][]> {
  const bySize = Map.groupBy(files, (file) => file.size);
  const groups: string[][] = [];
  for (const sameSize of bySize.values()) {
    if (sameSize.length < 2) continue;
    const byHash = new Map<string, string[]>();
    for (const file of sameSize) {
      const key = await sha256(file.path).catch(() => undefined);
      if (key) byHash.set(key, [...(byHash.get(key) ?? []), file.path]);
    }
    groups.push(...[...byHash.values()].filter((paths) => paths.length > 1));
  }
  return groups;
}
