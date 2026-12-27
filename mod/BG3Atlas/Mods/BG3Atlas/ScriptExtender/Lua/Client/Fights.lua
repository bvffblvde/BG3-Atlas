local P = BG3Atlas.Probe

local Fights = {}
BG3Atlas.Fights = Fights

Fights.PeriodMs = 6000
Fights.Channel = "BG3Atlas_Fights"
Fights.LaterShade = 0.45

local states = {}

local byMap = {}
for _, map in ipairs(BG3Atlas.Points.Maps) do
    local ok, rows = pcall(Ext.Require, "Client/Data/Fights_" .. map .. ".lua")
    byMap[map] = ok and type(rows) == "table" and rows or {}
end

function Fights.ForMap(map)
    return byMap[map] or {}
end

Fights.RingPart = 0.86

function Fights.Ring(row)
    local half = row[4] / Fights.RingPart
    return row[2] - half, row[3] - half, half * 2
end

function Fights.Kind(row)
    return row[7] and "hostile" or "other"
end

function Fights.Over(row)
    return states[row[1]] == "over"
end

function Fights.Later(row)
    return states[row[1]] == "later"
end

function Fights.Shade(row)
    return Fights.Later(row) and Fights.LaterShade or 1.0
end

function Fights.Label(row, text, lang)
    local list = BG3Atlas.Names.Lines(row[5], row[6], lang)
    local label = text.fightTitle
    local notes = {}
    if row[8] and row[8] > 0 then
        notes[#notes + 1] = text.fightLevel .. " " .. row[8]
    end
    if row[9] then
        notes[#notes + 1] = text.fightAmbush
    end
    if Fights.Later(row) then
        notes[#notes + 1] = text.flagAppears
    end
    if #notes > 0 then
        label = label .. " (" .. table.concat(notes, ", ") .. ")"
    end
    label = label .. "\n" .. list
    if row[13] and row[13] > 0 then
        label = label .. "\n" .. string.format(text.fightMore, row[13])
    end
    return label
end

function Fights.Handle(payload)
    local map, list = payload:match("^([^|]+)|(.*)$")
    if not map or map ~= BG3Atlas.Layer.PlayerMap() then
        return false
    end
    local fresh = {}
    local over, later = 0, 0
    for state, id in list:gmatch("(%a+):([^,]+)") do
        fresh[id] = state
        over = over + (state == "over" and 1 or 0)
        later = later + (state == "later" and 1 or 0)
    end
    local changed = false
    for _, row in ipairs(Fights.ForMap(map)) do
        changed = changed or fresh[row[1]] ~= states[row[1]]
    end
    states = fresh
    if changed then
        BG3Atlas.Layer.RequestRebuild()
        P.Log("fights over " .. over .. ", later " .. later)
    end
    return changed
end

Ext.RegisterNetListener(Fights.Channel, function(_, payload)
    local ok, err = pcall(Fights.Handle, payload)
    if not ok then
        P.Log("fights failed: " .. P.Str(err))
    end
end)

local function step()
    if not BG3Atlas.World.Ready() then
        return
    end
    local map = BG3Atlas.Layer.PlayerMap()
    if map and #Fights.ForMap(map) > 0 then
        Ext.ClientNet.PostMessageToServer(Fights.Channel, map)
    end
end

local function loop()
    local ok, err = pcall(step)
    if not ok then
        P.Log("fights failed: " .. P.Str(err))
    end
    Ext.Timer.WaitFor(Fights.PeriodMs, loop)
end

local started = false

Ext.Events.SessionLoaded:Subscribe(function()
    states = {}
    if not started then
        started = true
        Ext.Timer.WaitFor(Fights.PeriodMs, loop)
    end
end)
