local P = BG3Atlas.Probe

local Fights = {}
BG3Atlas.Fights = Fights

Fights.PeriodMs = 4000

local byMap = {}
for _, map in ipairs(BG3Atlas.Points.Maps) do
    local ok, rows = pcall(Ext.Require, "Client/Data/Fights_" .. map .. ".lua")
    byMap[map] = ok and type(rows) == "table" and rows or {}
end

function Fights.ForMap(map)
    return byMap[map] or {}
end

function Fights.Key(row)
    return "fight:" .. row[1]
end

function Fights.Label(row, text, lang)
    local list = lang == "ru" and row[6] or row[5]
    local label = text.fightTitle
    local notes = {}
    if row[8] and row[8] > 0 then
        notes[#notes + 1] = text.fightLevel .. " " .. row[8]
    end
    if row[9] then
        notes[#notes + 1] = text.fightAmbush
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

function Fights.Cleared(row)
    return BG3Atlas.Found.IsFound(Fights.Key(row))
end

local function allDead(row)
    local members = row[12] or {}
    if #members == 0 then
        return false
    end
    for _, id in ipairs(members) do
        if not BG3Atlas.Found.IsFound(BG3Atlas.Movers.AllyKey(id)) then
            local ok, entity = pcall(BG3Atlas.Live.Entity, id)
            local health = ok and entity and P.Get(entity, "Health")
            local hp = health and P.Get(health, "Hp")
            if type(hp) ~= "number" or hp > 0 then
                return false
            end
        end
    end
    return true
end

local function step()
    if not BG3Atlas.Settings.ShowFights() or not BG3Atlas.World.Ready() then
        return
    end
    local Layer = BG3Atlas.Layer
    local map = Layer and Layer.PlayerMap()
    if not map then
        return
    end
    local cleared = 0
    for _, row in ipairs(Fights.ForMap(map)) do
        if not Fights.Cleared(row) and allDead(row) then
            BG3Atlas.Found.SetFound(Fights.Key(row), true)
            cleared = cleared + 1
        end
    end
    if cleared > 0 then
        Layer.RequestRebuild()
        P.Log("cleared " .. cleared .. " fight areas")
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
    if not started then
        started = true
        Ext.Timer.WaitFor(Fights.PeriodMs, loop)
    end
end)
