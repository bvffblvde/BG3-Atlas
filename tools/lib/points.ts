import { categorize, flags, isInteresting, type CategoryId, type CategoryInput, type Flag } from "../categories.ts";
import type { RawObject } from "./level.ts";
import type { Loca, NameHandles } from "./loca.ts";
import { lootFor, rarityCode, type LootItem, type LootSources } from "./loot.ts";
import type { TreasureItem } from "./treasure.ts";
import type { StatsIndex } from "./stats.ts";
import { assignSubmap, type Submap } from "./submaps.ts";
import { isTraderTable, type TemplateIndex } from "./templates.ts";
import type { WaypointIndex } from "./waypoints.ts";

export interface Point {
  id: string;
  category: CategoryId;
  map: string;
  level: string;
  submap: string | null;
  floor: number | null;
  pos: { x: number; y: number; z: number };
  template: string;
  name: string;
  nameRu: string;
  description: string;
  descriptionRu: string;
  flags: Flag[];
  rarity: number;
  loot: LootItem[];
}

export interface ExtractContext {
  templates: TemplateIndex;
  stats: StatsIndex;
  loca: Loca;
  tagNames: Map<string, string>;
  waypoints: WaypointIndex;
  map: string;
  submaps: Submap[];
  loot?: LootSources;
  equipment?: (set: string) => TreasureItem[];
  names?: NameHandles;
}

export interface PointResult {
  point: Point | null;
  interesting: boolean;
}

export interface ReportEntry extends PointResult {
  objectName: string;
}

export interface Report {
  total: number;
  byCategory: Record<string, number>;
  interesting: number;
  uncategorizedInteresting: number;
  uncategorizedShare: number;
  noSubmap: number;
  topUncategorized: { name: string; count: number }[];
}

export const waypointNameHandle = "h2020fdf6g224eg40cfg80ecg91fed5d32d11";

function round(v: number): number {
  return Math.round(v * 100) / 100;
}

export function categoryInput(obj: RawObject, ctx: ExtractContext): CategoryInput {
  const resolved = ctx.templates.resolved(obj.template);
  const attrs: Record<string, string> = { ...resolved.attrs };
  for (const [k, v] of Object.entries(obj.attrs)) if (v !== "") attrs[k] = v;
  const tags = [...new Set([...resolved.tags, ...obj.tags])].map((t) => ctx.tagNames.get(t) ?? t);
  const stat = attrs.Stats ? ctx.stats.get(attrs.Stats) : undefined;
  return {
    kind: obj.kind,
    name: obj.name,
    templateNames: resolved.names,
    attrs,
    tags,
    ...(stat ? { stat } : {}),
    hasTradeTreasures: resolved.hasTradeTreasures || obj.tradeTables.some(isTraderTable),
    contents: obj.contents,
    inventory: [...new Set([...resolved.inventory, ...obj.inventory])],
    waypoint: ctx.waypoints.has(obj.id),
    ownName: !!obj.attrs.DisplayName,
  };
}

export function displayName(obj: RawObject, input: CategoryInput, ctx: ExtractContext, lang: "en" | "ru", category?: CategoryId): string {
  const handles = category === "waypoint" ? [ctx.waypoints.nameHandle(obj.id), waypointNameHandle] : [obj.attrs.DisplayName, input.attrs.DisplayName];
  for (const h of handles) {
    const t = ctx.loca.text(h, lang);
    if (t) {
      if (h && lang === "en") ctx.names?.add(t, h);
      return t;
    }
  }
  return input.templateNames[0] || obj.name;
}

const plainNames: Partial<Record<CategoryId, [string, string]>> = {
  trap: ["Trap", "Ловушка"],
  lever: ["Mechanism", "Механизм"],
  hidden_stash: ["Hidden spot", "Тайник"],
  book: ["Note", "Записка"],
};
const technicalRe = /^(Object|Объект)$|^\w+_\w+$/;

export function readableName(name: string, category: CategoryId, lang: "en" | "ru"): string {
  const plain = plainNames[category];
  return plain && technicalRe.test(name) ? plain[lang === "en" ? 0 : 1] : name;
}

export function isLeftover(name: string): boolean {
  return name.includes("%%%") || /^(Object|Объект)$/.test(name);
}

const wreckRe = /^(Damaged|Torn|Crushed|Smashed) /;

export function isWreck(name: string, category: CategoryId): boolean {
  return category === "trap" && wreckRe.test(name);
}

export function buildPoint(obj: RawObject, ctx: ExtractContext): PointResult {
  const input = categoryInput(obj, ctx);
  const interesting = isInteresting(input);
  const category = categorize(input);
  if (!category) return { point: null, interesting };
  const name = readableName(displayName(obj, input, ctx, "en", category), category, "en");
  if (isLeftover(name) || isWreck(name, category)) return { point: null, interesting: false };
  const where = assignSubmap(obj.pos, ctx.submaps);
  const desc = input.attrs.Description;
  return {
    interesting,
    point: {
      id: obj.id,
      category,
      map: ctx.map,
      level: obj.level,
      submap: where.submap,
      floor: where.floor,
      pos: { x: round(obj.pos[0]), y: round(obj.pos[1]), z: round(obj.pos[2]) },
      template: obj.template,
      name,
      nameRu: readableName(displayName(obj, input, ctx, "ru", category), category, "ru"),
      description: ctx.loca.text(desc, "en") ?? "",
      descriptionRu: ctx.loca.text(desc, "ru") ?? "",
      flags: obj.copied ? [...flags(input), "copy"] : flags(input),
      rarity: rarityCode(input.stat?.data.Rarity),
      loot: ctx.loot ? lootFor(input.contents, input.inventory.filter((t) => !isTraderTable(t)), ctx.loot, input.kind === "character" && ctx.equipment && input.attrs.Equipment ? ctx.equipment(input.attrs.Equipment) : []) : [],
    },
  };
}

export function buildReport(entries: ReportEntry[]): Report {
  const byCategory: Record<string, number> = {};
  const missing = new Map<string, number>();
  let total = 0;
  let interesting = 0;
  let uncategorized = 0;
  let noSubmap = 0;
  for (const e of entries) {
    if (e.point) {
      total++;
      byCategory[e.point.category] = (byCategory[e.point.category] ?? 0) + 1;
      if (e.point.submap === null) noSubmap++;
    }
    if (e.interesting) {
      interesting++;
      if (!e.point) {
        uncategorized++;
        missing.set(e.objectName, (missing.get(e.objectName) ?? 0) + 1);
      }
    }
  }
  const topUncategorized = [...missing]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 30);
  return {
    total,
    byCategory,
    interesting,
    uncategorizedInteresting: uncategorized,
    uncategorizedShare: interesting ? uncategorized / interesting : 0,
    noSubmap,
    topUncategorized,
  };
}

export const surfaceRadius = 40;
export const surfaceHeight = 4;
export const surfaceNeighbours = 5;

export function surfaceWaypoints(points: Point[]): Point[] {
  return points.map((p) => {
    if (p.category !== "waypoint" || p.submap === null) return p;
    const dys: number[] = [];
    for (const q of points) {
      if (q === p || q.map !== p.map || q.submap !== null) continue;
      if (Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z) > surfaceRadius) continue;
      dys.push(Math.abs(q.pos.y - p.pos.y));
    }
    if (dys.length < surfaceNeighbours) return p;
    dys.sort((a, b) => a - b);
    if (dys[dys.length >> 1] > surfaceHeight) return p;
    return { ...p, submap: null, floor: null };
  });
}

export function dedupePoints(points: Point[]): Point[] {
  const seen = new Set<string>();
  const out: Point[] = [];
  for (const p of points) {
    const key = `${p.map}|${p.name}|${p.pos.x.toFixed(1)}|${p.pos.y.toFixed(1)}|${p.pos.z.toFixed(1)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return out;
}
