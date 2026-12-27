import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { repoRoot } from "../lib/game.ts";
import { submapsLua } from "../lib/mapdata.ts";
import { assignSubmap, type Submap } from "../lib/submaps.ts";
import type { Vec3 } from "../lib/transform.ts";

const fengari = require("fengari");
const { lua, lauxlib, lualib, to_luastring, to_jsstring } = fengari;

const luaFile = path.join(repoRoot, "mod", "BG3Atlas", "Mods", "BG3Atlas", "ScriptExtender", "Lua", "Client", "Submaps.lua");

function box(trigger: string, building: string | null, floor: number, center: Vec3, half: Vec3, rot: [number, number, number, number]): Submap {
  return { trigger, building, floor, center, half, rot, area: 4 * half[0] * half[2] };
}

const subs: Submap[] = [
  box("r1", null, 0, [0, 0, 0], [500, Infinity, 500], [0, 0, 0, 1]),
  box("u0", "Underdark", 0, [100, -40, 100], [80, 20, 80], [0, 0, 0, 1]),
  box("u1", "Underdark", 1, [100, -10, 100], [80, 10, 80], [0, 0, 0, 1]),
  box("t", "Tower", 2, [-200, 5, 50], [10, 10, 30], [0, 0.3826834, 0, 0.9238795]),
  box("small", "Hut", 0, [110, -40, 110], [5, 20, 5], [0, 0, 0, 1]),
];

function luaAssign(points: Vec3[]): string[] {
  const L = lauxlib.luaL_newstate();
  lualib.luaL_openlibs(L);
  const data = submapsLua(subs).replace(/^return /, "");
  const stub = `BG3Atlas = { Points = { Maps = { "M" } } }\nExt = { Require = function() return ${data} end }\n`;
  const calls = points.map((p) => `do local s, f = Submaps.Assign("M", ${p.join(",")}) out[#out + 1] = tostring(s) .. "#" .. tostring(f) end`).join("\n");
  const src = `${stub}${readFileSync(luaFile, "utf8")}\nlocal Submaps = BG3Atlas.Submaps\nlocal out = {}\n${calls}\nreturn table.concat(out, "|")`;
  if (lauxlib.luaL_loadstring(L, to_luastring(src)) !== lua.LUA_OK || lua.lua_pcall(L, 0, 1, 0) !== lua.LUA_OK) {
    throw new Error(to_jsstring(lua.lua_tostring(L, -1)));
  }
  return to_jsstring(lua.lua_tostring(L, -1)).split("|");
}

describe("Submaps.lua", () => {
  it("matches the TypeScript assignment on a grid of points", () => {
    const points: Vec3[] = [];
    for (let x = -260; x <= 220; x += 13) for (let z = -40; z <= 220; z += 11) for (const y of [-45, -15, 0, 8]) points.push([x, y, z]);
    const expected = points.map((p) => {
      const a = assignSubmap(p, subs);
      return `${a.submap ?? "nil"}#${a.floor ?? "nil"}`;
    });
    expect(luaAssign(points)).toEqual(expected);
    expect(new Set(expected).size).toBeGreaterThan(3);
  });
});

describe("Submaps.AreaBox", () => {
  const crypt = "{ world = { 1675, 1675 }, ai = { 2115.5, 1218 }, offset = { -154.75, -29.5 }, min = { 0.64258378744125, 0.14481811225414 }, max = { 0.68233788013458, 0.25089359283447 } }";
  const show = (x: number, y: number, data = crypt) => luaEval(`(function() local b = Submaps.AreaBox(${data}, ${x}, ${y}) if not b then return "nil" end return string.format("%.0f %.0f %.0f %.0f", b.x1, b.y1, b.x2, b.y2) end)()`);

  it("turns the part of the map the game leaves visible into map coordinates", () => {
    expect(show(1026.44, 1235.01)).toBe("984 1170 1068 1300");
  });

  it("accepts the Underdark, whose named centre is not the middle of its box", () => {
    const underdark = "{ world = { 1675, 1675 }, ai = { 2115.5, 1218 }, offset = { -154.75, -29.5 }, min = { 0.6759546995162964, 0 }, max = { 0.8449511528015137, 0.4450603425502777 } }";
    expect(show(1260.92, 1224.72, underdark)).toBe("1055 934 1412 1476");
  });

  it("gives nothing when the numbers do not fit the centre the game names or are missing", () => {
    expect(show(900, 1235)).toBe("nil");
    expect(show(1026.44, 1235.01, "{ world = { 1675, 1675 } }")).toBe("nil");
  });

  it("keeps points of a neighbour out even inside the circle", () => {
    const inside = (x: number, y: number, area: string) => luaEval(`tostring(Submaps.InArea(${area}, ${x}, ${y}))`);
    const boxed = "{ x = 0, y = 0, r2 = 10000, box = { x1 = -50, y1 = -80, x2 = 50, y2 = 80 } }";
    expect(inside(40, 70, boxed)).toBe("true");
    expect(inside(60, 0, boxed)).toBe("false");
    expect(inside(60, 0, "{ x = 0, y = 0, r2 = 10000 }")).toBe("true");
    expect(inside(101, 0, "{ x = 0, y = 0, r2 = 10000 }")).toBe("false");
    expect(inside(900, 900, "nil")).toBe("true");
  });

  it("notices when the area changes", () => {
    const same = (a: string, b: string) => luaEval(`tostring(Submaps.SameArea(${a}, ${b}))`);
    const a = "{ x = 0, y = 0, r2 = 100, box = { x1 = 0, y1 = 0, x2 = 5, y2 = 5 } }";
    expect(same("nil", "nil")).toBe("true");
    expect(same(a, "nil")).toBe("false");
    expect(same(a, "{ x = 0.5, y = 0, r2 = 101, box = { x1 = 0.5, y1 = 0, x2 = 5, y2 = 5 } }")).toBe("true");
    expect(same(a, "{ x = 0, y = 0, r2 = 100 }")).toBe("false");
    expect(same(a, "{ x = 0, y = 0, r2 = 100, box = { x1 = 0, y1 = 0, x2 = 9, y2 = 5 } }")).toBe("false");
  });
});

function luaEval(expr: string, boxes: string[] = []): string {
  const L = lauxlib.luaL_newstate();
  lualib.luaL_openlibs(L);
  const stub = `BG3Atlas = { Points = { Maps = { "M" } } }\nExt = { Require = function() return { ${boxes.map((b) => `{${b}}`).join(",")} } end }\n`;
  const src = `${stub}${readFileSync(luaFile, "utf8")}\nlocal Submaps = BG3Atlas.Submaps\nreturn ${expr}`;
  if (lauxlib.luaL_loadstring(L, to_luastring(src)) !== lua.LUA_OK || lua.lua_pcall(L, 0, 1, 0) !== lua.LUA_OK) {
    throw new Error(to_jsstring(lua.lua_tostring(L, -1)));
  }
  return to_jsstring(lua.lua_tostring(L, -1));
}

describe("Submaps.Keys", () => {
  it("gives one key for a single floor and one per floor for a floor list", () => {
    expect(luaEval('table.concat(Submaps.Keys("M", nil, nil), " ")')).toBe("M|surface");
    expect(luaEval('table.concat(Submaps.Keys("M", "Keep", 2), " ")')).toBe("M|Keep#2");
    expect(luaEval('table.concat(Submaps.Keys("M", "Keep", { 1, 2 }), " ")')).toBe("M|Keep#1 M|Keep#2");
  });
});

const houses = [
  "nil,0,0,0,0,900,1000000000,900,0,0,0,1,4",
  '"Wreck",0,100,0,100,20,1000000000,20,0,0,0,1,1600',
  '"Mill",0,300,0,300,20,1000000000,20,0,0,0,1,1600',
  '"Mill",1,300,0,300,10,1000000000,10,0,0,0,1,400',
  '"Cellar",0,500,0,500,30,4,30,0,0,0,1,3600',
  '"Cellar",1,500,9,500,10,4,10,0,0,0,1,400',
];

describe("Submaps.View", () => {
  const see = (building: string, floor: string, submap: string, at: string, x: number, z: number) =>
    luaEval(`(function() local keys = {} for _, k in ipairs(Submaps.Keys("M", ${submap}, ${at})) do keys[k] = true end return tostring(Submaps.Sees(Submaps.View("M", ${building}, ${floor}), keys, ${x}, ${z})) end)()`, houses);

  it("treats a place without walls and floors as part of the surface", () => {
    expect(luaEval('Submaps.View("M", "Wreck", 0).key', houses)).toBe("M|surface");
    expect(luaEval('Submaps.View("M", "Mill", 1).key', houses)).toBe("M|Mill#1");
    expect(luaEval('Submaps.View("M", "Cellar", 0).key', houses)).toBe("M|Cellar#0");
    expect(luaEval('Submaps.View("M", nil, nil).key', houses)).toBe("M|surface");
    expect(see('"Wreck"', "0", "nil", "nil", 700, 700)).toBe("true");
    expect(see("nil", "nil", '"Wreck"', "0", 100, 100)).toBe("true");
  });

  it("shows the ground floor of an open house from outside, the upper floor only from inside", () => {
    expect(see("nil", "nil", '"Mill"', "0", 315, 300)).toBe("true");
    expect(see("nil", "nil", '"Mill"', "{ 0, 1 }", 300, 300)).toBe("true");
    expect(see("nil", "nil", '"Mill"', "1", 300, 300)).toBe("false");
    expect(see('"Mill"', "1", '"Mill"', "1", 300, 300)).toBe("true");
  });

  it("keeps cellars and closed houses hidden from outside", () => {
    expect(see("nil", "nil", '"Cellar"', "0", 500, 500)).toBe("false");
  });

  it("keeps the surface around a building in sight, but not what lies under its floors", () => {
    expect(see('"Cellar"', "0", "nil", "nil", 700, 700)).toBe("true");
    expect(see('"Cellar"', "0", "nil", "nil", 520, 500)).toBe("false");
    expect(see('"Cellar"', "0", '"Wreck"', "0", 100, 100)).toBe("true");
    expect(see('"Mill"', "1", '"Mill"', "0", 315, 300)).toBe("false");
    expect(see('"Cellar"', "0", '"Cellar"', "1", 500, 500)).toBe("false");
  });

  it("shows nothing else in a building the mod does not know", () => {
    expect(see('"Crypt"', "0", "nil", "nil", 700, 700)).toBe("false");
  });
});
