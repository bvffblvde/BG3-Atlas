local S = {}
BG3Atlas.Settings = S

S.File = "BG3Atlas/settings.json"
S.DefaultOff = { container = true, remains = true }

local state = { disabled = {}, enabled = {}, hideFound = false, foundMode = 0, showFights = false, fogOnly = true, mapStyle = 0, panelSize = 0, hideLegend = false, view = {} }

local function validStyle(v)
    local n = tonumber(v)
    if n == 0 or n == 1 or n == 2 then
        return n
    end
    return nil
end
local function validSize(v)
    local n = tonumber(v)
    if n == 0 or n == 1 or n == 2 then
        return n
    end
    return 0
end

S.PanelScales = { [0] = 1, [1] = 1.3, [2] = 1.6 }

local lang = nil

function S.Parse(text)
    local out = { disabled = {}, enabled = {}, hideFound = false, foundMode = 0, showFights = false, fogOnly = true, mapStyle = 0, panelSize = 0, hideLegend = false, view = {} }
    if type(text) ~= "string" or text == "" then
        return out
    end
    local ok, data = pcall(Ext.Json.Parse, text)
    if not ok or type(data) ~= "table" then
        return out
    end
    out.hideFound = data.hideFound == true
    local mode = tonumber(data.foundMode)
    if mode == 0 or mode == 1 or mode == 2 then
        out.foundMode = mode
    elseif data.foundMode == nil and out.hideFound then
        out.foundMode = 1
    end
    out.hideFound = out.foundMode == 1
    out.showFights = data.showFights == true
    out.fogOnly = data.fogOnly ~= false
    local style = validStyle(data.mapStyle)
    if style then
        out.mapStyle = style
    elseif data.hideGrid == true then
        out.mapStyle = 1
    end
    out.panelSize = validSize(data.panelSize)
    out.hideLegend = data.hideLegend == true
    out.view["1"] = { fogOnly = out.fogOnly, mapStyle = out.mapStyle, panelSize = out.panelSize, hideLegend = out.hideLegend }
    if type(data.view) == "table" then
        for k, v in pairs(data.view) do
            local key = tostring(k)
            if type(v) == "table" and key ~= "1" then
                out.view[key] = { fogOnly = v.fogOnly ~= false, mapStyle = validStyle(v.mapStyle) or 0, panelSize = validSize(v.panelSize), hideLegend = v.hideLegend == true }
            end
        end
    end
    if type(data.language) == "string" and data.language ~= "" then
        out.language = data.language
    end
    for _, field in ipairs({ "disabled", "enabled" }) do
        if type(data[field]) == "table" then
            for k, v in pairs(data[field]) do
                if v == true and type(k) == "string" then
                    out[field][k] = true
                end
            end
        end
    end
    return out
end

function S.Load()
    local ok, text = pcall(Ext.IO.LoadFile, S.File)
    state = S.Parse(ok and text or nil)
end

local function jsonSet(set)
    local parts = {}
    for k in pairs(set) do
        parts[#parts + 1] = '"' .. k .. '":true'
    end
    table.sort(parts)
    return "{" .. table.concat(parts, ",") .. "}"
end

function S.Save()
    local views = {}
    for k, v in pairs(state.view or {}) do
        views[#views + 1] = '"' .. k .. '":{"fogOnly":' .. (v.fogOnly and "true" or "false") .. ',"mapStyle":' .. tostring(v.mapStyle or 0) .. ',"panelSize":' .. tostring(validSize(v.panelSize)) .. ',"hideLegend":' .. (v.hideLegend and "true" or "false") .. "}"
    end
    table.sort(views)
    local first = S.View(1)
    state.fogOnly = first.fogOnly
    state.mapStyle = first.mapStyle
    state.panelSize = validSize(first.panelSize)
    state.hideLegend = first.hideLegend == true
    local text = '{"disabled":' .. jsonSet(state.disabled) .. ',"enabled":' .. jsonSet(state.enabled) .. ',"hideFound":' .. ((state.foundMode or 0) == 1 and "true" or "false") .. ',"foundMode":' .. tostring(state.foundMode or 0) .. ',"showFights":' .. (state.showFights and "true" or "false") .. ',"fogOnly":' .. (state.fogOnly and "true" or "false") .. ',"mapStyle":' .. tostring(state.mapStyle or 0) .. ',"panelSize":' .. tostring(state.panelSize) .. ',"hideLegend":' .. (state.hideLegend and "true" or "false") .. ',"view":{' .. table.concat(views, ",") .. "}" .. (state.language and (',"language":"' .. state.language .. '"') or "") .. "}"
    Ext.IO.SaveFile(S.File, text)
end

function S.IsEnabled(cat)
    if S.DefaultOff[cat] then
        return state.enabled[cat] == true
    end
    return not state.disabled[cat]
end

function S.SetEnabled(cat, on)
    if S.DefaultOff[cat] then
        state.enabled[cat] = on and true or nil
    else
        state.disabled[cat] = (not on) or nil
    end
end

function S.SetAll(categories, on)
    for _, cat in ipairs(categories) do
        S.SetEnabled(cat, on)
    end
end

function S.ShowFights()
    return state.showFights == true
end

function S.SetShowFights(on)
    state.showFights = on == true
end

function S.FoundMode()
    return state.foundMode or 0
end

function S.NextFoundMode()
    state.foundMode = ((state.foundMode or 0) + 1) % 3
    state.hideFound = state.foundMode == 1
end

function S.ShowFound()
    return S.FoundMode() ~= 1
end

function S.ShowNotFound()
    return S.FoundMode() ~= 2
end

function S.HideFound()
    return S.FoundMode() == 1
end

function S.SetHideFound(on)
    state.hideFound = on == true
end

S.ClearFogOpacity = 0.8

function S.View(player)
    state.view = state.view or {}
    local key = tostring(player or 1)
    local v = state.view[key]
    if not v then
        v = { fogOnly = state.fogOnly ~= false, mapStyle = validStyle(state.mapStyle) or 0, panelSize = validSize(state.panelSize), hideLegend = state.hideLegend == true }
        state.view[key] = v
    end
    return v
end

function S.MapStyle(player)
    return S.View(player).mapStyle or 0
end

function S.NextMapStyle(player)
    local v = S.View(player)
    v.mapStyle = ((v.mapStyle or 0) + 1) % 3
end

function S.PanelSize(player)
    return validSize(S.View(player).panelSize)
end

function S.NextPanelSize(player)
    local v = S.View(player)
    local before = validSize(v.panelSize)
    v.panelSize = (before + 1) % 3
    if before == 0 and v.panelSize > 0 and not v.hideLegend then
        v.hideLegend = true
        v.legendAuto = true
    elseif v.panelSize == 0 and v.legendAuto then
        v.hideLegend = false
        v.legendAuto = nil
    end
end

function S.PanelScale(size)
    return S.PanelScales[size] or 1
end

function S.HideLegend(player)
    return S.View(player).hideLegend == true
end

function S.SetHideLegend(on, player)
    local v = S.View(player)
    v.hideLegend = on == true
    v.legendAuto = nil
end

function S.FogMasked(style, fogOnly)
    return style == 2 and fogOnly == true
end

function S.FogLook(style, fogOnly, masked)
    if style == 2 and (not fogOnly or masked) then
        return tostring(S.ClearFogOpacity)
    end
    return "1"
end

function S.StyleOpacity(style, grid)
    if style == 1 then
        return "0.0", "1"
    elseif style == 2 then
        return "0.0", tostring(S.ClearFogOpacity)
    end
    return tostring(grid), "1"
end

function S.FogOnly(player)
    return S.View(player).fogOnly == true
end

function S.SetFogOnly(on, player)
    S.View(player).fogOnly = on == true
end

function S.Language()
    if lang then
        return lang
    end
    local ok, text = pcall(function()
        return Ext.Loca.GetTranslatedString("h2020fdf6g224eg40cfg80ecg91fed5d32d11")
    end)
    local read, file = pcall(Ext.IO.LoadFile, "Localization/language.lsx", "data")
    local set = read and BG3Atlas.Locale.FromGame(file) or nil
    lang = state.language or set or BG3Atlas.Locale.Detect(ok and text or nil)
    BG3Atlas.Probe.Log("language " .. lang .. " (probe text: " .. tostring(ok and text or nil) .. ", game setting: " .. tostring(set) .. ", forced: " .. tostring(state.language) .. ")")
    return lang
end
