local Names = {}
BG3Atlas.Names = Names

local handles = Ext.Require("Client/Data/Names.lua")
local plain = { ["Trap"] = "plainTrap", ["Mechanism"] = "plainLever", ["Hidden spot"] = "plainStash", ["Note"] = "plainNote" }
local cache = {}

local function fromGame(name)
    if cache[name] ~= nil then
        return cache[name]
    end
    local handle = handles[name]
    local ok, text = false, nil
    if handle then
        ok, text = pcall(Ext.Loca.GetTranslatedString, handle)
    end
    cache[name] = ok and type(text) == "string" and text ~= "" and text or false
    return cache[name]
end

function Names.Local(en, ru, lang)
    if lang == "ru" then
        return ru or en
    end
    if not en then
        return en
    end
    return fromGame(en) or (plain[en] and BG3Atlas.Locale.Text(lang)[plain[en]]) or en
end

function Names.Lines(en, ru, lang)
    if lang == "ru" then
        return ru
    end
    local out = {}
    for line in en:gmatch("[^\n]+") do
        local name, count = line:match("^(.-)( ×%d+)$")
        out[#out + 1] = Names.Local(name or line, nil, lang) .. (count or "")
    end
    return table.concat(out, "\n")
end
