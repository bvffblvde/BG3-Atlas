import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { repoRoot } from "../lib/game.ts";

const fengari = require("fengari");
const { lua, lauxlib, lualib, to_luastring, to_jsstring } = fengari;

const luaDir = path.join(repoRoot, "mod", "BG3Atlas", "Mods", "BG3Atlas", "ScriptExtender", "Lua");

function run(file: string, body: string, prelude: string): string {
  const L = lauxlib.luaL_newstate();
  lualib.luaL_openlibs(L);
  const source = `${prelude}\n${readFileSync(path.join(luaDir, file), "utf8")}\nreturn (function() ${body} end)()`;
  if (lauxlib.luaL_loadstring(L, to_luastring(source)) !== lua.LUA_OK || lua.lua_pcall(L, 0, 1, 0) !== lua.LUA_OK) {
    throw new Error(to_jsstring(lua.lua_tostring(L, -1)));
  }
  return to_jsstring(lua.lua_tostring(L, -1));
}

const server = `
local here = { Transform = {} }
local vars = {}
clock = 0
things = {
  alive = { id = "alive", Health = { Hp = 9 }, Level = { LevelName = "M" }, pos = { 1100, 0, 1900 } },
  corpse = { id = "corpse", Health = { Hp = 0 }, Level = { LevelName = "M" }, pos = { 1100, 0, 1900 } },
  gone = { id = "gone", Health = { Hp = 9 }, Level = { LevelName = "M" }, pos = { 1900, 0, 1900 } },
  camp = { id = "camp", Health = { Hp = 9 }, Level = { LevelName = "C" }, pos = { 1100, 0, 1900 } },
  actor = { id = "actor", Health = { Hp = 9 }, OffStage = {}, Level = { LevelName = "M" }, pos = { 1100, 0, 1900 } },
  friend = { id = "friend", Health = { Hp = 9 }, PartyMember = {}, Level = { LevelName = "M" }, pos = { 1100, 0, 1900 } },
  copy = { id = "copy", OriginalTemplate = { OriginalTemplate = "nested" }, Health = { Hp = 0 }, Level = { LevelName = "M" }, pos = { 1100, 0, 1900 } },
}
rows = {
  { "f1", 100, 100, 20, "", "", true, 1, false, nil, nil, { "alive", "corpse" }, 0 },
  { "f2", 100, 100, 20, "", "", true, 1, false, nil, nil, { "corpse", "gone" }, 0 },
  { "f3", 100, 100, 20, "", "", true, 1, false, nil, nil, { "actor" }, 0 },
  { "f4", 100, 100, 20, "", "", true, 1, false, nil, nil, { "nobody" }, 0 },
}
BG3Atlas = { Found = { ModUuid = "u" }, Probe = {
  Get = function(o, k) return o[k] end, Pos = function(e) return e.pos end, Uuid = function(e) return e.id end, Log = function() end, Str = tostring } }
Ext = {
  Require = function(p) if p == "Client/Data/Maps.lua" then return { { "M", 1000, 2000 } } end return rows end,
  Vars = { RegisterModVariable = function() end, GetModVariables = function() return vars end },
  Entity = { Get = function(id) return things[id] end, GetAllEntitiesWithComponent = function() scans = (scans or 0) + 1 return { things.copy } end },
  Timer = { MonotonicTime = function() return clock end },
  RegisterNetListener = function() end,
  Events = { SessionLoaded = { Subscribe = function() end } },
}
`;

describe("ServerFights.Member", () => {
  const member = (id: string) => run("Server/Fights.lua", `return BG3Atlas.ServerFights.Member("${id}", "M", 1100, 1900, 60)`, server);

  it("tells where a member of a fight is", () => {
    expect(["alive", "corpse", "gone", "camp", "actor", "friend", "nobody"].map(member)).toEqual(["here", "dead", "left", "left", "off", "joined", "unknown"]);
  });

  it("finds characters of nested templates by their origin and does not scan the level every time", () => {
    expect(member("nested")).toBe("dead");
    expect(run("Server/Fights.lua", 'local F = BG3Atlas.ServerFights F.Member("nobody", "M", 0, 0, 1) F.Member("nobody", "M", 0, 0, 1) clock = 70000 F.Member("nobody", "M", 0, 0, 1) return tostring(scans)', server)).toBe("2");
  });
});

describe("ServerFights.State", () => {
  const state = (members: string[], seen = false) =>
    run("Server/Fights.lua", `return BG3Atlas.ServerFights.State({ ${members.map((m) => `"${m}"`).join(", ")} }, ${seen})`, server);

  it("keeps a fight while anyone is there", () => {
    expect(state(["here", "dead", "off"])).toBe("here");
  });

  it("ends a fight when everyone is dead, away or on our side", () => {
    expect(state(["dead", "dead"])).toBe("over");
    expect(state(["dead", "left", "joined"])).toBe("over");
    expect(state(["dead", "unknown"])).toBe("over");
  });

  it("tells a fight that has not come yet from one the story took away", () => {
    expect(state(["off", "off"])).toBe("later");
    expect(state(["off", "off"], true)).toBe("over");
    expect(state(["off", "dead"])).toBe("over");
  });

  it("does not judge a fight it knows nothing about", () => {
    expect(state(["unknown"])).toBe("unknown");
  });
});

describe("ServerFights.Check", () => {
  it("reads its data while the mod loads, the extender refuses it later", () => {
    expect(run("Server/Fights.lua", 'Ext.Require = nil return BG3Atlas.ServerFights.Check("M")', server)).toBe("M|over:f2,later:f3");
  });

  it("lists only finished and future fights and remembers the ones seen", () => {
    expect(run("Server/Fights.lua", 'return BG3Atlas.ServerFights.Check("M")', server)).toBe("M|over:f2,later:f3");
    const later = 'local F = BG3Atlas.ServerFights things.actor.OffStage = nil F.Check("M") things.actor.OffStage = {} return F.Check("M")';
    expect(run("Server/Fights.lua", later, server)).toBe("M|over:f2,over:f3");
    expect(run("Server/Fights.lua", 'return "[" .. BG3Atlas.ServerFights.Check("X") .. "]"', server)).toBe("[]");
  });
});

const client = `
rebuilt = 0
BG3Atlas = { Names = { Lines = function(en) return en end }, Points = { Maps = { "M" } }, Probe = { Log = function() end, Str = tostring },
  Layer = { PlayerMap = function() return "M" end, RequestRebuild = function() rebuilt = rebuilt + 1 end } }
Ext = { Require = function() return { { "f1", 1, 1, 9, "Gnoll", "Гнолл" }, { "f2", 1, 1, 9, "Gnoll", "Гнолл" } } end,
  RegisterNetListener = function() end, Events = { SessionLoaded = { Subscribe = function() end } } }
`;

describe("Fights.Handle", () => {
  it("hides finished fights, pales future ones and redraws only on a change", () => {
    const body = `local F = BG3Atlas.Fights local a, b = F.ForMap("M")[1], F.ForMap("M")[2]
      F.Handle("M|over:f1,later:f2") F.Handle("M|over:f1,later:f2") F.Handle("X|")
      return table.concat({ tostring(F.Over(a)), tostring(F.Over(b)), F.Shade(a), F.Shade(b), rebuilt }, " ")`;
    expect(run("Client/Fights.lua", body, client)).toBe("true false 1.0 0.45 1");
  });

  it("says that a future fight comes with the story", () => {
    const body = 'local F = BG3Atlas.Fights F.Handle("M|later:f2") return F.Label(F.ForMap("M")[2], { fightTitle = "Fight", flagAppears = "appears" }, "en")';
    expect(run("Client/Fights.lua", body, client)).toBe("Fight (appears)\nGnoll");
  });
});
