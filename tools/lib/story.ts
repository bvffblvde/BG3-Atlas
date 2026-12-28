import type { Point } from "./points.ts";

export interface StoryRoles {
  given: Set<string>;
  offAtStart: Set<string>;
  onLater: Set<string>;
  toInventory: Set<string>;
  buried: Map<string, string>;
  buriedLater: Set<string>;
}

const guidRe = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;

export function parseStory(goals: string[]): StoryRoles {
  const roles: StoryRoles = { given: new Set(), offAtStart: new Set(), onLater: new Set(), toInventory: new Set(), buried: new Map(), buriedLater: new Set() };
  for (const text of goals) {
    let init = false;
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      const section = line.match(/^(INIT|KB|EXIT)SECTION/);
      if (section) {
        init = section[1] === "INIT";
        continue;
      }
      const call = line.match(/^([A-Za-z_]\w*)\((.*)\)\s*;/);
      if (!call) continue;
      const [, name, args] = call;
      const ids = args.match(guidRe) ?? [];
      if (ids.length === 0) continue;
      const last = args.split(",").pop()!.trim();
      if (/^(PROC_)?SetOnStage$/.test(name)) {
        if (last === "0" && init) roles.offAtStart.add(ids[0]);
        if (last === "1") roles.onLater.add(ids[0]);
      } else if (init && name.startsWith("DB_GiveItemToEvent")) roles.given.add(ids[0]);
      else if (name === "DB_ShovelArea" && ids[1]) {
        roles.buried.set(ids[0], ids[1]);
        if (!init) roles.buriedLater.add(ids[1]);
      }
      else if (/^(PROC_)?ToInventory/.test(name)) roles.toInventory.add(ids[0]);
    }
  }
  return roles;
}

const halfDistance = 3;

function dropHalves(points: Point[], roles: StoryRoles): Point[] {
  const kept: Point[] = [];
  return points.filter((p) => {
    if (!roles.offAtStart.has(p.id)) return true;
    const twin = kept.some((o) => o.map === p.map && o.category === p.category && o.name === p.name && Math.hypot(o.pos.x - p.pos.x, o.pos.y - p.pos.y, o.pos.z - p.pos.z) <= halfDistance);
    if (!twin) kept.push(p);
    return !twin;
  });
}

const buriedCategories = new Set(["chest", "container", "remains", "hidden_stash"]);

function asBuried(p: Point): Point {
  if (!buriedCategories.has(p.category)) return p;
  return { ...p, category: "hidden_stash", flags: [...p.flags.filter((f) => f !== "hidden" && f !== "spot"), "hidden" as const] };
}

export function applyStory(points: Point[], roles: StoryRoles): Point[] {
  const shown = new Set(points.map((p) => p.id));
  const chests = new Set(roles.buried.values());
  return dropHalves(points, roles)
    .filter((p) => {
      if (roles.offAtStart.has(p.id) && roles.toInventory.has(p.id) && !roles.onLater.has(p.id)) return false;
      const chest = roles.buried.get(p.id);
      return !chest || !shown.has(chest);
    })
    .map((p) => (chests.has(p.id) ? asBuried(p) : p))
    .map((p) => (!p.flags.includes("story") && (roles.given.has(p.id) || roles.offAtStart.has(p.id) || roles.buriedLater.has(p.id)) ? { ...p, flags: [...p.flags, "story" as const] } : p));
}
