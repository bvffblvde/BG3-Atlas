local P = BG3Atlas.Probe
local Points = BG3Atlas.Points

local Live = {}
BG3Atlas.Live = Live

Live.PeriodMs = 3000
Live.CopyRadius = 100

local copied = 32
local liveIds = {}
local pointIds = {}
local instances = {}
local known = false

function Live.Scan()
    for _, e in ipairs(Ext.Entity.GetAllEntitiesWithComponent("GameObjectVisual")) do
        local id = P.Uuid(e)
        if id and pointIds[id] == nil then
            local visual = P.Get(e, "GameObjectVisual")
            local template = visual and P.Get(visual, "RootTemplateId")
            if template and template ~= id then
                pointIds[id] = template
                liveIds[template] = id
                if Points.Has(template) then
                    instances[template] = instances[template] or {}
                    table.insert(instances[template], id)
                end
            else
                pointIds[id] = false
            end
        end
    end
    known = true
end

function Live.Known()
    return known
end

local function atPoint(pt, entity)
    if P.Get(entity, "InventoryMember") then
        return true
    end
    local pos = P.Pos(entity)
    if not pos then
        return false
    end
    local x, y = Points.ToLocal(pt.map, pos[1], pos[3])
    return x ~= nil and (x - pt.x) ^ 2 + (y - pt.y) ^ 2 <= Live.CopyRadius ^ 2
end

function Live.Entity(id)
    id = Points.Base(id)
    local pt = Points.Get(id)
    if pt and ((pt.flags or 0) & copied) ~= 0 then
        local own = Ext.Entity.Get(id)
        if own then
            return own
        end
        for _, live in ipairs(instances[id] or {}) do
            local entity = Ext.Entity.Get(live)
            if entity and atPoint(pt, entity) then
                return entity
            end
        end
        return nil
    end
    return Ext.Entity.Get(id) or (liveIds[id] and Ext.Entity.Get(liveIds[id])) or nil
end

function Live.Point(id)
    if Points.Has(id) then
        return id
    end
    local template = pointIds[id]
    if template and Points.Has(template) then
        return template
    end
    return nil
end

local function loop()
    if BG3Atlas.World.Ready() then
        local ok, err = pcall(Live.Scan)
        if not ok then
            P.Log("live ids failed: " .. P.Str(err))
        end
    end
    Ext.Timer.WaitFor(Live.PeriodMs, loop)
end

local started = false

Ext.Events.SessionLoaded:Subscribe(function()
    liveIds = {}
    pointIds = {}
    instances = {}
    known = false
    if not started then
        started = true
        Ext.Timer.WaitFor(Live.PeriodMs, loop)
    end
end)
