local P = BG3Atlas.Probe
local Points = BG3Atlas.Points

local Movers = {}
BG3Atlas.Movers = Movers

Movers.Tracked = { trader = true, quest_npc = true, boss = true, animal = true }
Movers.PeriodMs = 2000
Movers.MinMove = 3

function Movers.Moved(pt, x, y, min)
    local dx, dy = x - pt.x, y - pt.y
    return dx * dx + dy * dy > min * min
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
    local moved = 0
    for cat in pairs(Movers.Tracked) do
        for _, pt in ipairs(Points.ByCategory()[cat] or {}) do
            if pt.map == map then
                local ok, entity = pcall(Ext.Entity.Get, pt.id)
                local pos = ok and entity and P.Pos(entity)
                if pos then
                    local lx, ly = Points.ToLocal(map, pos[1], pos[3])
                    if lx and Movers.Moved(pt, lx, ly, Movers.MinMove) then
                        pt.x, pt.y = lx, ly
                        Layer.MovePoint(pt)
                        moved = moved + 1
                    end
                end
            end
        end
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
