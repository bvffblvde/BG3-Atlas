local P = BG3Atlas.Probe

local Traps = {}
BG3Atlas.Traps = Traps

Traps.Channel = "BG3Atlas_Traps"
Traps.PeriodMs = 2000
Traps.BatchSize = 100

local trapped = 2
local noted = 4 | 8
local cursor = 1

local function wanted(pt, map)
    local flags = pt.flags or 0
    return pt.map == map and (flags & trapped) ~= 0 and (flags & noted) == 0 and not BG3Atlas.Found.IsFound(pt.id) and not BG3Atlas.Found.IsBlocked(pt.id)
end

function Traps.Ask()
    local map = BG3Atlas.Layer.PlayerMap()
    if not map or not BG3Atlas.World.Ready() then
        return
    end
    local list = BG3Atlas.Points.ByCategory().trap or {}
    local ids = {}
    while cursor <= #list and #ids < Traps.BatchSize do
        local pt = list[cursor]
        cursor = cursor + 1
        if wanted(pt, map) then
            local entity = BG3Atlas.Live.Entity(pt.id)
            ids[#ids + 1] = entity and P.Uuid(entity) or pt.id
        end
    end
    if cursor > #list then
        cursor = 1
    end
    if #ids > 0 then
        Ext.ClientNet.PostMessageToServer(Traps.Channel, table.concat(ids, ","))
    end
end

local function loop()
    local ok, err = pcall(Traps.Ask)
    if not ok then
        P.Log("traps failed: " .. P.Str(err))
    end
    Ext.Timer.WaitFor(Traps.PeriodMs, loop)
end

local started = false

Ext.Events.SessionLoaded:Subscribe(function()
    cursor = 1
    if not started then
        started = true
        Ext.Timer.WaitFor(Traps.PeriodMs, loop)
    end
end)
