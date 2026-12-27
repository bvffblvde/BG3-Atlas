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

function Movers.AllyKey(id)
    return "ally:" .. id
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

local touched = {}

local function remember(pt)
    if not touched[pt] then
        touched[pt] = { pt.x, pt.y }
    end
end

function Movers.Restore(pt)
    if pt._restored then
        return false
    end
    pt._restored = true
    local x, y = BG3Atlas.Moved.Get(pt.id)
    if not x or (x == pt.x and y == pt.y) then
        return false
    end
    remember(pt)
    pt.x, pt.y = x, y
    BG3Atlas.Layer.MovePoint(pt)
    return true
end

function Movers.ResetAll()
    for pt, orig in pairs(touched) do
        pt.x, pt.y = orig[1], orig[2]
        pt._restored = nil
        BG3Atlas.Layer.MovePoint(pt)
    end
    touched = {}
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
    local moved, joined = 0, 0
    for cat in pairs(Movers.Tracked) do
        for _, pt in ipairs(Points.ByCategory()[cat] or {}) do
            if pt.map == map then
                Movers.Restore(pt)
                local ok, entity = pcall(BG3Atlas.Live.Entity, pt.id)
                if Movers.CheckAlly(pt, ok and entity) then
                    joined = joined + 1
                    P.Log("companion, hidden: " .. P.Str(pt.name))
                end
                local pos = ok and entity and not Movers.IsAlly(pt) and P.Pos(entity)
                if pos then
                    local lx, ly = Points.ToLocal(map, pos[1], pos[3])
                    if lx and Movers.Moved(pt, lx, ly, Movers.MinMove) then
                        remember(pt)
                        pt.x, pt.y = lx, ly
                        BG3Atlas.Moved.Set(pt.id, lx, ly)
                        Layer.MovePoint(pt)
                        moved = moved + 1
                    end
                end
            end
        end
    end
    if joined > 0 then
        Layer.ForceRebuild()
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
    Movers.ResetAll()
    if not started then
        started = true
        Ext.Timer.WaitFor(Movers.PeriodMs, loop)
    end
end)
