import { existsSync } from "node:fs";
import path from "node:path";
import { attr, child, findAll, readLsxFile, type LsxNode } from "./lsx.ts";
import { isSubLevelOf, mapGroups, sharedForeignLevels, type MapGroup } from "./maps.ts";
import { findSubLevels, readPlacement } from "./sublevels.ts";
import { subLevelIndex, nodeAttrs, nodeTags, treasureTables, type TemplateIndex } from "./templates.ts";
import { composePlacement, identity, toWorld, type Placement, type Vec3 } from "./transform.ts";

export interface RawObject {
  id: string;
  kind: "item" | "character";
  level: string;
  name: string;
  template: string;
  pos: Vec3;
  attrs: Record<string, string>;
  tags: string[];
  contents: string[];
  inventory: string[];
  tradeTables: string[];
  copied?: boolean;
}

export const levelModules = ["Gustav", "GustavDev"];

function levelFiles(lsxRoot: string, level: string, folder: string, kind: "Levels" | "Globals" = "Levels"): LsxNode[][] {
  const out: LsxNode[][] = [];
  for (const m of levelModules) {
    const file = path.join(lsxRoot, "Mods", m, kind, level, folder, "_merged.lsx");
    if (existsSync(file)) out.push(readLsxFile(file));
  }
  return out;
}

function contentsOf(go: LsxNode): string[] {
  const list = child(go, "ItemList");
  if (!list) return [];
  return findAll(list.children, "Item")
    .map((i) => attr(i, "TemplateID"))
    .filter((t): t is string => !!t);
}

export function readLevelObjects(lsxRoot: string, level: string, placement: Placement): RawObject[] {
  const out: RawObject[] = [];
  const sources = [
    ["Levels", "Items", "item"],
    ["Levels", "Characters", "character"],
    ["Globals", "Items", "item"],
    ["Globals", "Characters", "character"],
  ] as const;
  for (const [base, folder, kind] of sources) {
    for (const roots of levelFiles(lsxRoot, level, folder, base)) {
      for (const go of findAll(roots, "GameObjects")) {
        const id = attr(go, "MapKey");
        if (!id) continue;
        out.push({
          id,
          kind,
          level,
          name: attr(go, "Name") ?? "",
          template: attr(go, "TemplateName") ?? "",
          pos: toWorld(placement, readPlacement(go).pos),
          attrs: nodeAttrs(go),
          tags: nodeTags(go),
          contents: contentsOf(go),
          inventory: treasureTables(go, "InventoryList", "InventoryItem"),
          tradeTables: treasureTables(go, "TradeTreasures", "TreasureItem"),
        });
      }
    }
  }
  return out;
}

export interface PlacedLevel {
  level: string;
  placement: Placement;
  copied?: boolean;
}

function placedLevels(lsxRoot: string, templates: TemplateIndex, group: MapGroup, skip: Set<string>): PlacedLevel[] {
  const subLevels = subLevelIndex(templates);
  const result: PlacedLevel[] = [{ level: group.main, placement: identity }];
  const seen = new Map([[group.main, result[0]]]);
  for (let i = 0; i < result.length; i++) {
    const parent = result[i];
    const lts = levelFiles(lsxRoot, parent.level, "LevelTemplates").flat();
    for (const ref of findSubLevels(lts, subLevels, (l) => isSubLevelOf(group, l) && !skip.has(l))) {
      const known = seen.get(ref.level);
      if (known) {
        known.copied = true;
        continue;
      }
      const placed: PlacedLevel = { level: ref.level, placement: composePlacement(parent.placement, ref.placement), ...(ref.copied ? { copied: true } : {}) };
      seen.set(ref.level, placed);
      result.push(placed);
    }
  }
  return result;
}

const sharedCache = new Map<string, Set<string>>();

export function groupLevels(lsxRoot: string, templates: TemplateIndex, group: MapGroup): PlacedLevel[] {
  let shared = sharedCache.get(lsxRoot);
  if (!shared) {
    const byMap: Record<string, string[]> = {};
    for (const g of mapGroups) byMap[g.main] = placedLevels(lsxRoot, templates, g, new Set()).map((l) => l.level);
    shared = sharedForeignLevels(byMap);
    sharedCache.set(lsxRoot, shared);
  }
  const own = new Set([...shared].filter((l) => !l.startsWith(`${group.prefix}_`)));
  return placedLevels(lsxRoot, templates, group, own);
}

export function readGroup(lsxRoot: string, templates: TemplateIndex, group: MapGroup): RawObject[] {
  const out: RawObject[] = [];
  const seen = new Set<string>();
  for (const { level, placement, copied } of groupLevels(lsxRoot, templates, group)) {
    for (const obj of readLevelObjects(lsxRoot, level, placement)) {
      if (seen.has(obj.id)) continue;
      seen.add(obj.id);
      out.push(copied ? { ...obj, copied } : obj);
    }
  }
  return out;
}

export const wildernessGroup: MapGroup = { main: "WLD_Main_A", prefix: "WLD" };

export function wildernessLevels(lsxRoot: string, templates: TemplateIndex): PlacedLevel[] {
  return groupLevels(lsxRoot, templates, wildernessGroup);
}

export function readWilderness(lsxRoot: string, templates: TemplateIndex): RawObject[] {
  return readGroup(lsxRoot, templates, wildernessGroup);
}
