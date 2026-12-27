local Locale = {}
BG3Atlas.Locale = Locale

Locale.Codes = { "en", "ru", "uk", "de", "fr", "it", "es", "es-419", "pt-BR", "pl", "tr", "ja", "ko", "zh-CN", "zh-TW" }

local tables = {}
local probes = {}
local games = {}

function Locale.Norm(text)
    return (text:gsub("^%s+", ""):gsub("%s+$", "")):lower()
end

function Locale.Add(code, text, game, probe)
    tables[code] = text
    if game then
        games[game] = code
    end
    if probe then
        probes[Locale.Norm(probe)] = code
    end
end

function Locale.Raw()
    return tables
end

function Locale.FromGame(file)
    if type(file) ~= "string" then
        return nil
    end
    for value in file:gmatch('id="Value"%s+value="([^"]*)"') do
        if games[value] then
            return games[value]
        end
    end
    return nil
end

function Locale.Detect(probeText)
    if type(probeText) == "string" and probes[Locale.Norm(probeText)] then
        return probes[Locale.Norm(probeText)]
    end
    return "en"
end

local merged = {}

function Locale.Text(code)
    if merged[code] then
        return merged[code]
    end
    local base = tables.en or {}
    local own = tables[code] or {}
    local out = {}
    for k, v in pairs(base) do
        out[k] = v
    end
    for k, v in pairs(own) do
        out[k] = v
    end
    merged[code] = out
    return out
end
