local P = BG3Atlas.Probe
local Points = BG3Atlas.Points

local Live = {}
BG3Atlas.Live = Live

Live.PeriodMs = 3000

local liveIds = {}
local pointIds = {}

function Live.Scan()
    for _, e in ipairs(Ext.Entity.GetAllEntitiesWithComponent("GameObjectVisual")) do
        local id = P.Uuid(e)
        if id and pointIds[id] == nil then
            local visual = P.Get(e, "GameObjectVisual")
            local template = visual and P.Get(visual, "RootTemplateId")
            if template and template ~= id then
                pointIds[id] = template
                liveIds[template] = id
            else
                pointIds[id] = false
            end
        end
    end
end

function Live.Entity(id)
    id = Points.Base(id)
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
    if not started then
        started = true
        Ext.Timer.WaitFor(Live.PeriodMs, loop)
    end
end)
