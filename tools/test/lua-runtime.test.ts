import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { repoRoot } from "../lib/game.ts";

const fengari = require("fengari");
const { lua, lauxlib, lualib, to_luastring, to_jsstring } = fengari;

const luaDir = path.join(repoRoot, "mod", "BG3Atlas", "Mods", "BG3Atlas", "ScriptExtender", "Lua", "Client");

const stubs = `
BG3Atlas = { Points = { ByCategory = function() return {} end, Base = function(id) return id end }, Settings = { Language = function() return "ru" end }, Live = { Entity = function(id) return Ext.Entity.Get(id) end, Point = function(id) return id end } }
Ext = { Require = function() return {} end, Loca = { GetTranslatedString = function() return "" end }, Json = { Parse = function() error("bad json") end }, IO = {} }
`;

function run(files: string[], expr: string, prelude = ""): string {
  const L = lauxlib.luaL_newstate();
  lualib.luaL_openlibs(L);
  const source = stubs + prelude + "\n" + files.map((f) => readFileSync(path.join(luaDir, f), "utf8")).join("\n") + `\nreturn ${expr}`;
  if (lauxlib.luaL_loadstring(L, to_luastring(source)) !== lua.LUA_OK || lua.lua_pcall(L, 0, 1, 0) !== lua.LUA_OK) {
    throw new Error(to_jsstring(lua.lua_tostring(L, -1)));
  }
  return to_jsstring(lua.lua_tostring(L, -1));
}

describe("Search.Lower", () => {
  it("lowercases latin and cyrillic including Ё", () => {
    expect(run(["Names.lua", "Search.lua"], 'Search.Lower("Everburn ЁЛКА Привет АЯ")')).toBe("everburn ёлка привет ая");
  });

  it("leaves lowercase text unchanged", () => {
    expect(run(["Names.lua", "Search.lua"], 'Search.Lower("сундук ёж")')).toBe("сундук ёж");
  });
});

describe("Search.Show", () => {
  const points = 'BG3Atlas.Points.ByCategory = function() return { key = { { name = "Rusty Key", map = "A" }, { name = "Iron Key", map = "B" }, { name = "Key", map = "B" }, { name = "Book", map = "B" } } } end Search.Set("key")';
  const show = (map: string, more = "") => run(["Names.lua", "Search.lua"], `(function() ${points} ${more} local r = Search.Show(function(pt) return pt.map == "${map}" end) return #r .. " " .. Search.Hint() end)()`, 'BG3Atlas.Locale = { Text = function() return { searchHint = "search", searchNone = "none" } end }\n');

  it("finds and counts only what is on the open map", () => {
    expect(show("A")).toBe("1 1");
    expect(show("B")).toBe("2 2");
    expect(show("C")).toBe("0 none");
  });

  it("tells when there is more than it can show", () => {
    expect(show("B", "Search.MaxResults = 1")).toBe("1 1/2");
  });
});

describe("Search.Fold", () => {
  it("knows the letters of the other languages of the game", () => {
    expect(run(["Names.lua", "Search.lua"], 'Search.Fold("ŻÓŁĆ Łuk Ęą ŞİĞ ılık Größe Œuvre")')).toBe("zolc luk ea sig ilik grosse oeuvre");
    expect(run(["Names.lua", "Search.lua"], 'Search.Fold("ЇЖАК Єдиний ІСКРА Ґанок")')).toBe("їжак єдиний іскра ганок");
    expect(run(["Names.lua", "Search.lua"], 'Search.Fold("木箱 상자 宝箱")')).toBe("木箱 상자 宝箱");
  });

  it("drops latin diacritics and folds yo for matching", () => {
    expect(run(["Names.lua", "Search.lua"], 'Search.Fold("Chá AÇÃO Élan ÜBER Ёлка")')).toBe("cha acao elan uber елка");
  });
});

const localeCodes = readdirSync(path.join(luaDir, "Locale")).map((f) => f.replace(".lua", ""));
const localeFiles = ["Locale.lua", ...localeCodes.map((c) => `Locale/${c}.lua`)];

describe("Fog button", () => {
  it("names the current state like the other buttons in every language", () => {
    for (const lang of localeCodes) {
      const text = (key: string) => run(localeFiles, `BG3Atlas.Locale.Text("${lang}").${key}`);
      const [explored, everywhere] = [text("fogOn"), text("fogOff")];
      const colon = /: |：/;
      expect(explored).toMatch(colon);
      expect(everywhere).toMatch(colon);
      expect(explored.split(colon)[0]).toBe(everywhere.split(colon)[0]);
      expect(explored).not.toBe(everywhere);
    }
    expect(run(localeFiles, 'BG3Atlas.Locale.Text("en").fogOn')).toBe("Icons: explored only");
    expect(run(localeFiles, 'BG3Atlas.Locale.Text("en").fogOff')).toBe("Icons: everywhere");
  });
});

describe("Locale", () => {
  it("detects the game language from the probe string", () => {
    expect(run(localeFiles, 'BG3Atlas.Locale.Detect("Рунные круги")')).toBe("ru");
    expect(run(localeFiles, 'BG3Atlas.Locale.Detect("Waypoint")')).toBe("en");
    expect(run(localeFiles, 'BG3Atlas.Locale.Detect("Wegpunkt")')).toBe("en");
    expect(run(localeFiles, "BG3Atlas.Locale.Detect(nil)")).toBe("en");
  });

  it("ignores letter case and surrounding spaces in the probe string", () => {
    expect(run(localeFiles, 'BG3Atlas.Locale.Detect("Pontos de rota")')).toBe("pt-BR");
    expect(run(localeFiles, 'BG3Atlas.Locale.Detect("Pontos de Rota")')).toBe("pt-BR");
    expect(run(localeFiles, 'BG3Atlas.Locale.Detect(" PONTOS DE ROTA ")')).toBe("pt-BR");
  });

  it("has every language the game offers and loads each file", () => {
    const names = ["English", "Russian", "Ukrainian", "German", "French", "Italian", "Spanish", "LatinSpanish", "BrazilianPortuguese", "Polish", "Turkish", "Japanese", "Korean", "Chinese", "ChineseTraditional"];
    const codes = names.map((n) => run(localeFiles, `tostring(BG3Atlas.Locale.FromGame('<attribute id="MapKey" value="Language" type="22" />\\n<attribute id="Value" value="${n}" type="20" />'))`));
    expect(codes).toEqual(["en", "ru", "uk", "de", "fr", "it", "es", "es-419", "pt-BR", "pl", "tr", "ja", "ko", "zh-CN", "zh-TW"]);
    expect([...codes].sort()).toEqual([...localeCodes].sort());
    expect(run(localeFiles, 'table.concat(BG3Atlas.Locale.Codes, ",")').split(",").sort()).toEqual([...localeCodes].sort());
  });

  it("does not guess a language from a settings file it cannot read", () => {
    expect(run(localeFiles, `tostring(BG3Atlas.Locale.FromGame('<attribute id="Value" value="Klingon" type="20" />'))`)).toBe("nil");
    expect(run(localeFiles, 'tostring(BG3Atlas.Locale.FromGame(nil)) .. tostring(BG3Atlas.Locale.FromGame(""))')).toBe("nilnil");
  });

  it("keeps the number placeholders and short button texts in every language", () => {
    for (const code of localeCodes) {
      const pairs = run(localeFiles, `(function() local out = {} for k, v in pairs(BG3Atlas.Locale.Raw()["${code}"]) do out[#out + 1] = k .. "=" .. v end return table.concat(out, "\\n") end)()`).split("\n");
      const text = new Map(pairs.map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
      for (const [k, v] of text) {
        expect((v.match(/%/g) ?? []).length, `${code} ${k}`).toBe(["above", "below", "fightMore"].includes(k) ? 1 : 0);
        expect(v, `${code} ${k}`).not.toMatch(/[\u2013\u2014]/);
        if (/^(found\d|fights\d|fogO|mapStyle|panelSize|legend)/.test(k)) expect(v.length, `${code} ${k}`).toBeLessThanOrEqual(24);
      }
      for (const k of ["above", "below", "fightMore"]) expect(text.get(k)).toContain("%d");
    }
  });

  it("falls back to English for missing keys and unknown languages", () => {
    expect(run(localeFiles, 'BG3Atlas.Locale.Text("ru").chest')).toBe("Сундуки");
    expect(run(localeFiles, 'BG3Atlas.Locale.Text("xx").chest')).toBe("Chests");
    expect(run(localeFiles, '(function() BG3Atlas.Locale.Add("zz", { title = "Z" }) local t = BG3Atlas.Locale.Text("zz") return t.title .. t.chest end)()')).toBe("ZChests");
  });

  it("gives every language exactly the English keys", () => {
    const expr = `(function()
      local L = BG3Atlas.Locale
      local bad = {}
      for code, t in pairs(L.Raw()) do
        for k in pairs(L.Raw().en) do if t[k] == nil then bad[#bad + 1] = code .. " missing " .. k end end
        for k in pairs(t) do if L.Raw().en[k] == nil then bad[#bad + 1] = code .. " extra " .. k end end
      end
      table.sort(bad)
      return table.concat(bad, ",")
    end)()`;
    expect(run(localeFiles, expr)).toBe("");
  });
});

describe("Settings.Language", () => {
  const probe = 'Ext.Loca = { GetTranslatedString = function() return "Рунные круги" end }\nBG3Atlas.Probe = { Log = function() end }\n';
  const language = (file: string) => run([...localeFiles, "Settings.lua"], "S.Language()", `${probe}Ext.IO.LoadFile = function(name, where) if name == "Localization/language.lsx" and where == "data" then ${file} end end\n`);

  it("reads the language the game is set to", () => {
    expect(language(`return '<attribute id="Value" value="German" type="20" />'`)).toBe("de");
  });

  it("falls back to the probe text when the file is missing or broken", () => {
    expect(language("return nil")).toBe("ru");
    expect(language('error("no file")')).toBe("ru");
  });
});

describe("Names.Local", () => {
  const stub = `Ext.Require = function() return { ["Wooden Barrel"] = "h1", ["Lost"] = "h2", ["Goblin"] = "h3" } end
Ext.Loca = { GetTranslatedString = function(h) return ({ h1 = "Holzfass", h3 = "Kobold" })[h] or "" end }
BG3Atlas.Locale = { Text = function() return { plainTrap = "Falle" } end }
`;
  const local = (expr: string) => run(["Names.lua"], `BG3Atlas.Names.${expr}`, stub);

  it("takes the name from the running game and falls back to English", () => {
    expect(local('Local("Wooden Barrel", "Бочка", "de")')).toBe("Holzfass");
    expect(local('Local("Lost", "Потеря", "de")')).toBe("Lost");
    expect(local('Local("Unknown", "Неизвестно", "de")')).toBe("Unknown");
  });

  it("keeps the names of the data for Russian", () => {
    expect(local('Local("Wooden Barrel", "Бочка", "ru")')).toBe("Бочка");
  });

  it("translates the plain words the mod uses for objects without a name", () => {
    expect(local('Local("Trap", "Ловушка", "de")')).toBe("Falle");
  });

  it("translates a list line by line and keeps the counts", () => {
    expect(local('Lines("Goblin ×3\\nUnknown", "Гоблин ×3", "de")')).toBe("Kobold ×3\nUnknown");
    expect(local('Lines("Goblin ×3", "Гоблин ×3", "ru")')).toBe("Гоблин ×3");
  });
});

describe("Settings per player view", () => {
  it("keeps map style and fog mode separate per player", () => {
    const expr = '(function() S.NextMapStyle(2) S.SetFogOnly(false, 2) return S.MapStyle(1) .. tostring(S.FogOnly(1)) .. S.MapStyle(2) .. tostring(S.FogOnly(2)) end)()';
    expect(run(["Settings.lua"], expr)).toBe("0true1false");
  });

  it("reads per player view settings and falls back to the shared ones", () => {
    const parse = 'Ext.Json.Parse = function() return { mapStyle = 1, fogOnly = false, view = { ["2"] = { mapStyle = 2, fogOnly = true } } } end\n';
    expect(run(["Settings.lua"], `(function() ${parse} S.Load = nil local st = S.Parse("x") return st.view["1"].mapStyle .. tostring(st.view["1"].fogOnly) .. st.view["2"].mapStyle .. tostring(st.view["2"].fogOnly) end)()`)).toBe("1false2true");
  });
});

describe("Settings panel size and legend", () => {
  it("cycles panel size per player and maps it to a scale", () => {
    const expr = '(function() local out = {} for _ = 1, 4 do S.NextPanelSize(2) out[#out + 1] = S.PanelSize(2) end return table.concat(out, ",") .. " " .. S.PanelSize(1) .. " " .. S.PanelScale(0) .. "/" .. S.PanelScale(1) .. "/" .. S.PanelScale(2) .. "/" .. S.PanelScale(9) end)()';
    expect(run(["Settings.lua"], expr)).toBe("1,2,0,1 0 1/1.3/1.6/1");
  });

  it("hides the legend when the panel grows and brings it back at normal size", () => {
    const expr = '(function() local out = {} for _ = 1, 3 do S.NextPanelSize(1) out[#out + 1] = S.PanelSize(1) .. tostring(S.HideLegend(1)) end return table.concat(out, ",") end)()';
    expect(run(["Settings.lua"], expr)).toBe("1true,2true,0false");
  });

  it("keeps a legend the player hid by hand hidden at normal size", () => {
    const expr = '(function() S.SetHideLegend(true, 1) S.NextPanelSize(1) S.NextPanelSize(1) S.NextPanelSize(1) return tostring(S.HideLegend(1)) end)()';
    expect(run(["Settings.lua"], expr)).toBe("true");
  });

  it("lets the player show the legend at a large size and then leaves it alone", () => {
    const expr = '(function() S.NextPanelSize(1) S.SetHideLegend(false, 1) local a = tostring(S.HideLegend(1)) S.NextPanelSize(1) S.NextPanelSize(1) return a .. tostring(S.HideLegend(1)) end)()';
    expect(run(["Settings.lua"], expr)).toBe("falsefalse");
  });

  it("hides the legend per player", () => {
    const expr = '(function() S.SetHideLegend(true, 2) return tostring(S.HideLegend(1)) .. tostring(S.HideLegend(2)) end)()';
    expect(run(["Settings.lua"], expr)).toBe("falsetrue");
  });

  it("reads panel size and legend for player 1 from the top level and others from view", () => {
    const parse = 'Ext.Json.Parse = function() return { panelSize = 2, hideLegend = true, view = { ["2"] = { panelSize = 1, hideLegend = false }, ["3"] = { panelSize = 8 } } } end\n';
    const expr = `(function() ${parse} local st = S.Parse("x") return st.view["1"].panelSize .. tostring(st.view["1"].hideLegend) .. st.view["2"].panelSize .. tostring(st.view["2"].hideLegend) .. st.view["3"].panelSize .. tostring(st.view["3"].hideLegend) end)()`;
    expect(run(["Settings.lua"], expr)).toBe("2true1false0false");
  });

  it("saves panel size and legend at the top level and per player", () => {
    const save = 'local written = nil Ext.IO.SaveFile = function(_, t) written = t end\n';
    const expr = `(function() ${save} S.NextPanelSize(1) S.SetHideLegend(true, 1) S.NextPanelSize(2) S.NextPanelSize(2) S.Save() return written end)()`;
    const out = run(["Settings.lua"], expr);
    expect(out).toContain('"panelSize":1');
    expect(out).toContain('"hideLegend":true');
    expect(out).toContain('"2":{"fogOnly":true,"mapStyle":0,"panelSize":2,"hideLegend":true}');
  });
});

describe("Settings found mode", () => {
  it("cycles all, hide found, only found and back", () => {
    expect(run(["Settings.lua"], '(function() local out = { S.FoundMode() } for _ = 1, 3 do S.NextFoundMode() out[#out + 1] = S.FoundMode() end return table.concat(out, ",") end)()')).toBe("0,1,2,0");
  });

  it("tells which points to show in each mode", () => {
    expect(run(["Settings.lua"], '(function() local out = {} for _ = 1, 3 do out[#out + 1] = tostring(S.ShowNotFound()) .. "/" .. tostring(S.ShowFound()) S.NextFoundMode() end return table.concat(out, " ") end)()')).toBe("true/true true/false false/true");
  });

  it("reads the mode, falls back to the old hide found flag and saves both", () => {
    const only = 'Ext.Json.Parse = function() return { foundMode = 2 } end\n';
    expect(run(["Settings.lua"], `(function() ${only} return tostring(S.Parse("x").foundMode) end)()`)).toBe("2");
    const old = 'Ext.Json.Parse = function() return { hideFound = true } end\n';
    expect(run(["Settings.lua"], `(function() ${old} return tostring(S.Parse("x").foundMode) end)()`)).toBe("1");
    const bad = 'Ext.Json.Parse = function() return { foundMode = 9 } end\n';
    expect(run(["Settings.lua"], `(function() ${bad} return tostring(S.Parse("x").foundMode) end)()`)).toBe("0");
    const save = 'local written = nil Ext.IO.SaveFile = function(_, t) written = t end\n';
    const out = run(["Settings.lua"], `(function() ${save} S.NextFoundMode() S.Save() return written end)()`);
    expect(out).toContain('"foundMode":1');
    expect(out).toContain('"hideFound":true');
  });
});

describe("Panel.Nav", () => {
  const nav = (cur: number, dir: string, n = 21) => run(["Panel.lua"], `tostring(BG3Atlas.Panel.Nav(${cur}, "${dir}", ${n}))`);

  it("moves left and right through categories and the option row, wrapping", () => {
    expect(nav(1, "next")).toBe("2");
    expect(nav(23, "next")).toBe("1");
    expect(nav(1, "prev")).toBe("23");
  });

  it("moves down a column into the option row and back to the top", () => {
    expect(nav(1, "down")).toBe("3");
    expect(nav(21, "down")).toBe("22");
    expect(nav(20, "down")).toBe("21");
    expect(nav(23, "down")).toBe("2");
    expect(nav(22, "down")).toBe("1");
  });

  it("moves up from the option row into the last category row", () => {
    expect(nav(22, "up")).toBe("21");
    expect(nav(23, "up")).toBe("21");
    expect(nav(1, "up")).toBe("22");
    expect(nav(2, "up")).toBe("23");
  });

  it("lays three options out in rows of two below the categories", () => {
    const nav3 = (cur: number, dir: string) => run(["Panel.lua"], `tostring(BG3Atlas.Panel.Nav(${cur}, "${dir}", 21, 3))`);
    expect(nav3(22, "down")).toBe("24");
    expect(nav3(23, "down")).toBe("24");
    expect(nav3(24, "down")).toBe("1");
    expect(nav3(1, "up")).toBe("24");
    expect(nav3(24, "up")).toBe("22");
    expect(nav3(24, "next")).toBe("1");
    expect(nav3(1, "prev")).toBe("24");
  });

  it("works with an even number of categories", () => {
    expect(nav(19, "down", 20)).toBe("21");
    expect(nav(20, "down", 20)).toBe("22");
    expect(nav(22, "up", 20)).toBe("20");
  });
});

describe("Settings map style", () => {
  it("cycles normal, no grid, clear and back", () => {
    expect(run(["Settings.lua"], '(function() local out = {} for _ = 1, 4 do S.NextMapStyle() out[#out + 1] = S.MapStyle() end return table.concat(out, ",") end)()')).toBe("1,2,0,1");
  });

  it("maps each style to grid and fog opacity", () => {
    expect(run(["Settings.lua"], '(function() local out = {} for st = 0, 2 do local g, f = S.StyleOpacity(st, 0.2) out[#out + 1] = g .. "/" .. f end return table.concat(out, " ") end)()')).toBe("0.2/1 0.0/1 0.0/0.8");
  });
});

describe("Settings fog look", () => {
  it("makes the fog see-through on the clear map, with explored only as soon as the icons in the fog are masked", () => {
    const look = (style: number, only: boolean, masked = false) => run(["Settings.lua"], `S.FogLook(${style}, ${only}, ${masked})`);
    expect(look(2, false)).toBe("0.8");
    expect(look(2, true)).toBe("1");
    expect(look(2, true, true)).toBe("0.8");
    expect(look(0, true, true)).toBe("1");
    expect(look(0, false)).toBe("1");
    expect(look(1, false)).toBe("1");
  });
});

describe("Settings.Parse", () => {
  it("treats broken json as defaults", () => {
    expect(run(["Settings.lua"], 'tostring(next(S.Parse("{oops").disabled) == nil and S.Parse("{oops").hideFound == false)')).toBe("true");
  });

  it("reads the explored-only flag", () => {
    const stubbedParse = 'Ext.Json.Parse = function() return { disabled = {}, fogOnly = true } end\n';
    expect(run(["Settings.lua"], `(function() ${stubbedParse} return tostring(S.Parse("x").fogOnly) end)()`)).toBe("true");
    expect(run(["Settings.lua"], "tostring(S.Parse(nil).fogOnly)")).toBe("true");
    const off = 'Ext.Json.Parse = function() return { fogOnly = false } end\n';
    expect(run(["Settings.lua"], `(function() ${off} return tostring(S.Parse("x").fogOnly) end)()`)).toBe("false");
  });

  it("keeps barrels and remains off until enabled", () => {
    expect(run(["Settings.lua"], 'tostring(S.IsEnabled("container")) .. tostring(S.IsEnabled("remains")) .. tostring(S.IsEnabled("chest"))')).toBe("falsefalsetrue");
    expect(run(["Settings.lua"], '(function() S.SetEnabled("container", true) S.SetEnabled("chest", false) return tostring(S.IsEnabled("container")) .. tostring(S.IsEnabled("chest")) end)()')).toBe("truefalse");
  });

  it("reads enabled default-off categories", () => {
    const stubbedParse = 'Ext.Json.Parse = function() return { disabled = { chest = true }, enabled = { remains = true } } end\n';
    expect(run(["Settings.lua"], `(function() ${stubbedParse} local st = S.Parse("x") return tostring(st.enabled.remains) .. tostring(st.disabled.chest) .. tostring(st.enabled.container) end)()`)).toBe("truetruenil");
  });

  it("reads a language override", () => {
    const stubbedParse = 'Ext.Json.Parse = function() return { language = "pt-BR" } end\n';
    expect(run(["Settings.lua"], `(function() ${stubbedParse} return tostring(S.Parse("x").language) end)()`)).toBe("pt-BR");
    expect(run(["Settings.lua"], "tostring(S.Parse(nil).language)")).toBe("nil");
    expect(run(["Settings.lua"], "tostring(S.Parse(nil).mapStyle)")).toBe("0");
    const old = 'Ext.Json.Parse = function() return { hideGrid = true } end\n';
    expect(run(["Settings.lua"], `(function() ${old} return tostring(S.Parse("x").mapStyle) end)()`)).toBe("1");
    const clear = 'Ext.Json.Parse = function() return { mapStyle = 2 } end\n';
    expect(run(["Settings.lua"], `(function() ${clear} return tostring(S.Parse("x").mapStyle) end)()`)).toBe("2");
    const bad = 'Ext.Json.Parse = function() return { mapStyle = 7 } end\n';
    expect(run(["Settings.lua"], `(function() ${bad} return tostring(S.Parse("x").mapStyle) end)()`)).toBe("0");
  });

  it("treats a missing file as defaults", () => {
    expect(run(["Settings.lua"], "tostring(next(S.Parse(nil).disabled) == nil)")).toBe("true");
  });
});

const foundStubs = `
local saved = {}
local sent = {}
local listeners = {}
local side = "client"
Ext.Vars = { RegisterModVariable = function() end, GetModVariables = function() return saved end }
Ext.Events = { SessionLoaded = { Subscribe = function() end } }
Ext.IsClient = function() return side == "client" end
Ext.IsServer = function() return side == "server" end
Ext.ClientNet = { PostMessageToServer = function(channel, payload) sent[#sent + 1] = channel .. "|" .. payload end }
Ext.RegisterNetListener = function(channel, fn) listeners[channel] = fn end
`;


describe("Found", () => {
  const pre = (body: string) => `${foundStubs}\n${body}`;

  it("toggles a new point on, then off as a manual decision", () => {
    expect(run(["../Shared/Found.lua"], "(function() local F = BG3Atlas.Found return tostring(F.Toggle('a')) .. tostring(F.IsFound('a')) .. tostring(F.Toggle('a')) .. tostring(F.IsFound('a')) .. tostring(F.IsBlocked('a')) end)()", pre(""))).toBe("truetruefalsefalsetrue");
  });

  it("keeps a manually cleared point cleared when auto detection marks it", () => {
    expect(run(["../Shared/Found.lua"], "(function() local F = BG3Atlas.Found F.Toggle('a') F.Toggle('a') F.SetFound('a', true) return tostring(F.IsFound('a')) end)()", pre(""))).toBe("false");
  });

  it("reads old saves that only hold found points", () => {
    expect(run(["../Shared/Found.lua"], "(function() local F = BG3Atlas.Found return tostring(F.IsFound('a')) .. tostring(F.IsBlocked('a')) end)()", pre("saved.Found = { a = true }"))).toBe("truefalse");
  });

  it("sends every client change to the server instead of writing the variable", () => {
    const expr = "(function() local F = BG3Atlas.Found F.Toggle('a') F.Toggle('a') F.Toggle('b') F.Toggle('b') F.Toggle('b') return table.concat(sent, ' ') .. ' ' .. tostring(saved.Found) end)()";
    expect(run(["../Shared/Found.lua"], expr, pre(""))).toBe("BG3Atlas_Found|on:a BG3Atlas_Found|off:a BG3Atlas_Found|on:b BG3Atlas_Found|off:b BG3Atlas_Found|on:b nil");
  });

  it("sends a clear when auto detection unmarks a point", () => {
    const expr = "(function() local F = BG3Atlas.Found F.SetFound('a', true) F.SetFound('a', false) return table.concat(sent, ' ') end)()";
    expect(run(["../Shared/Found.lua"], expr, pre(""))).toBe("BG3Atlas_Found|auto:a BG3Atlas_Found|clear:a");
  });

  it("keeps a manually cleared point cleared when auto detection ran before the save arrived", () => {
    const expr = "(function() local F = BG3Atlas.Found F.SetFound('a', true) F.SetFound('b', true) saved.Found = { a = false } return tostring(F.IsFound('a')) .. tostring(F.IsBlocked('a')) .. tostring(F.IsFound('b')) end)()";
    expect(run(["../Shared/Found.lua"], expr, pre(""))).toBe("falsetruetrue");
  });

  it("lets a manual mark made before the save arrived win over the save", () => {
    const expr = "(function() local F = BG3Atlas.Found F.SetFound('a', true) F.Toggle('a') F.Toggle('a') saved.Found = { a = false } return tostring(F.IsFound('a')) end)()";
    expect(run(["../Shared/Found.lua"], expr, pre(""))).toBe("true");
  });

  it("does not let an auto mark replace a manual clear on the server", () => {
    const expr = "(function() local fn = listeners.BG3Atlas_Found fn('BG3Atlas_Found', 'off:a') fn('BG3Atlas_Found', 'auto:a') fn('BG3Atlas_Found', 'auto:b') local kept = tostring(saved.Found.a) .. tostring(saved.Found.b) fn('BG3Atlas_Found', 'on:a') return kept .. tostring(saved.Found.a) end)()";
    expect(run(["../Shared/Found.lua"], expr, pre('side = "server"'))).toBe("falsetruetrue");
  });

  it("sends auto marks made in one go as one message", () => {
    const expr = "(function() local F = BG3Atlas.Found F.Hold() F.SetFound('a', true) F.SetFound('b', true) F.Toggle('c') local before = #sent F.Flush() F.SetFound('d', true) return before .. ' ' .. table.concat(sent, ' ') .. tostring(F.IsFound('a')) end)()";
    expect(run(["../Shared/Found.lua"], expr, pre(""))).toBe("1 BG3Atlas_Found|on:c BG3Atlas_Found|many:a,b BG3Atlas_Found|auto:dtrue");
  });

  it("stores many auto marks at once and keeps manual clears", () => {
    const expr = "(function() local fn = listeners.BG3Atlas_Found fn('BG3Atlas_Found', 'off:a') fn('BG3Atlas_Found', 'many:a,b,c') return tostring(saved.Found.a) .. tostring(saved.Found.b) .. tostring(saved.Found.c) end)()";
    expect(run(["../Shared/Found.lua"], expr, pre('side = "server"'))).toBe("falsetruetrue");
  });

  it("decodes only well formed messages", () => {
    const expr = "(function() local F = BG3Atlas.Found local out = {} for _, m in ipairs({ 'on:a-1', 'off:b', 'clear:c', 'bad', 'on:', 'maybe:x' }) do local id, v = F.Decode(m) out[#out + 1] = tostring(id) .. '=' .. tostring(v) end return table.concat(out, ' ') end)()";
    expect(run(["../Shared/Found.lua"], expr, pre(""))).toBe("a-1=true b=false c=nil nil=nil nil=nil nil=nil");
  });

  it("stores client messages in the saved variable on the server", () => {
    const expr = "(function() local fn = listeners.BG3Atlas_Found fn('BG3Atlas_Found', 'on:a') fn('BG3Atlas_Found', 'off:b') fn('BG3Atlas_Found', 'on:c') fn('BG3Atlas_Found', 'clear:c') fn('BG3Atlas_Found', 'junk') return tostring(saved.Found.a) .. tostring(saved.Found.b) .. tostring(saved.Found.c) end)()";
    expect(run(["../Shared/Found.lua"], expr, pre('side = "server"'))).toBe("truefalsenil");
  });

  it("keeps marks made before the saved variable reached the client", () => {
    const expr = "(function() local F = BG3Atlas.Found F.Toggle('a') saved.Found = { b = true } return tostring(F.IsFound('a')) .. tostring(F.IsFound('b')) end)()";
    expect(run(["../Shared/Found.lua"], expr, pre(""))).toBe("truetrue");
  });
});

describe("World.Ready", () => {
  const worldStubs = `
local now, state = 0, "PrepareRunning"
BG3Atlas.Probe = { Str = tostring, Log = function() end }
Ext.Utils = { GetGameState = function() return state end }
Ext.Timer = { MonotonicTime = function() return now end }
Ext.Events = { GameStateChanged = { Subscribe = function() end } }
`;

  it("waits for the game to run and does not take the loading screen for it", () => {
    const expr = "(function() local W = BG3Atlas.World local out = {} W.Ready() now = 5000 out[1] = tostring(W.Ready()) state = 'Running' out[2] = tostring(W.Ready()) now = 7000 out[3] = tostring(W.Ready()) return table.concat(out, ' ') end)()";
    expect(run(["World.lua"], expr, worldStubs)).toBe("false false true");
  });
});

const hotkeyStubs = `
BG3Atlas.Probe = { Str = tostring }
Ext.Events = { KeyInput = { Subscribe = function() end }, ControllerButtonInput = { Subscribe = function() end }, ControllerAxisInput = { Subscribe = function() end } }
`;

describe("Hotkey.DevicePlayer", () => {
  const call = (which: number, lists: string) => run(["Hotkey.lua"], `tostring(BG3Atlas.Hotkey.DevicePlayer(${which}, ${lists}))`, hotkeyStubs);

  it("maps an SDL controller to the player of its device slot", () => {
    expect(call(0, "{ [3] = 2, [4] = 1 }")).toBe("2");
    expect(call(1, "{ [3] = 2, [4] = 1 }")).toBe("1");
    expect(call(1, "{ [4] = 3 }")).toBe("3");
  });

  it("returns nil when no player owns the controller", () => {
    expect(call(5, "{ [3] = 2, [4] = 1 }")).toBe("nil");
    expect(call(0, "nil")).toBe("nil");
  });

  it("uses the learned device after the pad reconnects with a new number", () => {
    const expr = "tostring(BG3Atlas.Hotkey.DevicePlayer(2, { [3] = 2, [4] = 1 }, { [2] = 4 }))";
    expect(run(["Hotkey.lua"], expr, hotkeyStubs)).toBe("1");
  });
});

describe("Hotkey.Owners", () => {
  const call = (lists: string, slots: string) => run(["Hotkey.lua"], `(function() local o = BG3Atlas.Hotkey.Owners(${lists}, ${slots}) return tostring(o[3]) .. "," .. tostring(o[4]) end)()`, hotkeyStubs);

  it("trusts the input scheme when the device slots disagree after a second player joins", () => {
    expect(call("{ { 3 }, { 4 } }", "{ [3] = 2, [4] = 1 }")).toBe("1,2");
    expect(call("{ { 4 }, { 3 } }", "{ [3] = 1, [4] = 2 }")).toBe("2,1");
  });

  it("falls back to the device slots for pads the scheme does not list", () => {
    expect(call("{ {}, {} }", "{ [3] = 2, [4] = 1 }")).toBe("2,1");
    expect(call("{ { 3 }, {} }", "{ [3] = 1, [4] = 2 }")).toBe("1,2");
    expect(call("{ { 4 }, {} }", "{ [3] = 1, [4] = 2 }")).toBe("nil,1");
  });
});

describe("Hotkey.PressedDevice", () => {
  const call = (list: string) => run(["Hotkey.lua"], `tostring(BG3Atlas.Hotkey.PressedDevice(${list}))`, hotkeyStubs);

  it("names the device only when exactly one holds the button", () => {
    expect(call("{ [3] = false, [4] = true }")).toBe("4");
    expect(call("{ [3] = true, [4] = true }")).toBe("nil");
    expect(call("{ [3] = false, [4] = false }")).toBe("nil");
  });
});

describe("Hotkey.NavAllowed", () => {
  const call = (steps: string, player: number, now: number) => run(["Hotkey.lua"], `(function() local H = BG3Atlas.Hotkey ${steps} return tostring(H.NavAllowed(${player}, ${now})) end)()`, hotkeyStubs);

  it("ignores panel moves made by the left stick that drives the map cursor", () => {
    expect(call('H.NoteStick("0", 1, "LeftY", 0.9)', 1, 1000)).toBe("false");
    expect(call('H.NoteStick("0", 1, "LeftX", -0.9)', 1, 1000)).toBe("false");
    expect(call('H.NoteStick("0", 1, "LeftY", 0.9) H.NoteStick("0", 1, "LeftY", 0)', 1, 1000)).toBe("true");
    expect(call('H.NoteStick("0", 1, "RightY", 0.9)', 1, 1000)).toBe("true");
  });

  it("lets the D-pad through even while the stick is pushed", () => {
    expect(call('H.NoteStick("0", 1, "LeftY", 0.9) H.NoteDPad("0", "DPadDown", true, 900)', 1, 5000)).toBe("true");
    expect(call('H.NoteStick("0", 1, "LeftY", 0.9) H.NoteDPad("0", "DPadDown", true, 900) H.NoteDPad("0", "DPadDown", false, 950)', 1, 1000)).toBe("true");
    expect(call('H.NoteStick("0", 1, "LeftY", 0.9) H.NoteDPad("0", "DPadDown", true, 900) H.NoteDPad("0", "DPadDown", false, 950)', 1, 5000)).toBe("false");
  });

  it("does not let one player's stick block the other player", () => {
    expect(call('H.NoteStick("1", 2, "LeftY", 0.9)', 1, 1000)).toBe("true");
    expect(call('H.NoteStick("1", 2, "LeftY", 0.9)', 2, 1000)).toBe("false");
  });
});

describe("Hotkey.AllowFor", () => {
  it("lets a panel command through only for the player who pressed", () => {
    const expr = '(function() local H = BG3Atlas.Hotkey H.NotePress(2, 1000) return tostring(H.AllowFor(2, 1050)) .. tostring(H.AllowFor(1, 1050)) .. tostring(H.AllowFor(1, 2000)) end)()';
    expect(run(["Hotkey.lua"], expr, hotkeyStubs)).toBe("truefalsetrue");
  });

  it("allows everything when the presser is unknown", () => {
    expect(run(["Hotkey.lua"], '(function() local H = BG3Atlas.Hotkey H.NotePress(nil, 1000) return tostring(H.AllowFor(1, 1010)) end)()', hotkeyStubs)).toBe("true");
  });
});

describe("Hotkey.Fresh", () => {
  it("lets a command through once per press even if several panels fire it", () => {
    const expr = '(function() local H = BG3Atlas.Hotkey local seen = {} return tostring(H.Fresh(seen, "PadToggle", 1000)) .. tostring(H.Fresh(seen, "PadToggle", 1010)) .. tostring(H.Fresh(seen, "PadNext", 1010)) .. tostring(H.Fresh(seen, "PadToggle", 1200)) end)()';
    expect(run(["Hotkey.lua"], expr, hotkeyStubs)).toBe("truefalsetruetrue");
  });
});

describe("Hotkey.Accept", () => {
  it("ignores a second F press within the debounce window", () => {
    expect(run(["Hotkey.lua"], "tostring(BG3Atlas.Hotkey.Accept(1000, 900))", hotkeyStubs)).toBe("false");
    expect(run(["Hotkey.lua"], "tostring(BG3Atlas.Hotkey.Accept(1300, 900))", hotkeyStubs)).toBe("true");
  });
});

describe("Hotkey.TriggerPressed", () => {
  it("fires once when LT crosses the threshold on the open gamepad map", () => {
    const call = (axis: string, value: number, was: string, open: string) => run(["Hotkey.lua"], `tostring(BG3Atlas.Hotkey.TriggerPressed("${axis}", ${value}, ${was}, ${open}))`, hotkeyStubs);
    expect(call("TriggerLeft", 0.9, "false", "true")).toBe("true");
    expect(call("TriggerLeft", 0.9, "true", "true")).toBe("false");
    expect(call("TriggerLeft", 0.9, "false", "false")).toBe("false");
    expect(call("TriggerLeft", 0.2, "false", "true")).toBe("false");
    expect(call("TriggerRight", 0.9, "false", "true")).toBe("false");
  });
});

describe("Hotkey.PadFog", () => {
  const call = (button: string, ev: string, open: string) => run(["Hotkey.lua"], `tostring(BG3Atlas.Hotkey.PadFog("${button}", "${ev}", ${open}))`, hotkeyStubs);

  it("toggles the fog mode with LB only while the gamepad map is open", () => {
    expect(call("LeftShoulder", "KeyDown", "true")).toBe("true");
    expect(call("LeftShoulder", "KeyDown", "false")).toBe("false");
    expect(call("LeftShoulder", "KeyUp", "true")).toBe("false");
    expect(call("RightShoulder", "KeyDown", "true")).toBe("false");
  });
});

describe("Hotkey.PadTarget", () => {
  const call = (button: string, ev: string, players: string) => run(["Hotkey.lua"], `tostring(BG3Atlas.Hotkey.PadTarget("${button}", "${ev}", ${players}))`, hotkeyStubs);

  it("marks for the only pad player hovering a point when RB goes down", () => {
    expect(call("RightShoulder", "KeyDown", "{ 2 }")).toBe("2");
  });

  it("ignores other buttons, key up and nobody hovering", () => {
    expect(call("Y", "KeyDown", "{ 1 }")).toBe("nil");
    expect(call("RightShoulder", "KeyUp", "{ 1 }")).toBe("nil");
    expect(call("RightShoulder", "KeyDown", "{}")).toBe("nil");
  });

  it("picks the first player when several pad players hover", () => {
    expect(call("RightShoulder", "KeyDown", "{ 1, 2 }")).toBe("1");
  });
});

const detectStubs = `
BG3Atlas.Probe = {}
BG3Atlas.Found = {}
Ext.Events = { SessionLoaded = { Subscribe = function() end } }
`;

describe("Detect", () => {
  const byCategory = `{
    chest = { { id = "c1", x = 10, y = 10, map = "WLD", name = "Chest" }, { id = "c2", x = 500, y = 500, map = "WLD", name = "Far" } },
    scroll = { { id = "s1", x = 12, y = 9, map = "WLD", name = "Scroll" }, { id = "s2", x = 10, y = 10, map = "SCL", name = "Other map" } },
    lever = { { id = "l1", x = 10, y = 10, map = "WLD", name = "Lever" } },
  }`;

  it("queues only detectable points of the current map", () => {
    const expr = `(function() local q = BG3Atlas.Detect.BuildQueue(${byCategory}, "WLD") local ids = {} for _, e in ipairs(q) do ids[#ids + 1] = e.id end table.sort(ids) return table.concat(ids, ",") end)()`;
    expect(run(["Detect.lua"], expr, detectStubs)).toBe("c1,c2,l1,s1");
  });

  it("finds queued points near the player", () => {
    const expr = `(function() local q = BG3Atlas.Detect.BuildQueue(${byCategory}, "WLD") local ids = {} for _, e in ipairs(BG3Atlas.Detect.Near(q, 11, 11, 40)) do ids[#ids + 1] = e.id end table.sort(ids) return table.concat(ids, ",") end)()`;
    expect(run(["Detect.lua"], expr, detectStubs)).toBe("c1,l1,s1");
  });
});

describe("Live", () => {
  const stub = `BG3Atlas.Probe = { Get = function(o, k) return o and o[k] end, Uuid = function(e) return e.uuid end, Str = tostring, Log = function() end }
BG3Atlas.Points = { Has = function(id) return id == "crate" or id == "plain" end, Get = function(id) return { id = id, flags = 0 } end, Base = function(id) return id end }
BG3Atlas.World = { Ready = function() return true end }
local function thing(uuid, root) return { uuid = uuid, GameObjectVisual = { RootTemplateId = root } } end
local world = { live1 = thing("live1", "crate"), plain = thing("plain", "plain"), rat = thing("rat", "generic") }
Ext.Entity = { Get = function(id) return world[id] end, GetAllEntitiesWithComponent = function() return { world.live1, world.plain, world.rat } end }
Ext.Timer = { WaitFor = function() end }
local onLoad
Ext.Events = { SessionLoaded = { Subscribe = function(_, fn) onLoad = fn end } }
`;
  const live = (body: string) => run(["Live.lua"], `(function() local V = BG3Atlas.Live ${body} end)()`, stub);

  it("finds objects of nested levels, the game gives them a new id and keeps ours as the template", () => {
    expect(live('local a = V.Entity("crate") V.Scan() local b = V.Entity("crate") return tostring(a) .. " " .. b.uuid .. " " .. V.Entity("plain").uuid')).toBe("nil live1 plain");
  });

  it("tells which point a live object belongs to", () => {
    expect(live('V.Scan() return V.Point("live1") .. " " .. V.Point("plain") .. " " .. tostring(V.Point("rat")) .. " " .. tostring(V.Point("nope"))')).toBe("crate plain nil nil");
  });

  it("forgets everything when another save is loaded", () => {
    expect(live('V.Scan() onLoad() return tostring(V.Entity("crate"))')).toBe("nil");
  });
});

describe("Live copies", () => {
  const stub = `BG3Atlas.Probe = { Get = function(o, k) return o and o[k] end, Uuid = function(e) return e.uuid end, Pos = function(e) return e.pos end, Str = tostring, Log = function() end }
local pts = { trunk = { id = "trunk", map = "M", x = 100, y = 50, flags = 32 } }
BG3Atlas.Points = { Has = function(id) return pts[id] ~= nil end, Get = function(id) return pts[id] end, Base = function(id) return id end, ToLocal = function(_, x, z) return x, -z end }
BG3Atlas.World = { Ready = function() return true end }
local world = {}
local function put(uuid, pos, bag) world[uuid] = { uuid = uuid, pos = pos, InventoryMember = bag, GameObjectVisual = { RootTemplateId = "trunk" } } end
Ext.Entity = { Get = function(id) return world[id] end, GetAllEntitiesWithComponent = function() local out = {} for _, e in pairs(world) do out[#out + 1] = e end return out end }
Ext.Timer = { WaitFor = function() end }
local onLoad
Ext.Events = { SessionLoaded = { Subscribe = function(_, fn) onLoad = fn end } }
`;
  const live = (body: string) => run(["Live.lua"], `(function() local V = BG3Atlas.Live local function show() local e = V.Entity("trunk") return e and e.uuid or "none" end ${body} end)()`, stub);

  it("takes the object standing at the point and never the one kept far away for cutscenes", () => {
    expect(live('put("far", { -1087, 0, -946 }) V.Scan() return show()')).toBe("none");
    expect(live('put("far", { -1087, 0, -946 }) put("real", { 101, 0, -50 }) V.Scan() return show()')).toBe("real");
  });

  it("takes the object that carries the id of the point, wherever it was moved", () => {
    expect(live('put("far", { -1087, 0, -946 }) put("trunk", { 100, 0, -50 }) V.Scan() return show()')).toBe("trunk");
    expect(live('put("trunk", { 400, 0, -50 }) V.Scan() return show()')).toBe("trunk");
  });

  it("follows the swap of the two versions of a place", () => {
    expect(live('put("far", { -1087, 0, -946 }) V.Scan() local a = show() put("real", { 101, 0, -50 }) V.Scan() local b = show() world.real = nil return a .. " " .. b .. " " .. show()')).toBe("none real none");
  });

  it("still knows an object somebody took along", () => {
    expect(live('put("bag", nil, {}) V.Scan() return show()')).toBe("bag");
  });

  it("says whether it has looked around since the save was loaded", () => {
    expect(live('local a = V.Known() V.Scan() local b = V.Known() onLoad() return tostring(a) .. " " .. tostring(b) .. " " .. tostring(V.Known())')).toBe("false true false");
  });
});

describe("Detect.Check places with two versions", () => {
  const stub = `BG3Atlas.Probe = { Get = function(o, k) return o and o[k] end, Str = tostring, Log = function() end }
local found = {}
BG3Atlas.Found = { IsFound = function(id) return id == "old" end, IsBlocked = function() return false end, SetFound = function(id) found[#found + 1] = id end }
local off = {}
BG3Atlas.Points = { SetOffstage = function(id, on) off[#off + 1] = id .. "=" .. tostring(on) return true end }
local known = true
BG3Atlas.Live = { Known = function() return known end, Entity = function(id) if id == "here" then return { Transform = {} } end return nil end }
Ext.Entity = { Get = function() return nil end }
Ext.Events = { SessionLoaded = { Subscribe = function() end } }
`;
  const check = (id: string, cat: string, before = "") => run(["Detect.lua"], `(function() ${before} BG3Atlas.Detect.Check({ id = "${id}", cat = "${cat}", flags = 32, map = "M", x = 0, y = 0, name = "n" }, true) return table.concat(off, ",") .. "|" .. table.concat(found, ",") end)()`, stub);

  it("hides points of the version that is not there, found ones too, and shows the other", () => {
    for (const cat of ["container", "remains", "ingredient"]) {
      expect(check("gone", cat)).toBe("gone=true|");
      expect(check("old", cat)).toBe("old=true|");
      expect(check("here", cat)).toContain("here=false");
    }
  });

  it("waits until the objects of the level are known", () => {
    expect(check("gone", "container", "known = false")).toBe("|");
  });
});

describe("Detect.Check placed objects that are not in the world yet", () => {
  const stub = `BG3Atlas.Probe = { Get = function(o, k) return o and o[k] end, Str = tostring, Log = function() end }
BG3Atlas.Found = { IsFound = function() return false end, IsBlocked = function() return false end, SetFound = function() end }
local off = {}
BG3Atlas.Points = { SetOffstage = function(id, on) off[#off + 1] = id .. "=" .. tostring(on) return true end }
BG3Atlas.Owner = { IsOurs = function() return false end }
Ext.Entity = { Get = function(id) if id == "hidden" then return { OffStage = {}, Transform = {} } end if id == "carried" then return { OffStage = {}, InventoryMember = {} } end if id == "there" then return { Transform = {} } end if id == "bare" then return {} end return nil end }
Ext.Timer = { MonotonicTime = function() return 0 end }
Ext.Events = { SessionLoaded = { Subscribe = function() end } }
`;
  const check = (id: string, cat: string, flags = 0) => run(["Detect.lua"], `(function() BG3Atlas.Detect.Check({ id = "${id}", cat = "${cat}", flags = ${flags}, map = "M", x = 0, y = 0, name = "n" }, false) return table.concat(off, ",") end)()`, stub);

  it("hides them while the game keeps them off stage and shows them when they appear", () => {
    for (const cat of ["chest", "container", "remains", "trap", "lever", "locked_door"]) {
      expect(check("hidden", cat)).toBe("hidden=true");
      expect(check("there", cat)).toBe("there=false");
      expect(check("missing", cat)).toBe("");
    }
  });

  it("hides items the story brings later and shows them once they appear", () => {
    for (const cat of ["scroll", "book", "weapon_unique", "valuable"]) {
      expect(check("hidden", cat)).toBe("hidden=true");
      expect(check("there", cat)).toBe("there=false");
      expect(check("bare", cat)).toBe("bare=true");
      expect(check("carried", cat)).toBe("");
      expect(check("hidden", cat, 8)).toBe("hidden=false");
    }
  });

  it("keeps buried stashes and objects that carry a note", () => {
    expect(check("hidden", "hidden_stash")).toBe("");
    expect(check("hidden", "trap", 6)).toBe("");
    expect(check("hidden", "chest", 8)).toBe("");
  });
});

describe("Guard.Settled", () => {
  const g = (body: string) => run(["Guard.lua"], `(function() local G = BG3Atlas.Guard local st = {} ${body} end)()`);

  it("does not wait when widgets only appear, like opening the map", () => {
    expect(g('local a = G.Settled(st, {}, 0, 500) local b = G.Settled(st, { "JournalMap@1", "BG3A_PanelWidget@1" }, 100, 500) return tostring(a) .. tostring(b)')).toBe("truetrue");
  });

  it("waits after a widget disappears, like switching from pad to mouse", () => {
    expect(g('G.Settled(st, { "JournalMap_c@1", "Minimap@1" }, 0, 500) local a = G.Settled(st, { "JournalMap@1", "Minimap@1" }, 100, 500) local b = G.Settled(st, { "JournalMap@1", "Minimap@1" }, 500, 500) local c = G.Settled(st, { "JournalMap@1", "Minimap@1" }, 600, 500) return tostring(a) .. tostring(b) .. tostring(c)')).toBe("falsefalsetrue");
  });

  it("restarts the wait when another widget disappears during it", () => {
    expect(g('G.Settled(st, { "A", "B", "C" }, 0, 500) G.Settled(st, { "A", "B" }, 100, 500) local a = G.Settled(st, { "A" }, 400, 500) local b = G.Settled(st, { "A" }, 800, 500) local c = G.Settled(st, { "A" }, 900, 500) return tostring(a) .. tostring(b) .. tostring(c)')).toBe("falsefalsetrue");
  });
});

describe("Movers", () => {
  const stub = "BG3Atlas.World = { Ready = function() return false end }\nExt.Timer = { WaitFor = function() end }\nExt.Events = { SessionLoaded = { Subscribe = function() end } }\n";

  it("tracks only character categories", () => {
    expect(run(["Movers.lua"], '(function() local M = BG3Atlas.Movers return tostring(M.Tracked.trader) .. tostring(M.Tracked.quest_npc) .. tostring(M.Tracked.boss) .. tostring(M.Tracked.animal) .. tostring(M.Tracked.chest) end)()', stub)).toBe("truetruetruetruenil");
  });
});

describe("Points.AddDynamic", () => {
  const stub = `BG3Atlas.Probe = { Log = function() end }
Ext.Require = function(p)
  if p:find("Categories") then return { "remains", "boss" } end
  if p:find("Maps") then return { { "M", 0, 0 } } end
  return { { "static1", "boss", 1, 2, "Boss", "Босс", 0, nil, nil } }
end
`;
  const add = (body: string) => run(["Points.lua"], `(function() local Pts = BG3Atlas.Points ${body} end)()`, stub);

  it("adds a runtime point once and counts it", () => {
    expect(add('local a = Pts.AddDynamic("remains", { id = "c1", x = 5, y = 6, name = "Body", map = "M" }) local b = Pts.AddDynamic("remains", { id = "c1", x = 5, y = 6, name = "Body", map = "M" }) return tostring(a) .. tostring(b) .. #Pts.ByCategory().remains .. Pts.Counts("M").remains')).toBe("truefalse11");
  });

  it("refuses ids that are already static points and unknown categories", () => {
    expect(add('return tostring(Pts.AddDynamic("remains", { id = "static1", x = 1, y = 2, map = "M" })) .. tostring(Pts.AddDynamic("nope", { id = "x", x = 1, y = 2, map = "M" })) .. tostring(Pts.Has("static1"))')).toBe("falsefalsetrue");
  });
});

describe("Corpses.Candidate", () => {
  const stub = "BG3Atlas.World = { Ready = function() return false end }\nExt.Timer = { WaitFor = function() end }\nExt.Events = { SessionLoaded = { Subscribe = function() end } }\n";
  const c = (info: string) => run(["Corpses.lua"], `tostring(BG3Atlas.Corpses.Candidate(${info}))`, stub);

  it("takes dead characters that are not in the party and not already on the map", () => {
    expect(c("{ hp = 0, character = true }")).toBe("true");
    expect(c("{ hp = 0 }")).toBe("false");
    expect(c("{ hp = 5, character = true }")).toBe("false");
    expect(c("{ hp = nil, character = true }")).toBe("false");
    expect(c("{ hp = 0, character = true, party = true }")).toBe("false");
    expect(c("{ hp = 0, character = true, static = true }")).toBe("false");
    expect(c("{ hp = 0, character = true, summon = true }")).toBe("false");
  });
});

describe("Detect.Add", () => {
  it("does nothing before the queue for the map exists", () => {
    expect(run(["Detect.lua"], 'tostring(BG3Atlas.Detect.Add({ id = "x", cat = "remains", map = "WLD", x = 1, y = 1 }))', detectStubs)).toBe("false");
  });
});

describe("Label.Build", () => {
  const text = '{ flagLocked = "locked", flagTrapped = "trapped", flagHidden = "hidden", flagStory = "story", flagAppears = "appears", flagFound = "found", rarity1 = "uncommon", rarity2 = "rare", rarity3 = "very rare", rarity4 = "legendary", lootInside = "Inside", lootCarried = "Carries", lootMaybe = "maybe", heldBy = "Where" }';
  const build = (pt: string, found = "false", lang = "en") => run(["Names.lua", "Label.lua"], `BG3Atlas.Label.Build(${pt}, ${found}, ${text}, "${lang}")`);

  it("keeps plain names and flags as before", () => {
    expect(build('{ name = "Chest", nameRu = "Сундук", flags = 1 }', "true")).toBe("Chest (locked, found)");
    expect(build('{ name = "Chest", nameRu = "Сундук", flags = 0 }', "false", "ru")).toBe("Сундук");
  });

  it("says who or what holds an item that is not lying around", () => {
    expect(build('{ name = "Vault Key", nameRu = "Ключ", flags = 0, cat = "key", holder = "Dammon" }')).toBe("Vault Key\nWhere: Dammon");
  });

  it("tells how much higher or lower a point of a building lies", () => {
    const at = (pt: string, h: string) => run(["Names.lua", "Label.lua"], `BG3Atlas.Label.Build(${pt}, false, { above = "Up %d", below = "Down %d" }, "en", ${h})`);
    const boss = '{ name = "Zhalk", flags = 0, cat = "boss", h = 17, submap = "Nautiloid", floor = 1 }';
    expect(at(boss, "9.7")).toBe("Zhalk\nUp 7");
    expect(at(boss, "30")).toBe("Zhalk\nDown 13");
    expect(at(boss, "15")).toBe("Zhalk");
    expect(at(boss, "nil")).toBe("Zhalk");
    expect(at('{ name = "Zhalk", flags = 0, h = 17 }', "2")).toBe("Zhalk");
  });

  it("notes origin story objects", () => {
    expect(build('{ name = "Letter", nameRu = "Письмо", flags = 8, cat = "book" }')).toBe("Letter (story)");
  });

  it("does not call people, traps, doors and containers story items", () => {
    for (const cat of ["trader", "boss", "trap", "locked_door", "lever", "chest", "container", "remains", "hidden_stash"]) {
      expect(build(`{ name = "Glomp", nameRu = "Гломп", flags = 8, cat = "${cat}" }`)).toBe("Glomp (appears)");
    }
  });

  it("adds the rarity of the item itself", () => {
    expect(build('{ name = "Phalar Aluve", nameRu = "Фалар Алюве", flags = 0, rarity = 4 }')).toBe("Phalar Aluve (legendary)");
  });

  it("lists notable loot on a second line, marking random picks", () => {
    expect(build('{ name = "Chest", nameRu = "Сундук", flags = 2, loot = { { "Hammer", "Молот", 2, true }, { "Axe", "Топор", 1, false } } }')).toBe("Chest (trapped)\nInside: Hammer (rare), Axe (uncommon, maybe)");
    expect(build('{ name = "Chest", nameRu = "Сундук", flags = 0, loot = { { "Hammer", "Молот", 2, true } } }', "false", "ru")).toBe("Сундук\nInside: Молот (rare)");
    expect(build('{ name = "Dror", nameRu = "Дрор", flags = 0, cat = "boss", loot = { { "Axe", "Топор", 3, true } } }')).toBe("Dror\nCarries: Axe (very rare)");
  });
});

describe("Points.CategoryOf and SetOffstage", () => {
  const stub = `BG3Atlas.Probe = { Log = function() end }
Ext.Require = function(p)
  if p:find("Categories") then return { "armor_unique", "chest", "hidden_stash" } end
  if p:find("Maps") then return { { "M", 0, 0 } } end
  return { { "mantle", "armor_unique", 1, 2, "Mantle", "Плащ", 0, nil, nil, 0, nil } }
end
`;
  const q = (body: string) => run(["Points.lua"], `(function() local Pts = BG3Atlas.Points ${body} end)()`, stub);

  it("tells the category of static and runtime points", () => {
    expect(q('Pts.AddDynamic("chest", { id = "box", x = 1, y = 1, map = "M" }) return tostring(Pts.CategoryOf("mantle")) .. tostring(Pts.CategoryOf("box")) .. tostring(Pts.CategoryOf("nope"))')).toBe("armor_uniquechestnil");
  });

  it("gives the icon address of static and runtime points, with the dot for notable loot", () => {
    const base = "pack://application:,,,/Core;component/Assets/BG3Atlas/";
    expect(q('Pts.AddDynamic("hidden_stash", { id = "dig", x = 1, y = 1, map = "M", flags = 4 }) Pts.AddDynamic("hidden_stash", { id = "spot", x = 1, y = 1, map = "M", flags = 68 }) return Pts.IconUri(Pts.Get("dig")) .. " " .. Pts.IconUri(Pts.Get("spot"))')).toBe(`${base}hidden_stash.png ${base}hidden_spot.png`);
    expect(q('Pts.AddDynamic("chest", { id = "box", x = 1, y = 1, map = "M", loot = { "x" } }) return Pts.IconUri({ id = "mantle" }) .. " " .. Pts.IconUri(Pts.ByCategory().chest[1]) .. " " .. Pts.IconUri({ id = "mantle", loot = {} })')).toBe(`${base}armor_unique.png ${base}chest_loot.png ${base}armor_unique.png`);
  });

  it("forgets runtime points when another save loads", () => {
    expect(q('Pts.AddDynamic("chest", { id = "box@M", x = 1, y = 1, map = "M" }) local a = Pts.Counts("M").chest Pts.DropDynamic() return a .. Pts.Counts("M").chest .. #Pts.ByCategory().chest .. #Pts.ByCategory().armor_unique .. tostring(Pts.Get("box@M")) .. Pts.Base("box@M") .. Pts.Away("box", "M")')).toBe("1001nilboxbox@M");
  });

  it("brings a point back from off stage", () => {
    expect(q('local a = Pts.SetOffstage("mantle", false) Pts.SetOffstage("mantle", true) local b = Pts.SetOffstage("mantle", false) return tostring(a) .. tostring(b) .. tostring(Pts.ByCategory().armor_unique[1].offstage)')).toBe("falsetruefalse");
  });

  it("marks a point as off stage once and reports the change", () => {
    expect(q('local a = Pts.SetOffstage("mantle") local b = Pts.SetOffstage("mantle") local c = Pts.SetOffstage("nope") return tostring(a) .. tostring(b) .. tostring(c) .. tostring(Pts.ByCategory().armor_unique[1].offstage)')).toBe("truefalsefalsetrue");
  });
});

describe("Detect.Check off stage items", () => {
  const stub = `
local off = {}
local found = {}
BG3Atlas.Probe = { Get = function(o, k) return o[k] end, Log = function() end, Str = tostring }
BG3Atlas.Found = { IsFound = function() return false end, IsBlocked = function() return false end, SetFound = function(id) found[#found + 1] = id end }
BG3Atlas.Points = { SetOffstage = function(id, on) if on ~= false then off[#off + 1] = id end return on ~= false end }
Ext.Events = { SessionLoaded = { Subscribe = function() end } }
Ext.Entity = { Get = function(id) if id == "stub" then return {} elseif id == "world" then return { Transform = {} } elseif id == "bag" then return { InventoryMember = {} } end end }
BG3Atlas.Owner = { IsOurs = function() return true end }
`;
  const check = (id: string) => run(["Detect.lua"], `(function() BG3Atlas.Detect.Check({ id = "${id}", cat = "armor_unique", map = "M", x = 0, y = 0, name = "n" }, false) return table.concat(off, ",") .. "|" .. table.concat(found, ",") end)()`, stub);

  it("hides an item the client knows only as a stub without a world position", () => {
    expect(check("stub")).toBe("stub|");
  });

  it("leaves items in the world alone and still marks items in an inventory as found", () => {
    expect(check("world")).toBe("|");
    expect(check("bag")).toBe("|bag");
  });
});

describe("Server Events", () => {
  const stub = `
local sent = {}
local handlers = {}
local players = { ["S_Player_Laezel_58a69333-40bf-8358-1d17-fff240d7fb12"] = true }
local containers = { ["CONT_Crate_770e6121-e69a-4d9d-a603-b722cc44c4ff"] = true }
BG3Atlas.Probe = { Log = function() end, Str = tostring }
Ext.Osiris = { RegisterListener = function(name, arity, when, fn) handlers[name] = fn end }
Ext.ServerNet = { BroadcastMessage = function(ch, payload) sent[#sent + 1] = payload end }
Osi = { IsPlayer = function(g) return players[g] and 1 or 0 end, IsContainer = function(g) return containers[g] and 1 or 0 end }
`;
  const ev = (body: string) => run(["../Server/Events.lua"], `(function() ${body} return table.concat(sent, " ") end)()`, stub);

  it("reports successful disarms, destroyed objects, opened doors and levers a player uses", () => {
    const u = (n: number) => `0000000${n}-0000-0000-0000-000000000000`;
    const player = '"S_Player_Laezel_58a69333-40bf-8358-1d17-fff240d7fb12"';
    expect(ev(`handlers.AttemptedDisarm("T_${u(1)}", ${player}, "x", 1) handlers.AttemptedDisarm("T_${u(2)}", ${player}, "x", 0) handlers.DestroyedBy("M_${u(3)}", "a", "b", "c") handlers.Opened("D_${u(4)}") handlers.Opened("CONT_Crate_770e6121-e69a-4d9d-a603-b722cc44c4ff") handlers.UseStarted(${player}, "L_${u(5)}")`)).toBe(`disarm:${u(1)} gone:${u(3)} open:${u(4)} use:${u(5)}`);
  });

  it("also reports the template of an object from a nested level, the map knows it by that id", () => {
    const u = (n: number) => `0000000${n}-0000-0000-0000-000000000000`;
    const entities = `Ext.Entity = { Get = function(id) if id == "${u(1)}" then return { OriginalTemplate = { OriginalTemplate = "${u(2)}" } } end return { OriginalTemplate = { OriginalTemplate = id } } end }`;
    expect(ev(`${entities} handlers.Opened("D_${u(1)}") handlers.Opened("D_${u(3)}")`)).toBe(`open:${u(1)} open:${u(2)} open:${u(3)}`);
  });

  it("takes the uuid from the end of a guid string", () => {
    expect(run(["../Server/Events.lua"], 'BG3Atlas.Events.Uuid("S_GOB_DrowCommander_25721313-0c15-4935-8176-9f134385451b")', stub)).toBe("25721313-0c15-4935-8176-9f134385451b");
  });

  it("reports bodies the party looks into", () => {
    expect(ev('handlers.CharacterLootedCharacter("S_Player_Laezel_58a69333-40bf-8358-1d17-fff240d7fb12", "S_Goblin_770e6121-e69a-4d9d-a603-b722cc44c4ff") handlers.CharacterLootedCharacter("S_DEN_Smith_e2ad06ec-8034-479a-9f69-b86faea6dc79", "S_Goblin_e9af18c3-67a7-45d7-889a-90880a5426c4")')).toBe("open:770e6121-e69a-4d9d-a603-b722cc44c4ff");
  });

  it("reports containers a player starts using, not other items or other users", () => {
    expect(ev('handlers.UseStarted("S_Player_Laezel_58a69333-40bf-8358-1d17-fff240d7fb12", "CONT_Crate_770e6121-e69a-4d9d-a603-b722cc44c4ff") handlers.UseStarted("S_DEN_Smith_e2ad06ec-8034-479a-9f69-b86faea6dc79", "CONT_Crate_770e6121-e69a-4d9d-a603-b722cc44c4ff") handlers.UseStarted("S_Player_Laezel_58a69333-40bf-8358-1d17-fff240d7fb12", "S_Stone_e9af18c3-67a7-45d7-889a-90880a5426c4")')).toBe("open:770e6121-e69a-4d9d-a603-b722cc44c4ff use:e9af18c3-67a7-45d7-889a-90880a5426c4");
  });

  it("reports every other actor of a dialog the player is part of, in either join order, once", () => {
    const p = '"S_Player_Laezel_58a69333-40bf-8358-1d17-fff240d7fb12"';
    expect(ev(`handlers.DialogActorJoined("D", 1, "S_Talli_f769815c-d437-4a45-9ae4-aebd53ec8f7c", 0) handlers.DialogActorJoined("D", 1, ${p}, 1) handlers.DialogActorJoined("D", 1, "S_Calli_c8bc8f03-c91c-42d4-829c-d16bb1df4a67", 2) handlers.DialogActorJoined("D", 1, "S_Talli_f769815c-d437-4a45-9ae4-aebd53ec8f7c", 0)`)).toBe("talk:f769815c-d437-4a45-9ae4-aebd53ec8f7c talk:c8bc8f03-c91c-42d4-829c-d16bb1df4a67");
  });

  it("ignores ambient dialogs between characters and forgets a dialog when it ends", () => {
    const p = '"S_Player_Laezel_58a69333-40bf-8358-1d17-fff240d7fb12"';
    expect(ev(`handlers.DialogActorJoined("AD", 2, "S_A_02257c1c-bbec-4ae3-9bcb-31c75a0a982f", 0) handlers.DialogActorJoined("AD", 2, "S_B_0133f2ad-e121-4590-b5f0-a79413919805", 1) handlers.DialogEnded("AD", 2) handlers.DialogActorJoined("X", 2, ${p}, 0)`)).toBe("");
  });
});

describe("Client Events", () => {
  const stub = `
local marked = {}
local cats = { mine = "trap", dig = "hidden_stash", door = "locked_door", lever = "lever", box = "chest", body = "remains", talli = "trader", npc = "quest_npc", boss = "boss", ring = "accessory" }
BG3Atlas.Probe = { Log = function() end, Str = tostring }
cats["dammon@M"] = "trader"
BG3Atlas.Points = { CategoryOf = function(id) return cats[id] end, Away = function(id, map) return id .. "@" .. map end }
BG3Atlas.Layer = { PlayerMap = function() return "M" end }
BG3Atlas.Found = { SetFound = function(id, on) marked[#marked + 1] = id end }
Ext.RegisterNetListener = function() end
`;
  const handle = (calls: string) => run(["Events.lua"], `(function() local E = BG3Atlas.ClientEvents ${calls} return table.concat(marked, ",") end)()`, stub);

  it("marks disarmed or destroyed traps, opened doors and dig spots, used levers", () => {
    expect(handle('E.Handle("disarm:mine") E.Handle("open:dig") E.Handle("open:door") E.Handle("use:lever") E.Handle("gone:box") E.Handle("use:box") E.Handle("disarm:box")')).toBe("mine,dig,door,lever,box");
  });

  it("marks trapped chests that were opened and trap buttons that were pressed", () => {
    expect(handle('E.Handle("open:mine") E.Handle("use:mine")')).toBe("mine,mine");
  });

  it("marks the icon of the current act when somebody from an earlier act is talked to", () => {
    expect(handle('E.Handle("talk:dammon")')).toBe("dammon@M");
  });

  it("marks opened containers and people talked to, nothing else", () => {
    expect(handle('E.Handle("open:box") E.Handle("open:body") E.Handle("open:ring") E.Handle("talk:talli") E.Handle("talk:npc") E.Handle("talk:boss") E.Handle("open:nope") E.Handle("junk")')).toBe("box,body,talli,npc");
  });
});

describe("Guard.Due", () => {
  it("lets a pending rebuild through at most once per interval", () => {
    const expr = '(function() local G = BG3Atlas.Guard local st = {} local out = {} G.Request(st) out[1] = G.Due(st, 0, 1000) G.Request(st) out[2] = G.Due(st, 500, 1000) out[3] = G.Due(st, 1000, 1000) out[4] = G.Due(st, 3000, 1000) return table.concat({ tostring(out[1]), tostring(out[2]), tostring(out[3]), tostring(out[4]) }, ",") end)()';
    expect(run(["Guard.lua"], expr)).toBe("true,false,true,false");
  });
});

describe("Guard.Overdue", () => {
  it("reports a lasting gap once and again after it was closed", () => {
    const expr = '(function() local G = BG3Atlas.Guard local st = {} local out = {} local function t(m, now) out[#out + 1] = tostring(G.Overdue(st, m, now, 2000)) end t(true, 0) t(true, 1999) t(true, 2000) t(true, 5000) t(false, 5250) t(true, 6000) t(true, 8000) return table.concat(out, ",") end)()';
    expect(run(["Guard.lua"], expr)).toBe("false,false,true,false,false,false,true");
  });
});

describe("Guard.Hold", () => {
  it("ignores a short loss of the district and accepts a lasting one", () => {
    const expr = '(function() local G = BG3Atlas.Guard local st = {} local out = {} local function t(lost, now) out[#out + 1] = tostring(G.Hold(st, lost, now, 1500)) end t(true, 0) t(true, 400) t(false, 800) t(true, 5000) t(true, 6499) t(true, 6500) return table.concat(out, ",") end)()';
    expect(run(["Guard.lua"], expr)).toBe("true,true,false,true,true,false");
  });
});

describe("Guard.Missing", () => {
  it("lists enabled categories that have no icons built yet", () => {
    const expr = '(function() local G = BG3Atlas.Guard local on = { chest = true, trap = true } return table.concat(G.Missing({ "chest", "container", "trap" }, function(c) return on[c] == true end, { chest = true }), ",") end)()';
    expect(run(["Guard.lua"], expr)).toBe("trap");
  });
});

describe("Settings fight areas", () => {
  it("is off by default, toggles, reads and saves", () => {
    expect(run(["Settings.lua"], '(function() local a = tostring(S.ShowFights()) S.SetShowFights(true) return a .. tostring(S.ShowFights()) end)()')).toBe("falsetrue");
    const on = 'Ext.Json.Parse = function() return { showFights = true } end\n';
    expect(run(["Settings.lua"], `(function() ${on} return tostring(S.Parse("x").showFights) end)()`)).toBe("true");
    expect(run(["Settings.lua"], "tostring(S.Parse(nil).showFights)")).toBe("false");
    const save = 'local written = nil Ext.IO.SaveFile = function(_, t) written = t end\n';
    expect(run(["Settings.lua"], `(function() ${save} S.SetShowFights(true) S.Save() return written end)()`)).toContain('"showFights":true');
  });
});

describe("Fights.Ring", () => {
  it("makes the picture larger than the area, so the line of the ring lies on its edge", () => {
    const stub = 'Ext.Require = function() return {} end Ext.RegisterNetListener = function() end BG3Atlas.Points = { Maps = {} } BG3Atlas.Probe = {} Ext.Events = { SessionLoaded = { Subscribe = function() end } }\n';
    expect(run(["Fights.lua"], '(function() local l, t, s = BG3Atlas.Fights.Ring({ "f", 100, 200, 43 }) return string.format("%.0f %.0f %.0f", l, t, s) .. BG3Atlas.Fights.Kind({ "f", 1, 1, 1, "", "", true }) .. BG3Atlas.Fights.Kind({}) end)()', stub)).toBe("50 150 100hostileother");
  });
});

describe("Fights.Label", () => {
  const stub = "BG3Atlas.Points = { Maps = {} }\nExt.RegisterNetListener = function() end\nExt.Require = function() return {} end\nExt.Timer = { WaitFor = function() end }\nExt.Events = { SessionLoaded = { Subscribe = function() end } }\n";
  const text = '{ fightTitle = "Fight", fightLevel = "level", fightAmbush = "ambush", fightMore = "and %d more" }';
  const label = (row: string, lang = "en") => run(["Names.lua", "Fights.lua"], `BG3Atlas.Fights.Label(${row}, ${text}, "${lang}")`, stub);

  it("puts a title with level and ambush on the first line and one kind per line below", () => {
    expect(label('{ "g", 1, 2, 10, "Gnoll ×3\\nHyena ×2", "Гнолл ×3\\nГиена ×2", true, 5, true, nil, nil, {}, 0 }')).toBe("Fight (level 5, ambush)\nGnoll ×3\nHyena ×2");
    expect(label('{ "g", 1, 2, 10, "Gnoll ×3", "Гнолл ×3", true, 0, false, nil, nil, {}, 2 }', "ru")).toBe("Fight\nГнолл ×3\nand 2 more");
  });
});

describe("Detect.Check opened before", () => {
  const stub = `
local found = {}
BG3Atlas.Probe = { Get = function(o, k) return o[k] end, Log = function() end, Str = tostring }
BG3Atlas.Found = { IsFound = function() return false end, IsBlocked = function() return false end, SetFound = function(id) found[#found + 1] = id end }
BG3Atlas.Points = { SetOffstage = function() return false end }
Ext.Events = { SessionLoaded = { Subscribe = function() end } }
Ext.Entity = { Get = function(id) return { Transform = {}, HasOpened = id == "old" and {} or nil } end }
`;
  const check = (id: string, cat: string) => run(["Detect.lua"], `(function() BG3Atlas.Detect.Check({ id = "${id}", cat = "${cat}", map = "M", x = 0, y = 0, name = "n" }, false) return table.concat(found, ",") end)()`, stub);
  it("marks containers, stashes and doors the game remembers as opened", () => {
    for (const cat of ["chest", "container", "hidden_stash", "locked_door", "trap"]) expect(check("old", cat)).toBe("old");
    expect(check("new", "chest")).toBe("");
  });
});

describe("Detect.Suspects", () => {
  const stub = `
local found, now, entity = {}, 0, nil
BG3Atlas.Probe = { Get = function(o, k) return o[k] end, Log = function() end, Str = tostring }
BG3Atlas.Found = { IsFound = function() return false end, IsBlocked = function() return false end, SetFound = function(id) found[#found + 1] = id end }
BG3Atlas.Points = { SetOffstage = function() return false end }
BG3Atlas.Live = { Entity = function() return entity end, Known = function() return true end }
Ext.Events = { SessionLoaded = { Subscribe = function() end } }
Ext.Timer = { MonotonicTime = function() return now end }
`;
  const check = (steps: string, cat = "ingredient", flags = 0) => run(["Detect.lua"], `(function() local function at(t, e) now = t entity = e BG3Atlas.Detect.Check({ id = "x", cat = "${cat}", map = "M", x = 0, y = 0, name = "n", flags = ${flags} }, false) end ${steps} return table.concat(BG3Atlas.Detect.Suspects(10), ",") .. "|" .. table.concat(found, ",") end)()`, stub);

  it("lists an object the client misses for a while, without marking it", () => {
    expect(check("at(0) at(5000)")).toBe("|");
    expect(check("at(0) at(11000)")).toBe("x|");
    expect(check("at(0) at(11000)", "chest", 1)).toBe("x|");
    expect(check("at(0) at(11000)", "hidden_stash", 4)).toBe("x|");
  });

  it("lists it once", () => {
    expect(check("at(0) at(11000) BG3Atlas.Detect.Suspects(10) at(30000) at(60000)")).toBe("|");
  });

  it("starts over when the object shows up in between", () => {
    expect(check("at(0) at(6000, { Transform = {} }) at(12000)")).toBe("|");
  });

  it("leaves story items, copies and people alone", () => {
    for (const flags of [8, 32]) expect(check("at(0) at(11000)", "ingredient", flags)).toBe("|");
    expect(check("at(0) at(11000)", "lever")).toBe("|");
  });
});

describe("Detect.Check bodies", () => {
  const stub = `
local found, now, items = {}, 0, {}
BG3Atlas.Probe = { Get = function(o, k) return o[k] end, Log = function() end, Str = tostring }
BG3Atlas.Found = { IsFound = function() return false end, IsBlocked = function() return false end, SetFound = function(id) found[#found + 1] = id end }
BG3Atlas.Points = { SetOffstage = function() return false end }
Ext.Events = { SessionLoaded = { Subscribe = function() end } }
Ext.Timer = { MonotonicTime = function() return now end }
Ext.Entity = { Get = function() return { Transform = {}, InventoryOwner = { PrimaryInventory = { InventoryContainer = { Items = items } } } } end }
`;
  const check = (steps: string, cat = "fallen") => run(["Detect.lua"], `(function() local function at(t, n) now = t items = {} for i = 1, n do items[i] = i end BG3Atlas.Detect.Check({ id = "x", cat = "${cat}", map = "M", x = 0, y = 0, name = "n" }, false) end ${steps} return table.concat(found, ",") end)()`, stub);

  it("marks a body that has nothing to take for a while", () => {
    expect(check("at(0, 0) at(5000, 0)")).toBe("");
    expect(check("at(0, 0) at(11000, 0)")).toBe("x");
  });

  it("leaves bodies with things and empty barrels alone", () => {
    expect(check("at(0, 0) at(5000, 1) at(11000, 1)")).toBe("");
    expect(check("at(0, 0) at(11000, 0)", "container")).toBe("");
  });
});

describe("Traps", () => {
  const u = (n: number) => `0000000${n}-0000-0000-0000-000000000000`;
  const client = `
local sent = {}
BG3Atlas.Probe = { Get = function(o, k) return o[k] end, Log = function() end, Str = tostring, Uuid = function(e) return e.id end }
BG3Atlas.Found = { IsFound = function(id) return id == "done" end, IsBlocked = function(id) return id == "no" end }
BG3Atlas.World = { Ready = function() return true end }
BG3Atlas.Layer = { PlayerMap = function() return "M" end }
BG3Atlas.Live = { Entity = function(id) if id == "copy" then return { id = "live" } end return nil end }
local list = { { id = "mine", map = "M", flags = 2 }, { id = "copy", map = "M", flags = 34 }, { id = "done", map = "M", flags = 2 }, { id = "no", map = "M", flags = 2 }, { id = "vent", map = "M", flags = 0 }, { id = "story", map = "M", flags = 10 }, { id = "far", map = "N", flags = 2 } }
BG3Atlas.Points = { ByCategory = function() return { trap = list } end }
Ext.Events = { SessionLoaded = { Subscribe = function() end } }
Ext.Timer = { WaitFor = function() end }
Ext.ClientNet = { PostMessageToServer = function(ch, payload) sent[#sent + 1] = payload end }
`;

  it("asks about armed-looking traps of the map by the ids the world uses", () => {
    expect(run(["Traps.lua"], '(function() BG3Atlas.Traps.Ask() return table.concat(sent, "/") end)()', client)).toBe("mine,live");
  });

  it("asks in portions and starts over", () => {
    expect(run(["Traps.lua"], '(function() BG3Atlas.Traps.BatchSize = 1 for _ = 1, 4 do BG3Atlas.Traps.Ask() end return table.concat(sent, "/") end)()', client)).toBe("mine/live/mine");
  });

  it("has the server report only the traps that are no longer armed", () => {
    const server = `
local told, handler = {}, nil
BG3Atlas.Probe = { Log = function() end, Str = tostring }
BG3Atlas.Events = { Send = function(kind, id) told[#told + 1] = kind .. ":" .. id end }
Ext.Entity = { Get = function(id) if id == "${u(4)}" then return nil end return {} end }
Ext.RegisterNetListener = function(_, fn) handler = fn end
Osi = { IsTrapArmed = function(id) if id == "${u(1)}" then return 0 end if id == "${u(2)}" then return 1 end return nil end }
`;
    expect(run(["../Server/Traps.lua"], `(function() handler("x", "${u(1)},${u(2)},${u(3)},${u(4)},junk") handler("x", nil) return table.concat(told, " ") end)()`, server)).toBe(`disarm:${u(1)}`);
  });
});

describe("Fog.Mask", () => {
  const stub = `
BG3Atlas.Probe = { Get = function(o, k) return o[k] end, Log = function() end, Str = tostring }
local entry = { fog = {}, fogMask = { Fill = "fog" }, noMask = { Fill = "solid" }, image = { DataContext = { IsShroudActive = true } } }
local model = {}
local function look() return tostring(entry.fog.OpacityMask) .. "/" .. tostring(entry.fog.ClipToBounds) end
`;
  const fog = (body: string) => run(["Fog.lua"], `(function() local F = BG3Atlas.Fog ${body} end)()`, stub);

  it("puts the fog over the icons and takes it off", () => {
    expect(fog("local on = F.Mask(entry, model, true) local a = look() local off = F.Mask(entry, model, false) return tostring(on) .. a .. tostring(off) .. look()")).toBe("truefog/truefalsesolid/false");
  });

  it("leaves a layer that never had a mask as it is", () => {
    expect(fog("F.Mask(entry, model, false) return look()")).toBe("nil/nil");
  });

  it("writes once, and again after the widget is built anew", () => {
    expect(fog('F.Mask(entry, model, true) entry.fog.OpacityMask = "other" F.Mask(entry, model, true) local a = look() model.fog = nil F.Mask(entry, model, true) return a .. " " .. look()')).toBe("other/true fog/true");
  });

  it("does not mask where the game shows no fog, the fog picture is empty there", () => {
    expect(fog("entry.image.DataContext.IsShroudActive = false local on = F.Mask(entry, model, true) return tostring(on) .. look()")).toBe("falsenil/nil");
  });

  it("says no when the theme of another mod has no mask", () => {
    expect(fog("return tostring(F.Mask({ image = entry.image }, model, true))")).toBe("false");
  });
});

describe("Detect.Check trap gone", () => {
  const stub = `
local found, now, entity = {}, 0, nil
BG3Atlas.Probe = { Get = function(o, k) return o[k] end, Log = function() end, Str = tostring }
BG3Atlas.Found = { IsFound = function() return false end, IsBlocked = function() return false end, SetFound = function(id) found[#found + 1] = id end }
BG3Atlas.Points = { SetOffstage = function() return false end }
Ext.Events = { SessionLoaded = { Subscribe = function() end } }
Ext.Timer = { MonotonicTime = function() return now end }
Ext.Entity = { Get = function() return entity end }
`;
  const check = (steps: string, cat = "trap", flags = 0) => run(["Detect.lua"], `(function() local function at(t, near, e) now = t entity = e BG3Atlas.Detect.Check({ id = "x", cat = "${cat}", map = "M", x = 0, y = 0, name = "n", flags = ${flags} }, near) end ${steps} return table.concat(found, ",") end)()`, stub);

  it("marks a trap whose object stays missing near the party", () => {
    expect(check("at(0, true) at(5000, true)")).toBe("");
    expect(check("at(0, true) at(11000, true)")).toBe("x");
  });

  it("starts over when the object shows up again", () => {
    expect(check("at(0, true) at(5000, true, { Transform = {} }) at(11000, true)")).toBe("");
  });

  it("leaves far traps, story traps and other categories alone", () => {
    expect(check("at(0, false) at(11000, false)")).toBe("");
    expect(check("at(0, true) at(11000, true)", "trap", 4)).toBe("");
    expect(check("at(0, true) at(11000, true)", "lever")).toBe("");
  });
});

describe("companions", () => {
  const stub = `
local marks = {}
local entities = { jaheira = { PartyMember = {} }, goblin = {} }
BG3Atlas.Probe = { Get = function(o, k) return o[k] end, Log = function() end, Str = tostring }
BG3Atlas.Found = { IsFound = function(id) return marks[id] == true end, IsBlocked = function() return false end, SetFound = function(id, on) marks[id] = on end }
BG3Atlas.World = { Ready = function() return false end }
Ext.Timer = { WaitFor = function() end }
Ext.Events = { SessionLoaded = { Subscribe = function() end } }
`;
  it("remembers a character that joined the party, also after it leaves for camp", () => {
    const expr = `(function() local M = BG3Atlas.Movers local pt = { id = "jaheira", cat = "boss" } local foe = { id = "goblin", cat = "boss" }
      local out = { tostring(M.IsAlly(pt)), tostring(M.CheckAlly(pt, entities.jaheira)), tostring(M.CheckAlly(pt, entities.jaheira)), tostring(M.CheckAlly(foe, entities.goblin)) }
      entities.jaheira.PartyMember = nil
      out[#out + 1] = tostring(M.IsAlly(pt)) out[#out + 1] = tostring(M.IsAlly(foe)) return table.concat(out, ",") end)()`;
    expect(run(["Movers.lua"], expr, stub)).toBe("false,true,false,false,true,false");
  });

  it("never treats a downed companion as a defeated boss", () => {
    const s = stub + 'BG3Atlas.Points = { Base = function(id) return id end }\nmarks["ally:jaheira"] = true\nExt.Entity = { Get = function() return { Transform = {}, Health = { Hp = 0 } } end }\n';
    const check = (id: string) => run(["Movers.lua", "Detect.lua"], `(function() BG3Atlas.Detect.Check({ id = "${id}", cat = "boss", map = "M", x = 0, y = 0, name = "n" }, false) return tostring(marks["${id}"]) end)()`, s);
    expect(check("jaheira")).toBe("nil");
    expect(check("goblin")).toBe("true");
  });
});

describe("Points.Done", () => {
  const data = `
BG3Atlas.Probe = { Log = function() end }
local files = {
  ["Client/Data/Categories.lua"] = { "chest", "book" },
  ["Client/Data/Maps.lua"] = { { "M", 0, 0 }, { "N", 0, 0 } },
  ["Client/Data/Points_M.lua"] = { { "a", "chest", 1, 1, "A" }, { "b", "chest", 1, 1, "B" }, { "c", "book", 1, 1, "C" } },
  ["Client/Data/Points_N.lua"] = { { "d", "chest", 1, 1, "D" } },
}
Ext.Require = function(f) return files[f] end
local found, asked = { a = true, d = true }, 0
local function isFound(id) asked = asked + 1 return found[id] == true end
`;
  const done = (steps: string) => run(["Points.lua"], `(function() local P = BG3Atlas.Points ${steps} end)()`, data);

  it("counts what was found on one map", () => {
    expect(done('local d = P.Done("M", 1, isFound) return d.chest .. "," .. d.book')).toBe("1,0");
    expect(done('return P.Done("N", 1, isFound).chest')).toBe("1");
    expect(done('return P.Done(nil, 1, isFound).chest')).toBe("0");
  });

  it("counts again only when something was found, added or the map is another one", () => {
    expect(done('P.Done("M", 1, isFound) P.Done("M", 1, isFound) local once = asked found.b = true local d = P.Done("M", 2, isFound) return once .. "," .. asked .. "," .. d.chest')).toBe("3,6,2");
    expect(done('P.Done("M", 1, isFound) found.x = true P.AddDynamic("chest", { id = "x", map = "M" }) return P.Done("M", 1, isFound).chest')).toBe("2");
  });
});
