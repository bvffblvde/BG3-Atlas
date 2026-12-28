import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { repoRoot } from "../lib/game.ts";

const fengari = require("fengari");
const { lua, lauxlib, lualib, to_luastring, to_jsstring } = fengari;

const luaDir = path.join(repoRoot, "mod", "BG3Atlas", "Mods", "BG3Atlas", "ScriptExtender", "Lua");

function run(files: string[], expr: string, prelude: string): string {
  const L = lauxlib.luaL_newstate();
  lualib.luaL_openlibs(L);
  const source = prelude + "\n" + files.map((f) => readFileSync(path.join(luaDir, f), "utf8")).join("\n") + `\nreturn ${expr}`;
  if (lauxlib.luaL_loadstring(L, to_luastring(source)) !== lua.LUA_OK || lua.lua_pcall(L, 0, 1, 0) !== lua.LUA_OK) {
    throw new Error(to_jsstring(lua.lua_tostring(L, -1)));
  }
  return to_jsstring(lua.lua_tostring(L, -1));
}

const probe = `
BG3Atlas = {}
BG3Atlas.Probe = {
  Get = function(o, k) local ok, r = pcall(function() return o[k] end) if ok then return r end return nil end,
  Pos = function(e) return e.pos end,
  Uuid = function(e) return e.id end,
  Log = function() end,
  Str = tostring,
}
local listeners, sent = {}, {}
`;

const server = `${probe}
local function body(id, over)
  local e = { id = id, ServerCharacter = {}, Level = { LevelName = "M" }, Health = { Hp = 0 }, pos = { 1, 2, 3 }, DisplayName = { NameKey = { Handle = { Handle = "h" .. id } } }, InventoryOwner = { PrimaryInventory = { InventoryContainer = { Items = { {} } } } } }
  for k, v in pairs(over or {}) do e[k] = v end
  return e
end
local world = {
  HasOpened = { { id = "chest" }, { id = "copy" }, {} },
  ServerCharacter = {
    body("bear"), body("alive", { Health = { Hp = 5 } }), body("looted", { InventoryOwner = { PrimaryInventory = { InventoryContainer = { Items = {} } } } }),
    body("friend", { PartyMember = {} }), body("pet", { IsSummon = {} }), body("other", { Level = { LevelName = "N" } }), body("later", { OffStage = {} }),
  },
}
Ext = {
  Entity = { GetAllEntitiesWithComponent = function(c) walks = (walks or 0) + 1 return world[c] or {} end, Get = function(id) return direct and direct[id] or nil end },
  RegisterNetListener = function(c, fn) listeners[c] = fn end,
  Timer = { MonotonicTime = function() return 0 end, WaitFor = function(_, fn) waits = (waits or 0) + 1 if held then held[#held + 1] = fn else fn() end end },
  Events = { SessionLoaded = { Subscribe = function() end } },
  ServerNet = { BroadcastMessage = function(c, text) sent[#sent + 1] = text end },
}
BG3Atlas.Events = { Original = function(id) if id == "copy" then return "original" end return nil end }
`;

describe("Server Known", () => {
  it("tells the client what was opened, copies under their first id too, and who lies dead with loot", () => {
    expect(run(["Server/Known.lua"], '(function() listeners.BG3Atlas_Known("", "M") return table.concat(sent, ";") end)()', server)).toBe("opened\nchest\ncopy\noriginal;bodies\nbear||1.0|2.0|3.0|hbear");
  });

  it("sends long lists in parts", () => {
    expect(run(["Server/Known.lua"], '(function() BG3Atlas.Known.Batch = 2 listeners.BG3Atlas_Known("", "M") return #sent end)()', server)).toBe("3");
  });

  it("names only objects that are in the world neither under their own id nor under a new one", () => {
    const objects = 'world.ServerItem = { { id = "here" }, { id = "renamed", OriginalTemplate = { OriginalTemplate = "placed" } }, { id = "x", GameObjectVisual = { RootTemplateId = "drawn" } } }';
    expect(run(["Server/Known.lua"], `(function() ${objects} listeners.BG3Atlas_Gone("", "here\\nplaced\\ndrawn\\ntaken\\nbear") return table.concat(sent, ";") end)()`, server)).toBe("gone\ntaken");
  });

  it("walks the world in parts, once for questions that come meanwhile", () => {
    const steps = 'world.ServerItem = { { id = "a" }, { id = "b" }, { id = "c" } } world.ServerCharacter = {} BG3Atlas.Known.Chunk = 1 held = {} listeners.BG3Atlas_Gone("", "a\\nx") listeners.BG3Atlas_Gone("", "c\\ny") local early = #sent while #held > 0 do table.remove(held, 1)() end';
    expect(run(["Server/Known.lua"], `(function() ${steps} return early .. ";" .. table.concat(sent, ";") .. ";" .. walks .. ";" .. waits end)()`, server)).toBe("0;gone\nx\ny;2;2");
  });

  it("does not walk the world for objects it can find at once", () => {
    expect(run(["Server/Known.lua"], '(function() direct = { here = {} } listeners.BG3Atlas_Gone("", "here") return #sent .. ";" .. tostring(walks) end)()', server)).toBe("0;nil");
  });

  it("keeps quiet when the objects cannot be read any more", () => {
    expect(run(["Server/Known.lua"], '(function() world.ServerItem = { {}, {}, {} } world.ServerCharacter = {} listeners.BG3Atlas_Gone("", "taken") return #sent end)()', server)).toBe("0");
  });

  it("does not answer an empty question", () => {
    expect(run(["Server/Known.lua"], '(function() listeners.BG3Atlas_Known("", "") return #sent end)()', server)).toBe("0");
  });
});

const client = `${probe}
local cats = { chest = "chest", door = "locked_door", key = "key", static = "remains", ["cave@M"] = "hidden_stash", old = "chest", blocked = "chest" }
local found, placed, map, ready = { old = true }, {}, "M", true
local subscribed, timer = nil, nil
BG3Atlas.Points = { CategoryOf = function(id) return cats[id] end, Has = function(id) return cats[id] ~= nil end, Away = function(id, m) return id .. "@" .. m end, HasMap = function() return true end }
BG3Atlas.Found = { IsFound = function(id) return found[id] == true end, IsBlocked = function(id) return id == "blocked" end, SetFound = function(id) found[id] = true placed[#placed + 1] = id end, Hold = function() placed[#placed + 1] = "(" end, Flush = function() placed[#placed + 1] = ")" end }
local lost = {}
BG3Atlas.Detect = { Suspects = function() local l = lost lost = {} return l end }
BG3Atlas.ClientEvents = { Marks = { open = { chest = true, locked_door = true, remains = true, hidden_stash = true } } }
BG3Atlas.Corpses = { Place = function(m, id, x, y, z, name) placed[#placed + 1] = table.concat({ m, id, x, y, z, tostring(name) }, " ") return true end }
BG3Atlas.Layer = { PlayerMap = function() return map end, RequestRebuild = function() end }
BG3Atlas.Panel = { MarkDirty = function() end }
BG3Atlas.World = { Ready = function() return ready end }
Ext = {
  RegisterNetListener = function(c, fn) listeners[c] = fn end,
  ClientNet = { PostMessageToServer = function(c, text) sent[#sent + 1] = text end },
  Loca = { GetTranslatedString = function(h) return h == "h1" and "Owlbear" or "" end },
  Events = { SessionLoaded = { Subscribe = function(_, fn) subscribed = fn end } },
  Timer = { WaitFor = function(_, fn) timer = fn end },
}
`;

describe("Client Known", () => {
  const handle = (payload: string) => run(["Client/Known.lua"], `(function() listeners.BG3Atlas_Known("", ${JSON.stringify(payload)}) return table.concat(placed, ",") end)()`, client);

  it("marks places opened before in one go and leaves found, cleared and other points alone", () => {
    expect(handle("opened\nchest\ndoor\nkey\nold\nblocked\ncave\nnowhere")).toBe("(,chest,door,cave@M,)");
  });

  it("adds bodies far away unless the map already has them", () => {
    expect(handle("bodies\nbear||1.0|-2.5|3.0|h1\nstatic||1|2|3|h1\ncopy|static|1|2|3|h1\nnameless||1|2|3|")).toBe("(,M bear 1.0 -2.5 3.0 Owlbear,M nameless 1 2 3 nil,)");
  });

  it("marks what the server cannot find either", () => {
    expect(handle("gone\nkey\nchest\nold\nblocked\nnowhere")).toBe("(,key,chest,)");
    expect(handle("other\nkey")).toBe("");
  });

  it("asks the server about missing objects after the first question", () => {
    expect(run(["Client/Known.lua"], '(function() lost = { "a", "b" } subscribed() timer() timer() timer() return table.concat(sent, ";") end)()', client)).toBe("M;a\nb");
  });

  it("asks once per map and again after a load", () => {
    const steps = 'subscribed() timer() timer() map = "N" timer() ready = false map = "O" timer() ready = true subscribed() timer()';
    expect(run(["Client/Known.lua"], `(function() ${steps} return table.concat(sent, ",") end)()`, client)).toBe("M,N,O");
  });
});
