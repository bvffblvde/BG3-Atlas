local P = BG3Atlas.Probe
local Points = BG3Atlas.Points

local Movers = {}
BG3Atlas.Movers = Movers

Movers.Tracked = { trader = true, quest_npc = true, boss = true, animal = true }
Movers.PeriodMs = 2000

function Movers.AllyKey(id)
    return "ally:" .. BG3Atlas.Points.Base(id)
end

function Movers.IsAlly(pt)
    return Movers.Tracked[pt.cat] == true and BG3Atlas.Found.IsFound(Movers.AllyKey(pt.id))
end

function Movers.CheckAlly(pt, entity)
    if Movers.IsAlly(pt) or not entity or not P.Get(entity, "PartyMember") then
        return false
    end
    BG3Atlas.Found.SetFound(Movers.AllyKey(pt.id), true)
    return true
end

local function step()
    if not BG3Atlas.World.Ready() then
        return
    end
    local Layer = BG3Atlas.Layer
    local map = Layer and Layer.PlayerMap()
    if not map or not Points.HasMap(map) then
        return
    end
    local moved, joined, views = 0, 0, false
    for cat in pairs(Movers.Tracked) do
        for _, pt in ipairs(Points.ByCategory()[cat] or {}) do
            if pt.map == map then
                local ok, entity = pcall(BG3Atlas.Live.Entity, pt.id)
                if Movers.CheckAlly(pt, ok and entity) then
                    joined = joined + 1
                    P.Log("companion, hidden: " .. P.Str(pt.name))
                end
                local pos = ok and entity and not Movers.IsAlly(pt) and P.Pos(entity)
                if pos then
                    local went, other = BG3Atlas.Place.Put(pt, pos[1], pos[2], pos[3])
                    moved = moved + (went and 1 or 0)
                    views = views or other
                end
            end
        end
    end
    if joined > 0 then
        Layer.ForceRebuild()
    elseif views then
        Layer.RequestRebuild()
    end
    if moved > 0 then
        P.Log("moved " .. moved .. " character icons to their live position")
    end
end

local function loop()
    local ok, err = pcall(step)
    if not ok then
        P.Log("movers failed: " .. P.Str(err))
    end
    Ext.Timer.WaitFor(Movers.PeriodMs, loop)
end

local started = false

Ext.Events.SessionLoaded:Subscribe(function()
    if not started then
        started = true
        Ext.Timer.WaitFor(Movers.PeriodMs, loop)
    end
end)
