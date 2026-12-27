import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fightsLua, luaString, pointsLua, readMapOrigin, submapsLua } from "./mapdata.ts";
import type { Fight } from "./fights.ts";
import { panelOrder } from "./panelxaml.ts";
import type { Point } from "./points.ts";
import type { Submap } from "./submaps.ts";

export interface BuildDataOptions {
  pointsFile: string;
  lsxRoot: string;
  stageDir: string;
  submaps?: Record<string, Submap[]>;
}

export function dataDir(stageDir: string): string {
  return path.join(stageDir, "Mods", "BG3Atlas", "ScriptExtender", "Lua", "Client", "Data");
}

export function categoriesLua(): string {
  return `return {${panelOrder().map((id) => luaString(id)).join(",")}}\n`;
}

export function namesLua(points: Point[], fights: Fight[], handles: Record<string, string>): string {
  const used = new Set<string>();
  for (const p of points) {
    used.add(p.name);
    for (const l of p.loot ?? []) used.add(l.name);
  }
  for (const f of fights) for (const line of f.label.split("\n")) used.add(line.replace(/ ×\d+$/, ""));
  const rows = [...used].sort().filter((n) => handles[n]).map((n) => `[${luaString(n)}]=${luaString(handles[n])}`);
  return `return {\n${rows.join(",\n")}\n}\n`;
}

export function buildData(opts: BuildDataOptions): string[] {
  if (!existsSync(opts.pointsFile)) throw new Error(`${opts.pointsFile} not found, run npm run extract first`);
  const points = JSON.parse(readFileSync(opts.pointsFile, "utf8")) as Point[];
  const byMap = new Map<string, Point[]>();
  for (const p of points) {
    const list = byMap.get(p.map) ?? [];
    list.push(p);
    byMap.set(p.map, list);
  }
  const fightsFile = path.join(path.dirname(opts.pointsFile), "fights.json");
  const fights = existsSync(fightsFile) ? (JSON.parse(readFileSync(fightsFile, "utf8")) as Fight[]) : [];
  const dir = dataDir(opts.stageDir);
  mkdirSync(dir, { recursive: true });
  const warnings: string[] = [];
  const maps: string[] = [];
  for (const [map, list] of [...byMap].sort((a, b) => a[0].localeCompare(b[0]))) {
    let origin;
    try {
      origin = readMapOrigin(opts.lsxRoot, map);
    } catch (e) {
      warnings.push(`skip ${map}: ${(e as Error).message}`);
      continue;
    }
    writeFileSync(path.join(dir, `Points_${map}.lua`), pointsLua(list, origin, opts.submaps?.[map] ?? []));
    writeFileSync(path.join(dir, `Submaps_${map}.lua`), submapsLua(opts.submaps?.[map] ?? []));
    writeFileSync(path.join(dir, `Fights_${map}.lua`), fightsLua(fights.filter((x) => x.map === map), origin, opts.submaps?.[map] ?? []));
    maps.push(`{${luaString(map)},${origin.x},${origin.z}}`);
  }
  writeFileSync(path.join(dir, "Maps.lua"), `return {${maps.join(",")}}\n`);
  writeFileSync(path.join(dir, "Categories.lua"), categoriesLua());
  const namesFile = path.join(path.dirname(opts.pointsFile), "names.json");
  const handles = existsSync(namesFile) ? (JSON.parse(readFileSync(namesFile, "utf8")) as Record<string, string>) : {};
  writeFileSync(path.join(dir, "Names.lua"), namesLua(points, fights, handles));
  return warnings;
}
