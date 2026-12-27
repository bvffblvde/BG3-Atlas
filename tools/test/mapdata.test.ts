import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import luaparse from "luaparse";
import { describe, expect, it } from "vitest";
import { fightsLua, luaString, pointsLua, readMapOrigin, submapsLua, toMapLocal } from "../lib/mapdata.ts";
import type { Point } from "../lib/points.ts";

function point(over: Partial<Point>): Point {
  return {
    id: "id",
    category: "chest",
    map: "WLD_Main_A",
    level: "WLD_Main_A",
    submap: null,
    floor: null,
    pos: { x: 212.35, y: 0, z: 425.93 },
    template: "t",
    name: "Chest",
    nameRu: "Сундук",
    description: "",
    descriptionRu: "",
    flags: [],
    rarity: 0,
    loot: [],
    ...over,
  };
}

const origin = { x: -1200, z: 917.5 };

describe("toMapLocal", () => {
  it("moves the origin to the top-left map corner and flips z", () => {
    const [x, y] = toMapLocal(origin, 212.35, 425.93);
    expect(x).toBeCloseTo(1412.35, 6);
    expect(y).toBeCloseTo(491.57, 6);
  });
});

describe("readMapOrigin", () => {
  it("reads the minimap metadata of the level", () => {
    const root = mkdtempSync(path.join(tmpdir(), "bg3atlas-origin-"));
    const dir = path.join(root, "Mods", "GustavDev", "Levels", "WLD_Main_A", "WorldMap");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      path.join(dir, "MiniMap.lsx"),
      `<save><region id="WorldMapMetaData"><node id="WorldMapMetaData">
<attribute id="WorldHeight" type="float" value="1675" /><attribute id="WorldWidth" type="float" value="1675" />
<attribute id="WorldX" type="float" value="-362.5" /><attribute id="WorldZ" type="float" value="80" />
</node></region></save>`,
    );
    expect(readMapOrigin(root, "WLD_Main_A")).toEqual({ x: -1200, z: 917.5 });
  });
});

describe("luaString", () => {
  it("escapes quotes, backslashes and line breaks", () => {
    expect(luaString('a"b\\c\nd')).toBe('"a\\"b\\\\c\\nd"');
  });
});

describe("pointsLua", () => {
  const lua = pointsLua(
    [
      point({ id: "surface", flags: ["locked", "hidden"], name: 'Odd "name"\\x\nline' }),
      point({ id: "below", submap: "Underdark", floor: 2 }),
    ],
    origin,
  );

  it("is valid Lua", () => {
    expect(() => luaparse.parse(lua, { luaVersion: "5.3" })).not.toThrow();
  });

  it("keeps every point with its submap and floor", () => {
    expect(lua).toMatch(/\{"surface","chest",1412\.35,491\.57,.*,5,nil,nil,0,nil,\d+\}/);
    expect(lua).toMatch(/\{"below","chest",1412\.35,491\.57,.*,0,"Underdark",2,0,nil,\d+\}/);
  });

  it("ends with a closed table", () => {
    expect(lua.trimEnd().endsWith("}")).toBe(true);
  });
});

describe("pointsLua height", () => {
  it("ends each row with the height of the point in whole meters", () => {
    expect(pointsLua([point({ id: "h", pos: { x: 0, y: 17.34, z: 0 } })], origin)).toContain(",0,nil,17}");
  });
});

describe("pointsLua story flag", () => {
  it("writes the story flag as bit 8", () => {
    expect(pointsLua([point({ id: "s", flags: ["story"] })], origin)).toContain(',8,nil,nil,0,nil,');
    expect(pointsLua([point({ id: "s", flags: ["copy"] })], origin)).toContain(',32,nil,nil,0,nil,');
  });
});

describe("pointsLua rarity and loot", () => {
  const lua = pointsLua(
    [
      point({ id: "ring", category: "accessory", rarity: 3 }),
      point({ id: "box", loot: [{ name: 'Sword "A"', nameRu: "Меч", rarity: 2, sure: true }, { name: "Axe", nameRu: "Топор", rarity: 1, sure: false }] }),
    ],
    origin,
  );

  it("writes the rarity code and a loot list of name, Russian name, rarity and sure", () => {
    expect(() => luaparse.parse(lua, { luaVersion: "5.3" })).not.toThrow();
    expect(lua).toContain(",nil,nil,3,nil,");
    expect(lua).toContain(',nil,nil,0,{{"Sword \\"A\\"","Меч",2,true},{"Axe","Топор",1,false}},');
  });
});

describe("pointsLua with overlapping flat floors", () => {
  const subs = [
    { trigger: "k1", building: "Keep", floor: 1, center: [0, 0, 0] as [number, number, number], half: [5000, Infinity, 5000] as [number, number, number], rot: [0, 0, 0, 1] as [number, number, number, number], area: 1e8 },
    { trigger: "k2", building: "Keep", floor: 2, center: [0, 0, 0] as [number, number, number], half: [4000, Infinity, 4000] as [number, number, number], rot: [0, 0, 0, 1] as [number, number, number, number], area: 6.4e7 },
  ];
  const lua = pointsLua([point({ id: "both", submap: "Keep", floor: 2 })], origin, subs);

  it("writes every floor as a list", () => {
    expect(() => luaparse.parse(lua, { luaVersion: "5.3" })).not.toThrow();
    expect(lua).toContain(',"Keep",{1,2},0,nil,');
  });
});

describe("submapsLua", () => {
  const lua = submapsLua([
    { trigger: "u", building: "Underdark", floor: 3, center: [1, 2, 3], half: [4, 5, 6], rot: [0, 0, 0, 1], area: 96 },
    { trigger: "r", building: null, floor: 0, center: [0, 0, 0], half: [10, Infinity, 10], rot: [0, 0.5, 0, 0.8660254], area: 400 },
  ]);

  it("is valid Lua", () => {
    expect(() => luaparse.parse(lua, { luaVersion: "5.3" })).not.toThrow();
  });

  it("writes boxes with building, floor, center, half size, rotation and area", () => {
    expect(lua).toContain('{"Underdark",3,1,2,3,4,5,6,0,0,0,1,96}');
    expect(lua).toContain("{nil,0,0,0,0,10,1000000000,10,0,0.5,0,0.8660254,400}");
  });
});

describe("fightsLua", () => {
  const lua = fightsLua(
    [{ id: "g#0", map: "WLD_Main_A", x: 212.35, y: 0, z: 425.93, radius: 12.5, label: 'Goblin "A" ×2', labelRu: "Гоблин ×2", hostile: true, level: 3, ambush: false, members: ["m1", "m2"], more: 0 }],
    origin,
  );

  it("writes id, local position, radius, labels, flags, level, submap and members", () => {
    expect(() => luaparse.parse(lua, { luaVersion: "5.3" })).not.toThrow();
    expect(lua).toContain('{"g#0",1412.35,491.57,12.5,"Goblin \\"A\\" ×2","Гоблин ×2",true,3,false,nil,nil,{"m1","m2"},0}');
  });
});
