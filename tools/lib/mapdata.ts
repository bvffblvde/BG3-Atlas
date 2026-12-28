import { assignSubmap, floorsAt, type Submap } from "./submaps.ts";
import type { Fight } from "./fights.ts";
import { existsSync } from "node:fs";
import path from "node:path";
import { levelModules } from "./level.ts";
import { attr, findAll, readLsxFile } from "./lsx.ts";
import type { Point } from "./points.ts";

export interface MapOrigin {
  x: number;
  z: number;
}

const flagBits: Record<string, number> = { locked: 1, trapped: 2, hidden: 4, story: 8, step: 16, copy: 32, spot: 64 };

export function readMapOrigin(lsxRoot: string, level: string): MapOrigin {
  for (const m of [...levelModules].reverse()) {
    const file = path.join(lsxRoot, "Mods", m, "Levels", level, "WorldMap", "MiniMap.lsx");
    if (!existsSync(file)) continue;
    const node = findAll(readLsxFile(file), "WorldMapMetaData")[0];
    if (!node) continue;
    const num = (id: string) => Number(attr(node, id));
    return { x: num("WorldX") - num("WorldWidth") / 2, z: num("WorldZ") + num("WorldHeight") / 2 };
  }
  throw new Error(`MiniMap.lsx not found for level ${level}`);
}

export function toMapLocal(origin: MapOrigin, x: number, z: number): [number, number] {
  return [x - origin.x, origin.z - z];
}

export function luaString(s: string): string {
  return `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r/g, "\\r").replace(/\n/g, "\\n")}"`;
}

function num(v: number): string {
  return String(Math.round(v * 100) / 100);
}

export function pointsLua(points: Point[], origin: MapOrigin, submaps: Submap[] = []): string {
  const rows: string[] = [];
  for (const p of points) {
    const [x, y] = toMapLocal(origin, p.pos.x, p.pos.z);
    const mask = p.flags.reduce((m, f) => m | (flagBits[f] ?? 0), 0);
    const submap = p.submap === null ? "nil" : luaString(p.submap);
    const floors = p.submap === null ? [] : floorsAt([p.pos.x, p.pos.y, p.pos.z], submaps, p.submap);
    const floor = p.floor === null ? "nil" : floors.length > 1 ? `{${floors.join(",")}}` : String(p.floor);
    const lootList = p.loot ?? [];
    const loot = lootList.length === 0 ? "nil" : `{${lootList.map((l) => `{${luaString(l.name)},${luaString(l.nameRu)},${l.rarity},${l.sure}}`).join(",")}}`;
    rows.push(`{${luaString(p.id)},${luaString(p.category)},${num(x)},${num(y)},${luaString(p.name)},${luaString(p.nameRu)},${mask},${submap},${floor},${p.rarity ?? 0},${loot},${Math.round(p.pos.y)}}`);
  }
  return `return {\n${rows.join(",\n")}\n}\n`;
}

function finite(v: number): string {
  return Number.isFinite(v) ? String(Math.round(v * 1e7) / 1e7) : "1000000000";
}

export function submapsLua(submaps: Submap[]): string {
  const rows = submaps.map((s) => {
    const fields = [s.building === null ? "nil" : luaString(s.building), String(s.floor), ...s.center, ...s.half, ...s.rot, s.area].map((v) => (typeof v === "number" ? finite(v) : v));
    return `{${fields.join(",")}${s.placed ? ",true" : ""}}`;
  });
  return `return {\n${rows.join(",\n")}\n}\n`;
}

export function fightsLua(fights: Fight[], origin: MapOrigin, submaps: Submap[] = []): string {
  const rows = fights.map((f) => {
    const [x, y] = toMapLocal(origin, f.x, f.z);
    const where = assignSubmap([f.x, f.y, f.z], submaps);
    const submap = where.submap === null ? "nil" : luaString(where.submap);
    const floor = where.floor === null ? "nil" : String(where.floor);
    const members = `{${f.members.map(luaString).join(",")}}`;
    return `{${luaString(f.id)},${num(x)},${num(y)},${f.radius},${luaString(f.label)},${luaString(f.labelRu)},${f.hostile},${f.level},${f.ambush},${submap},${floor},${members},${f.more ?? 0}}`;
  });
  return `return {\n${rows.join(",\n")}\n}\n`;
}
