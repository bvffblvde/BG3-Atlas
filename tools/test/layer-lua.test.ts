import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { repoRoot } from "../lib/game.ts";

const fengari = require("fengari");
const { lua, lauxlib, lualib, to_luastring, to_jsstring } = fengari;
const luaDir = path.join(repoRoot, "mod", "BG3Atlas", "Mods", "BG3Atlas", "ScriptExtender", "Lua");
const source = (f: string) => readFileSync(path.join(luaDir, f), "utf8");

const engine = `
now, epoch, cost, made, printed, waiting = 0, 0, 0, {}, {}, nil
local raws = setmetatable({}, { __mode = "k" })
local wrap
local function unwrap(v) return type(v) == "table" and raws[v] or v end
wrap = function(raw)
    if type(raw) ~= "table" or not raw.isObject then return raw end
    local born, proxy = epoch, {}
    local function alive() if born ~= epoch then error("lifetime has expired") end end
    raws[proxy] = raw
    return setmetatable(proxy, {
        __index = function(_, k)
            alive()
            if k == "VisualChildrenCount" then return #(raw.nodes or {}) end
            if k == "VisualChild" then return function(_, i) return wrap(raw.nodes[i]) end end
            if k == "Find" then return function() return wrap(raw.nodes[1]) end end
            if raw.items then return wrap(raw.items[k]) end
            return wrap(raw[k])
        end,
        __newindex = function(_, k, v)
            alive()
            if raw.items and v == nil then table.remove(raw.items, k) elseif raw.items then raw.items[k] = unwrap(v) else raw[k] = unwrap(v) end
        end,
        __len = function() alive() return #raw.items end,
    })
end
local types = {}
function node(kind, name, nodes, more)
    local n = more or {}
    n.isObject, n.Type, n.Name, n.nodes = true, kind, name, nodes
    return n
end
root = node("Root", "Root", {})
Ext = {
    IsServer = function() return false end,
    Utils = { Print = function(s) printed[#printed + 1] = s end },
    Timer = { MonotonicTime = function() return now end, WaitForRealtime = function(_, fn) waiting = fn end },
    Entity = { GetAllEntitiesWithComponent = function() return { { ClientCharacter = {}, Transform = { Transform = { Translate = { 1, 2, 3 } } }, Level = { LevelName = "M" } } } end },
    Events = { SessionLoaded = { Subscribe = function() end } },
    RegisterConsoleCommand = function() end,
    UI = {
        RegisterType = function(name, props) types[name] = props end,
        GetRoot = function() return wrap(root) end,
        Defer = function(fn) epoch = epoch + 1 fn() epoch = epoch + 1 end,
        Instantiate = function(name)
            now = now + cost
            made[name] = (made[name] or 0) + 1
            local raw = { isObject = true, Type = name }
            for k, p in pairs(types[name]) do if p.Type == "Collection" then raw[k] = { isObject = true, items = {} } end end
            return wrap(raw)
        end,
    },
}
function tick(n)
    for _ = 1, n or 1 do
        now = now + 250
        epoch = epoch + 1
        waiting()
    end
end
function printedLike(s)
    local n = 0
    for _, line in ipairs(printed) do if line:find(s, 1, true) then n = n + 1 end end
    return n
end
`;

const world = `
off, found, size, hide, points, foundVersion, area = {}, {}, 1, false, {}, 0, nil
local cats = { "chest", "trader", "book" }
for _, c in ipairs(cats) do points[c] = {} end
function add(cat, id, x, y)
    local pt = { id = id, x = x, y = y, name = id, map = "M", cat = cat }
    points[cat][#points[cat] + 1] = pt
    return pt
end
BG3Atlas.Points = {
    Categories = cats,
    ByCategory = function() return points end,
    Get = function(id) for _, l in pairs(points) do for _, p in ipairs(l) do if p.id == id then return p end end end end,
    IconUri = function() return "icon" end,
    ImageUri = function(n) return n end,
    ToLocal = function(_, x, y) return x, y end,
    ToWorld = function(_, x, y) return x, y end,
}
BG3Atlas.Settings = {
    Language = function() return "en" end, PanelSize = function() return size end, PanelScale = function(s) return s end,
    IsEnabled = function(c) return not off[c] end, ShowFound = function() return true end, ShowNotFound = function() return true end, ShowFights = function() return true end,
    HideLegend = function() return hide end, FogOnly = function() return false end, MapStyle = function() return 1 end, StyleOpacity = function() return 0 end,
    FogMasked = function() return false end, FogLook = function() return 1 end,
}
BG3Atlas.Submaps = {
    Keys = function() return { "all" } end, Assign = function() return nil, nil end, View = function() return { key = "all", boxes = {} } end, Known = function() return true end,
    InArea = function(a, x) return not a or x < a.x end, SameArea = function(a, b) return a == b end, Sees = function() return true end, AreaBox = function() return nil end,
}
BG3Atlas.Found = { IsFound = function(id) return found[id] == true end, Version = function() return foundVersion end, Prime = function() end }
BG3Atlas.Movers = { IsAlly = function(pt) return pt.ally == true end }
BG3Atlas.Search = { Version = function() return 0 end, Show = function() return {} end }
BG3Atlas.Fog = { Mask = function() return false end }
BG3Atlas.World = { Ready = function() return true end }
BG3Atlas.Label = { MinHeight = 3, Build = function(pt) return pt.name end }
BG3Atlas.Locale = { Text = function() return {} end }
BG3Atlas.Panel = { Reset = function() end, Update = function() return true end, MarkDirty = function() end, SetCursorInfo = function() return true end }
layers = {}
function widget(name)
    local inside = {}
    for _, c in ipairs(cats) do
        inside[#inside + 1] = node("Items", "BG3A_Cat_" .. c, {})
        inside[#inside + 1] = node("Items", "BG3A_Found_" .. c, {})
    end
    local layer = node("Grid", "BG3A_Layer", inside)
    layers[name] = layer
    local data = { isObject = true, WorldSize = { 100, 100 } }
    local map = node("ls.LSWorldMap", "Map", { node("Image", "MapImage", {}, { DataContext = data, ActualWidth = 100, ActualHeight = 100 }), layer }, { MapScale = 1, MapPos = { 0, 0 }, ActualWidth = 100, ActualHeight = 100, MouseWorldCoordinates = { mx or 900, my or 900 } })
    return node("ls.UIWidget", name, { node("Grid", "Frame", { map, node("Grid", "Legend", {}) }) }, { PlayerId = 1 })
end
function show(...)
    local list = {}
    for _, name in ipairs({ ... }) do list[#list + 1] = widget(name) end
    root.nodes = { node("Grid", "ContentRoot", list) }
end
function icons(cat, name, prefix)
    local out = {}
    local dc = layers[name or "Minimap"].DataContext
    for _, p in ipairs(dc and dc[(prefix or "Cat_") .. cat].items or {}) do out[#out + 1] = p.PointId .. "@" .. p.PosX end
    table.sort(out)
    return table.concat(out, " ")
end
function icon(id, name)
    for _, c in pairs(layers[name or "Minimap"].DataContext) do
        for _, p in ipairs(type(c) == "table" and c.items or {}) do if p.PointId == id then return p end end
    end
end
function part(name, widgetName)
    for _, n in ipairs(layers[widgetName or "Minimap"].nodes) do if n.Name == name then return n end end
end
`;

function run(body: string): string {
  const L = lauxlib.luaL_newstate();
  lualib.luaL_openlibs(L);
  const code = [engine, source("Shared/Probe.lua"), source("Client/Guard.lua"), world, `(function() ${source("Client/Layer.lua")} end)()`, `Layer = BG3Atlas.Layer`, body].join("\n");
  if (lauxlib.luaL_loadstring(L, to_luastring(code)) !== lua.LUA_OK || lua.lua_pcall(L, 0, 1, 0) !== lua.LUA_OK) throw new Error(to_jsstring(lua.lua_tostring(L, -1)));
  return to_jsstring(lua.lua_tostring(L, -1));
}

const start = `
local a, b = add("chest", "a", 10, 10), add("chest", "b", 20, 20)
local t = add("trader", "t", 30, 30)
show("Minimap") Layer.Start() tick(3)
`;

describe("map layer", () => {
  it("fills the map with the icons of the current map", () => {
    expect(run(`${start} return icons("chest") .. "|" .. icons("trader") .. "|" .. made.BG3A_Layer`)).toBe("a@10 b@20|t@30|1");
  });

  it("takes one icon away and adds one without building the others again", () => {
    expect(run(`${start} local before = made.BG3A_Point a.offstage = true add("chest", "c", 40, 40) Layer.RequestRebuild() tick(200)
return icons("chest") .. "|" .. made.BG3A_Layer .. "|" .. (made.BG3A_Point - before)`)).toBe("b@20 c@40|1|1");
  });

  it("drops the icon of a point that is no longer known", () => {
    expect(run(`${start} table.remove(points.chest, 1) Layer.RequestRebuild() tick(200) return icons("chest")`)).toBe("b@20");
  });

  it("hides a companion soon without building the layer again", () => {
    expect(run(`${start} t.ally = true Layer.Recheck() tick(1) return icons("trader") .. "|" .. made.BG3A_Layer`)).toBe("|1");
  });

  it("moves an icon that was made many ticks ago", () => {
    expect(run(`${start} t.x = 55 Layer.MovePoint(t) tick(1) return icons("trader") .. "|" .. printedLike("cannot set") .. "|" .. made.BG3A_Point`)).toBe("t@55|0|3");
  });

  it("moves the icon of a found point too", () => {
    expect(run(`${start} found.t = true foundVersion = 1 tick(1) t.x = 56 Layer.MovePoint(t) tick(1) return icons("trader") .. "|" .. icons("trader", nil, "Found_")`)).toBe("|t@56");
  });

  it("refreshes the label under the mouse on icons made many ticks ago", () => {
    expect(run(`mx, my = 10, 10 local a = add("chest", "a", 10, 10) show("JournalMap") Layer.Start() tick(3) a.name = "new" tick(1)
return icon("a", "JournalMap").Label .. "|" .. printedLike("cannot set")`)).toBe("new|0");
  });

  it("changes the label size in place", () => {
    expect(run(`${start} local was = icon("a").LabelSize size = 2 tick(1) return (icon("a").LabelSize / was) .. "|" .. made.BG3A_Layer`)).toBe("2.0|1");
  });

  it("spreads a big first build over several ticks", () => {
    const [first, last, layers] = run(`for _, c in ipairs({ "chest", "trader", "book" }) do for i = 1, 60 do add(c, c .. i, i, i) end end
cost = 1 show("Minimap") Layer.Start() local first = made.BG3A_Point tick(8) return first .. "|" .. made.BG3A_Point .. "|" .. made.BG3A_Layer`).split("|").map(Number);
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(180);
    expect(last).toBe(180);
    expect(layers).toBe(1);
  });

  it("shares one model between the minimap and the journal", () => {
    expect(run(`${start} local kept = layers.Minimap show("Minimap", "JournalMap") tick(6) return icons("chest") .. "|" .. icons("chest", "JournalMap") .. "|" .. tostring(layers.Minimap.DataContext == layers.JournalMap.DataContext)`)).toBe("a@10 b@20|a@10 b@20|true");
  });

  it("hides and shows categories on the next tick", () => {
    expect(run(`${start} off.chest = true tick(1) local hidden = part("BG3A_Cat_chest").Visibility off.chest = nil tick(1) return hidden .. "|" .. part("BG3A_Cat_chest").Visibility`)).toBe("Collapsed|Visible");
  });

  it("hides and shows the legend of the journal", () => {
    expect(run(`local function legend() return root.nodes[1].nodes[1].nodes[1].nodes[2].Opacity end
show("JournalMap") Layer.Start() tick(3) local a = legend() hide = true tick(1) local b = legend() hide = false tick(1) return tostring(a) .. "|" .. b .. "|" .. legend()`)).toBe("nil|0.0|1.0");
  });
});
