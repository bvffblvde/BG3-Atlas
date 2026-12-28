import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { levelModules, type PlacedLevel } from "./level.ts";
import { attr, findAll, readLsxFile } from "./lsx.ts";
import { readPlacement } from "./sublevels.ts";
import { composePlacement, parseVec3, rotate, toWorld, type Quat, type Vec3 } from "./transform.ts";

export interface Submap {
  trigger: string;
  building: string | null;
  floor: number;
  center: Vec3;
  half: Vec3;
  rot: Quat;
  area: number;
  placed?: boolean;
}

export interface SubmapAssignment {
  submap: string | null;
  floor: number | null;
  trigger: string | null;
}

const emptyTrigger = "00000000-0000-0000-0000-000000000000";

interface Box {
  center: Vec3;
  half: Vec3;
  rot: Quat;
  building?: string;
  floor?: number;
  house?: boolean;
}

const roomDistance = 5;
const houseLevelRe = /^(BGH|Cre)_/;

function levelDirs(lsxRoot: string, level: string, folder: string): string[] {
  return levelModules.map((m) => path.join(lsxRoot, "Mods", m, "Levels", level, folder)).filter((d) => existsSync(d));
}

function triggerBoxes(lsxRoot: string, levels: PlacedLevel[]): Map<string, Box> {
  const out = new Map<string, Box>();
  for (const { level, placement } of levels) {
    for (const dir of levelDirs(lsxRoot, level, "Triggers")) {
      const file = path.join(dir, "_merged.lsx");
      if (!existsSync(file)) continue;
      for (const go of findAll(readLsxFile(file), "GameObjects")) {
        const id = attr(go, "MapKey");
        if (!id || out.has(id)) continue;
        const p = composePlacement(placement, readPlacement(go));
        const room = { building: attr(go, "BuildingUUID") || undefined, floor: Number(attr(go, "Floor") ?? "0"), house: houseLevelRe.test(level) };
        const extents = attr(go, "Extents");
        if (extents) {
          const e = parseVec3(extents);
          out.set(id, { center: p.pos, half: [e[0] * p.scale, e[1] * p.scale, e[2] * p.scale], rot: p.rot, ...room });
          continue;
        }
        const height = Number(attr(go, "Height"));
        const corners = findAll(go.children ?? [], "Points")
          .map((n) => (attr(n, "Object") ?? "").split(/\s+/).map(Number))
          .filter((v) => v.length === 2 && v.every(Number.isFinite))
          .map(([x, z]) => toWorld(p, [x, 0, z]));
        if (corners.length < 3 || !(height > 0)) continue;
        const xs = corners.map((c) => c[0]);
        const zs = corners.map((c) => c[2]);
        const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
        const h = (height * p.scale) / 2;
        out.set(id, { center: [(minX + maxX) / 2, p.pos[1] + h, (minZ + maxZ) / 2], half: [(maxX - minX) / 2, h, (maxZ - minZ) / 2], rot: [0, 0, 0, 1], ...room });
      }
    }
  }
  return out;
}

function nearestRoom(boxes: Map<string, Box>, building: string, floor: number, x: number, z: number): Box | undefined {
  let best: Box | undefined;
  let distance = roomDistance;
  for (const b of boxes.values()) {
    if (b.building !== building || b.floor !== floor) continue;
    const d = Math.hypot(b.center[0] - x, b.center[2] - z);
    if (d > distance) continue;
    best = b;
    distance = d;
  }
  return best;
}

export function loadSubmaps(lsxRoot: string, levels: PlacedLevel[]): Submap[] {
  const boxes = triggerBoxes(lsxRoot, levels);
  const out: Submap[] = [];
  for (const { level, placement } of levels) {
    for (const dir of levelDirs(lsxRoot, level, "WorldMap")) {
      for (const name of readdirSync(dir).filter((n) => n.endsWith(".lsx"))) {
        const node = findAll(readLsxFile(path.join(dir, name)), "WorldMapMetaData")[0];
        if (!node) continue;
        const trigger = attr(node, "TriggerId") ?? emptyTrigger;
        if (trigger === emptyTrigger) continue;
        const building = attr(node, "BuildingUUID") || null;
        const floor = Number(attr(node, "Floor") ?? "0");
        const own = boxes.get(trigger);
        const center = toWorld(placement, [Number(attr(node, "WorldX")), 0, Number(attr(node, "WorldZ"))]);
        const { center: at, half, rot } = own ?? (building && nearestRoom(boxes, building, floor, center[0], center[2])) ?? {
          center,
          half: [Number(attr(node, "WorldWidth")) / 2, Infinity, Number(attr(node, "WorldHeight")) / 2] as Vec3,
          rot: placement.rot,
        };
        out.push({ trigger, building, floor, center: at, half, rot, area: 4 * half[0] * half[2], ...(building && (!own || own.house) ? { placed: true } : {}) });
      }
    }
  }
  return out;
}

function contains(s: Submap, pos: Vec3): boolean {
  const inv: Quat = [-s.rot[0], -s.rot[1], -s.rot[2], s.rot[3]];
  const local = rotate(inv, [pos[0] - s.center[0], pos[1] - s.center[1], pos[2] - s.center[2]]);
  return Math.abs(local[0]) <= s.half[0] && Math.abs(local[1]) <= s.half[1] && Math.abs(local[2]) <= s.half[2];
}

export function assignSubmap(pos: Vec3, submaps: Submap[]): SubmapAssignment {
  let building: Submap | undefined;
  let region: Submap | undefined;
  for (const s of submaps) {
    if (!contains(s, pos)) continue;
    if (s.building) {
      if (!building || s.area < building.area) building = s;
    } else if (!region || s.area < region.area) region = s;
  }
  const hit = building ?? region;
  if (!hit) return { submap: null, floor: null, trigger: null };
  return { submap: hit.building, floor: hit.building ? hit.floor : null, trigger: hit.trigger };
}

export function floorsAt(pos: Vec3, submaps: Submap[], building: string): number[] {
  const hits = submaps.filter((s) => s.building === building && contains(s, pos)).sort((a, b) => a.area - b.area);
  if (hits.length === 0) return [];
  if (Number.isFinite(hits[0].half[1])) return [hits[0].floor];
  return [...new Set(hits.filter((s) => !Number.isFinite(s.half[1])).map((s) => s.floor))].sort((a, b) => a - b);
}
