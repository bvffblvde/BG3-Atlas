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

const world = `
BG3Atlas = {}
BG3Atlas.Probe = {
  Get = function(o, k) local ok, r = pcall(function() return o[k] end) if ok then return r end return nil end,
  Pos = function(e) return e.pos end,
  Uuid = function(e) return e.id end,
  Log = function() end,
  Str = tostring,
}
local function within(owner) return { Inventory = { InventoryIsOwned = { Owner = owner } } } end
local function named(h) return { NameKey = { Handle = { Handle = h } } } end
local hero = { id = "hero", PartyMember = {}, pos = { 1, 2, 3 } }
local camp = { id = "camp", CampChest = {}, pos = { 9, 9, 9 } }
local dammon = { id = "dammon", Level = { LevelName = "M" }, pos = { 100, 5, 200 }, DisplayName = named("h1") }
local ptaris = { id = "ptaris", Level = { LevelName = "M" }, pos = { 7, 7, 7 }, OffStage = {}, DisplayName = named("h2") }
local pouch = { id = "pouch", InventoryMember = within(hero) }
local sack = { id = "sack", InventoryMember = within(dammon) }
local things = {
  bagged = { InventoryMember = within(hero) },
  nested = { InventoryMember = within(pouch) },
  stored = { InventoryMember = within(camp) },
  sold = { InventoryMember = within(dammon) },
  deep = { InventoryMember = within(sack) },
  pocket = { InventoryMember = { Inventory = {} } },
  waiting = { InventoryMember = within(ptaris) },
  smith = { ServerCharacter = {}, Level = { LevelName = "M" }, Health = { Hp = 20 }, pos = { 100, 5, 200 } },
  corpse = { ServerCharacter = {}, Level = { LevelName = "M" }, Health = { Hp = 0 }, pos = { 100, 5, 200 } },
  friend = { ServerCharacter = {}, PartyMember = {}, Level = { LevelName = "M" }, Health = { Hp = 9 }, pos = { 1, 1, 1 } },
  handed = { InventoryMember = within(dammon), ServerOwneeHistory = { PreviousOwner = hero } },
  resold = { InventoryMember = within(dammon), ServerOwneeHistory = { PreviousOwner = ptaris } },
  dropped = { Transform = {}, Level = { LevelName = "M" }, pos = { 40, 1, 50 }, ServerOwneeHistory = { PreviousOwner = hero } },
  seller = { ServerCharacter = {}, CanTrade = {}, Level = { LevelName = "M" }, Health = { Hp = 20 }, pos = { 1, 5, 2 } },
  tagged = { ServerCharacter = {}, Trader = {}, Level = { LevelName = "M" }, Health = { Hp = 20 }, pos = { 1, 5, 2 } },
  lying = { Transform = {}, Level = { LevelName = "M" }, pos = { 40, 1, 50 } },
}
Ext = { Entity = { Get = function(id) return things[id] end }, Events = { SessionLoaded = { Subscribe = function() end } }, Timer = { WaitFor = function() end } }
`;

describe("Owner", () => {
  const mine = (id: string) => run(["Shared/Owner.lua"], `tostring(BG3Atlas.Owner.IsOurs(Ext.Entity.Get("${id}")))`, world);

  it("knows the party bags, bags inside bags and the camp chest", () => {
    expect(["bagged", "nested", "stored"].map(mine)).toEqual(["true", "true", "true"]);
  });

  it("does not take the pockets of other people for ours", () => {
    expect(["sold", "deep", "pocket", "waiting", "lying"].map(mine)).toEqual(["false", "false", "false", "false", "false"]);
  });
});

describe("Detect.Check items in inventories", () => {
  const stub = world + `
local found = {}
BG3Atlas.Found = { IsFound = function() return false end, IsBlocked = function() return false end, SetFound = function(id) found[#found + 1] = id end }
BG3Atlas.Points = { SetOffstage = function() return false end }
BG3Atlas.Live = { Entity = function(id) return things[id] end }
`;
  const check = (id: string, cat: string) => run(["Shared/Owner.lua", "Client/Detect.lua"], `(function() BG3Atlas.Detect.Check({ id = "${id}", cat = "${cat}", map = "M", x = 0, y = 0, name = "n" }, true) return table.concat(found, ",") end)()`, stub);

  it("marks what the party carries, barrels included", () => {
    for (const cat of ["key", "book", "container", "chest"]) expect(check("bagged", cat)).toBe("bagged");
    expect(check("stored", "key")).toBe("stored");
  });

  it("leaves a key alone while a stranger nearby still has it", () => {
    for (const id of ["sold", "deep", "pocket", "waiting"]) expect(check(id, "key")).toBe("");
  });
});

describe("Detect.Stepped", () => {
  it("counts a plate only when somebody of the party stands on it", () => {
    const at = (x: number, y: number, z: number) => run(["Client/Detect.lua"], `tostring(BG3Atlas.Detect.Stepped({ 10, 0, 10 }, { { 50, 0, 50 }, { ${x}, ${y}, ${z} } }))`, world);
    expect(at(10.5, 0.2, 10.5)).toBe("true");
    expect(at(12, 0, 10)).toBe("false");
    expect(at(10, 5, 10)).toBe("false");
  });
});

describe("Server Holders", () => {
  const stub = world + `
local sent = {}
local listeners = {}
Ext.RegisterNetListener = function(ch, fn) listeners[ch] = fn end
Ext.ServerNet = { BroadcastMessage = function(ch, payload) sent[#sent + 1] = payload end }
`;
  const ask = (...calls: string[]) => run(["Shared/Owner.lua", "Server/Holders.lua"], `(function() ${calls.map((c) => (c.startsWith("!") ? c.slice(1) : `listeners.BG3Atlas_Holders("BG3Atlas_Holders", "${c}")`)).join(" ")} return table.concat(sent, "/") end)()`, stub);

  it("tells where the holder of an item stands and what the holder is called", () => {
    expect(ask("sold,deep")).toBe("sold|100.0|5.0|200.0|1|h1|M|\ndeep|100.0|5.0|200.0|1|h1|M|");
  });

  it("says when the holder is not in the world yet", () => {
    expect(ask("waiting")).toBe("waiting|7.0|7.0|7.0|0|h2|M|");
  });

  it("stays silent about items of the party, items in the world and junk", () => {
    expect(ask("bagged,nested,stored,lying,nothing", "")).toBe("");
  });

  it("tells where living characters are, not the dead and not the party", () => {
    expect(ask("smith,corpse,friend")).toBe("smith|100.0|5.0|200.0|1||M|");
  });

  it("says that the party already had an item it sold, gave away or dropped", () => {
    expect(ask("handed,resold,dropped")).toBe("handed|100.0|5.0|200.0|1|h1|M|had\nresold|100.0|5.0|200.0|1|h1|M|\ndropped|40.0|1.0|50.0|1||M|had");
  });

  it("says who trades", () => {
    expect(ask("seller,tagged,smith")).toBe("seller|1.0|5.0|2.0|1||M|trade\ntagged|1.0|5.0|2.0|1||M|trade\nsmith|100.0|5.0|200.0|1||M|");
  });

  it("reports an item that left its holder for the ground once", () => {
    expect(ask("sold", "!things.sold = things.lying", "sold", "sold")).toBe("sold|100.0|5.0|200.0|1|h1|M|/sold|40.0|1.0|50.0|1||M|");
  });
});

describe("Client Holders", () => {
  const stub = world + `
things = {}
local log = {}
local ring = { id = "ring", cat = "key", map = "M", x = 5, y = 5, name = "Ring", _keys = {} }
local far = { id = "far", cat = "key", map = "N", x = 5, y = 5, name = "Far" }
local talli = { id = "talli", cat = "trader", map = "M", x = 5, y = 5, name = "Talli" }
local mattis = { id = "mattis", cat = "trader", map = "N", x = 5, y = 5, name = "Mattis", nameRu = "Маттис", flags = 8 }
local orin = { id = "orin", cat = "boss", map = "N", x = 5, y = 5, name = "Orin" }
local known = { ring = ring, far = far, talli = talli, mattis = mattis, orin = orin }
local lists = { key = { ring, far }, chest = { { id = "box", cat = "chest", map = "M" } }, trader = { talli, mattis }, boss = { orin } }
BG3Atlas.Points = {
  Get = function(id) return known[id] end,
  ToLocal = function(map, x, z) return x, z end,
  SetOffstage = function(id, off) local pt = known[id] if (pt.offstage == true) == off then return false end pt.offstage = off return true end,
  ByCategory = function() return { lists.key, lists.chest, lists.trader, lists.boss } end,
  Base = function(id) return id:match("^[^@]+") end,
  Away = function(id, map) return id .. "@" .. map end,
  AddDynamic = function(cat, pt) if known[pt.id] then return false end pt.dynamic = true known[pt.id] = pt lists[cat][#lists[cat] + 1] = pt log[#log + 1] = "add" return true end,
  DropDynamic = function() log[#log + 1] = "drop" end,
}
BG3Atlas.Live = { Entity = function(id) return things[id] end }
BG3Atlas.Panel = { MarkDirty = function() end }
BG3Atlas.Submaps = { Assign = function(map, x, y, z) if y > 20 then return "Tower", 2 end return nil, nil end }
BG3Atlas.Layer = { MovePoint = function(pt) log[#log + 1] = "move" end, RequestRebuild = function() log[#log + 1] = "rebuild" end, ViewsChanged = function() log[#log + 1] = "views" end, PlayerMap = function() return "M" end }
BG3Atlas.World = { Ready = function() return true end }
local marks = {}
BG3Atlas.Found = { IsFound = function(id) return id == "taken" end, SetFound = function(id, on) marks[#marks + 1] = id .. tostring(on) end }
Ext.Loca = { GetTranslatedString = function(h) return h == "h1" and "Dammon" or "" end }
Ext.RegisterNetListener = function() end
Ext.ClientNet = { PostMessageToServer = function(ch, payload) log[#log + 1] = "ask " .. payload end }
`;
  const c = (body: string) => run(["Client/Place.lua", "Client/Movers.lua", "Client/Holders.lua"], `(function() local H = BG3Atlas.Holders ${body} end)()`, stub);
  const spot = `string.format("%s %s %s %s", math.sqrt((ring.x - 100) ^ 2 + (ring.y - 200) ^ 2) < 2 and "near" or "away", tostring(ring.submap), tostring(ring.floor), tostring(ring.holder))`;

  it("puts the icon beside the holder and names the holder", () => {
    expect(c(`H.Handle("ring|100.0|5.0|200.0|1|h1|M|") return ${spot} .. " " .. table.concat(log, ",")`)).toBe("near nil nil Dammon move,rebuild");
  });

  it("does not sit exactly on the holder, whose own icon is there", () => {
    expect(c('H.Handle("ring|100.0|5.0|200.0|1|h1|M|") return tostring(ring.x == 100 and ring.y == 200)')).toBe("false");
  });

  it("changes the floor together with the place", () => {
    expect(c(`H.Handle("ring|100.0|25.0|200.0|1|h1|M|") return ${spot} .. " " .. tostring(ring._keys) .. " " .. table.concat(log, ",")`)).toBe("near Tower 2 Dammon nil move,views,rebuild");
  });

  it("marks what the party had in its hands before, not what strangers passed on", () => {
    expect(c('H.Handle("ring|100.0|5.0|200.0|1|h1|M|") H.Handle("ring|100.0|5.0|200.0|1|h1|M|had") return table.concat(marks, ",") .. tostring(ring.holder)')).toBe("ringtrueDammon");
    expect(c('H.Handle("far|100.0|5.0|200.0|1|h1|M|had") return table.concat(marks, ",")')).toBe("");
  });

  it("takes people who do not trade off the list of traders and brings them back when they start", () => {
    expect(c('H.Handle("talli|1.0|5.0|2.0|1||M|") local a = talli.shut log = {} H.Handle("talli|1.0|5.0|2.0|1||M|trade") return tostring(a) .. tostring(talli.shut) .. log[#log]')).toBe("truefalserebuild");
    expect(c('things.talli = {} H.Handle("talli|1.0|5.0|2.0|1||M|") return tostring(talli.shut) .. talli.x')).toBe("true5");
    expect(c('H.Handle("orin|1.0|5.0|2.0|1||M|") return tostring(orin.shut)')).toBe("nil");
    expect(c('H.Handle("talli|1.0|5.0|2.0|1||M|") H.Reset() return tostring(talli.shut)')).toBe("nil");
  });

  it("does nothing when nothing changed", () => {
    expect(c('H.Handle("ring|100.0|5.0|200.0|1|h1|M|") log = {} H.Handle("ring|101.0|5.0|200.0|1|h1|M|") return table.concat(log, ",")')).toBe("");
  });

  it("hides an item whose holder is not in the world yet and brings it back", () => {
    expect(c('H.Handle("ring|7.0|7.0|7.0|0|h2|M|") local a = ring.offstage H.Handle("ring|100.0|5.0|200.0|1|h1|M|") return tostring(a) .. tostring(ring.offstage)')).toBe("truefalse");
  });

  it("ignores junk and points of other maps", () => {
    expect(c('H.Handle("bad") H.Handle(nil) H.Handle("nope|1.0|1.0|1.0|1|h1|M|") H.Handle("far|100.0|5.0|200.0|1|h1|M|") return far.x .. " " .. table.concat(log, ",")')).toBe("5 ");
  });

  it("puts everything back when another save loads", () => {
    expect(c('H.Handle("ring|100.0|25.0|200.0|0|h1|M|") H.Reset() return ring.x .. "," .. ring.y .. " " .. tostring(ring.submap) .. tostring(ring.floor) .. tostring(ring.holder) .. tostring(ring.offstage)')).toBe("5,5 nilnilnilfalse");
  });

  it("follows a character the client cannot see yet and leaves visible ones to the movers", () => {
    expect(c('H.Handle("talli|100.0|5.0|200.0|1||M|") return talli.x .. "," .. talli.y')).toBe("100.0,200.0");
    expect(c('things.talli = {} H.Handle("talli|100.0|5.0|200.0|1||M|") return talli.x .. "," .. talli.y')).toBe("5,5");
  });

  it("shows a trader who moved here from another act", () => {
    expect(c('H.Handle("mattis|100.0|25.0|200.0|1||M|trade") local pt = known["mattis@M"] return pt.name .. " " .. pt.map .. " " .. pt.x .. " " .. pt.submap .. " " .. pt.flags .. " " .. mattis.map')).toBe("Mattis M 100.0 Tower 0 N");
  });

  it("adds the traveller once and moves the icon afterwards", () => {
    expect(c('H.Handle("mattis|100.0|5.0|200.0|1||M|trade") log = {} H.Handle("mattis|150.0|5.0|200.0|1||M|trade") return known["mattis@M"].x .. " " .. table.concat(log, ",")')).toBe("150.0 move");
  });

  it("does not bring a traveller who sells nothing and hides one who stopped", () => {
    expect(c('H.Handle("mattis|1.0|1.0|1.0|1||M|") return tostring(known["mattis@M"])')).toBe("nil");
    expect(c('H.Handle("mattis|1.0|1.0|1.0|1||M|trade") H.Handle("mattis|1.0|1.0|1.0|1||M|") return tostring(known["mattis@M"].shut)')).toBe("true");
  });

  it("does not bring bosses, people off stage or people of other levels", () => {
    expect(c('H.Handle("orin|1.0|1.0|1.0|1||M|") H.Handle("mattis|1.0|1.0|1.0|0||M|") H.Handle("mattis|1.0|1.0|1.0|1||N|") return table.concat(log, ",")')).toBe("");
  });

  it("asks only for items of the current map that are not found yet", () => {
    expect(c('H.Ask() local first = log[1] H.Ask() return first == "ask M" and log[2] or "no repair first"').replace("ask ", "").split(",").sort()).toEqual(["mattis", "ring", "talli"]);
  });
});

describe("Repair of wrong found marks", () => {
  const ids = { closed: "aaaaaaaa-0000-0000-0000-000000000001", opened: "aaaaaaaa-0000-0000-0000-000000000002", sold: "aaaaaaaa-0000-0000-0000-000000000003", bag: "aaaaaaaa-0000-0000-0000-000000000004", off: "aaaaaaaa-0000-0000-0000-000000000005" };
  const stub = world + `
local sent = {}
local listeners = {}
local saved = { Found = { ["${ids.closed}"] = true, ["${ids.opened}"] = true, ["${ids.sold}"] = true, ["${ids.bag}"] = true, ["${ids.off}"] = false, ["fight:x#0"] = true } }
local shut = { ServerItem = {}, id = "shut" }
local open = { ServerItem = {}, HasOpened = {}, id = "open" }
things["${ids.closed}"] = { ServerItem = {}, InventoryMember = within(shut) }
things["${ids.opened}"] = { ServerItem = {}, InventoryMember = within(open) }
things["${ids.sold}"] = { ServerItem = {}, InventoryMember = within(dammon) }
things["${ids.bag}"] = { ServerItem = {}, InventoryMember = within(hero) }
things["${ids.off}"] = { ServerItem = {}, InventoryMember = within(shut) }
Ext.Vars = { RegisterModVariable = function() end, GetModVariables = function() return saved end }
Ext.IsClient = function() return false end
Ext.IsServer = function() return true end
Ext.RegisterNetListener = function(ch, fn) listeners[ch] = fn end
Ext.ServerNet = { BroadcastMessage = function(ch, payload) sent[#sent + 1] = payload end }
`;
  const fix = (body: string) => run(["Shared/Found.lua", "Shared/Owner.lua", "Server/Holders.lua"], `(function() local go = function(map) listeners.BG3Atlas_Repair("BG3Atlas_Repair", map) end ${body} end)()`, stub);

  it("drops only marks of items in containers nobody has opened", () => {
    expect(fix('go("M") return table.concat(sent, "/")')).toBe(ids.closed);
    expect(fix(`go("M") local f = saved.Found return tostring(f["${ids.closed}"]) .. tostring(f["${ids.opened}"]) .. tostring(f["${ids.sold}"]) .. tostring(f["${ids.bag}"]) .. tostring(f["${ids.off}"]) .. tostring(f["fight:x#0"])`)).toBe("niltruetruetruefalsetrue");
  });

  it("keeps marks of what the party put away itself", () => {
    expect(fix(`things["${ids.closed}"].ServerOwneeHistory = { PreviousOwner = hero } go("M") return tostring(#sent) .. tostring(saved.Found["${ids.closed}"])`)).toBe("0true");
  });

  it("runs once per map, so marks the player sets later stay", () => {
    expect(fix(`go("M") saved.Found["${ids.closed}"] = true go("M") return #sent .. tostring(saved.Found["${ids.closed}"])`)).toBe("1true");
  });
});
