local P = BG3Atlas.Probe
local Points = BG3Atlas.Points

local Holders = {}
BG3Atlas.Holders = Holders

Holders.Channel = "BG3Atlas_Holders"
Holders.RepairChannel = "BG3Atlas_Repair"
Holders.PeriodMs = 1000
Holders.BatchSize = 100
Holders.Beside = 1.4

Holders.Categories = {
    weapon_unique = true,
    armor_unique = true,
    accessory = true,
    scroll = true,
    book = true,
    key = true,
    ingredient = true,
    valuable = true,
    notable = true,
}

Holders.Travellers = { trader = true, quest_npc = true, animal = true }

local touched = {}
local closed = {}
local queue = {}
local cursor = 1
local repaired = {}

local function beside(id)
    local n = 0
    for i = 1, #id do
        n = (n * 31 + id:byte(i)) % 3600
    end
    local angle = math.rad(n / 10)
    return math.cos(angle) * Holders.Beside, math.sin(angle) * Holders.Beside
end

local function translated(handle)
    if handle == "" then
        return nil
    end
    local ok, text = pcall(Ext.Loca.GetTranslatedString, handle)
    if ok and type(text) == "string" and text ~= "" then
        return text
    end
    return nil
end

local function arrive(pt, map, x, y, z)
    local id = Points.Away(pt.id, map)
    local here = Points.Get(id)
    if here then
        local _, views = BG3Atlas.Place.Put(here, x, y, z)
        return views
    end
    local lx, ly = Points.ToLocal(map, x, z)
    if not lx then
        return false
    end
    local building, floor = BG3Atlas.Submaps.Assign(map, x, y, z)
    local copy = { id = id, x = lx, y = ly, name = pt.name, nameRu = pt.nameRu, flags = 0, submap = building, floor = floor, h = y, rarity = 0, cat = pt.cat, map = map }
    if not Points.AddDynamic(pt.cat, copy) then
        return false
    end
    BG3Atlas.Layer.ViewsChanged()
    BG3Atlas.Panel.MarkDirty()
    P.Log("came from another act: " .. P.Str(pt.name))
    return true
end

local function trading(pt, trades)
    if not pt or pt.cat ~= "trader" or (pt.shut == true) == not trades then
        return false
    end
    pt.shut = not trades
    closed[pt.id] = true
    return true
end

local function person(pt, map, level, x, y, z, on, trades)
    if level ~= map then
        return false
    end
    if pt.map ~= map then
        local here = Points.Get(Points.Away(pt.id, map))
        local changed = trading(here, trades)
        local welcome = here or trades or pt.cat ~= "trader"
        return on and welcome and Holders.Travellers[pt.cat] == true and not BG3Atlas.Movers.IsAlly(pt) and arrive(pt, map, x, y, z) or changed
    end
    local changed = trading(pt, trades)
    if BG3Atlas.Live.Entity(pt.id) then
        return changed
    end
    local _, views = BG3Atlas.Place.Put(pt, x, y, z)
    return views or changed
end

local function apply(text)
    local id, x, y, z, on, handle, level, tag = text:match("^([^|]+)|([%-%d%.]+)|([%-%d%.]+)|([%-%d%.]+)|([01])|([^|]*)|([^|]*)|([^|]*)$")
    x, y, z = tonumber(x), tonumber(y), tonumber(z)
    local pt = id and Points.Get(id)
    local map = BG3Atlas.Layer.PlayerMap()
    if not pt or not x or not y or not z or not map then
        return false
    end
    if BG3Atlas.Movers.Tracked[pt.cat] then
        return person(pt, map, level, x, y, z, on == "1", tag == "trade")
    end
    if pt.map ~= map then
        return false
    end
    if tag == "had" then
        P.Log("auto found " .. pt.cat .. " " .. P.Str(pt.name) .. " (the party had it)")
        BG3Atlas.Found.SetFound(id, true)
    end
    touched[id] = true
    local _, changed = BG3Atlas.Place.Put(pt, x, y, z, beside(id))
    local name = translated(handle)
    if pt.holder ~= name then
        pt.holder = name
        changed = true
    end
    if Points.SetOffstage(id, on == "0") then
        changed = true
    end
    return changed
end

function Holders.Handle(payload)
    if type(payload) ~= "string" then
        return
    end
    local changed = false
    for text in payload:gmatch("[^\n]+") do
        changed = apply(text) or changed
    end
    if changed then
        BG3Atlas.Layer.RequestRebuild()
    end
end

function Holders.Reset()
    for id in pairs(touched) do
        local pt = Points.Get(id)
        if pt then
            pt.holder = nil
            Points.SetOffstage(id, false)
        end
    end
    for id in pairs(closed) do
        local pt = Points.Get(id)
        if pt then
            pt.shut = nil
        end
    end
    touched = {}
    closed = {}
    repaired = {}
    queue = {}
    cursor = 1
    BG3Atlas.Place.Reset()
    Points.DropDynamic()
    BG3Atlas.Layer.RequestRebuild()
end

function Holders.Wanted(pt, map)
    if pt.dynamic then
        return false
    end
    if Holders.Categories[pt.cat] then
        return pt.map == map and not BG3Atlas.Found.IsFound(pt.id)
    end
    return BG3Atlas.Movers.Tracked[pt.cat] == true and (pt.map == map or Holders.Travellers[pt.cat] == true)
end

local function refill(map)
    queue = {}
    cursor = 1
    for _, list in pairs(Points.ByCategory()) do
        for _, pt in ipairs(list) do
            if Holders.Wanted(pt, map) then
                queue[#queue + 1] = pt.id
            end
        end
    end
end

function Holders.Ask()
    local map = BG3Atlas.Layer.PlayerMap()
    if not map or not BG3Atlas.World.Ready() then
        return
    end
    if not repaired[map] then
        repaired[map] = true
        Ext.ClientNet.PostMessageToServer(Holders.RepairChannel, map)
        return
    end
    if cursor > #queue then
        refill(map)
    end
    if #queue == 0 then
        return
    end
    local last = math.min(#queue, cursor + Holders.BatchSize - 1)
    Ext.ClientNet.PostMessageToServer(Holders.Channel, table.concat(queue, ",", cursor, last))
    cursor = last + 1
end

local function loop()
    local ok, err = pcall(Holders.Ask)
    if not ok then
        P.Log("holders failed: " .. P.Str(err))
    end
    Ext.Timer.WaitFor(Holders.PeriodMs, loop)
end

function Holders.Repair(payload)
    local ids = {}
    for id in payload:gmatch("[^,]+") do
        ids[#ids + 1] = id
    end
    BG3Atlas.Found.Forget(ids)
    BG3Atlas.Panel.MarkDirty()
end

Ext.RegisterNetListener(Holders.RepairChannel, function(_, payload)
    local ok, err = pcall(Holders.Repair, payload)
    if not ok then
        P.Log("repair failed: " .. P.Str(err))
    end
end)

Ext.RegisterNetListener(Holders.Channel, function(_, payload)
    local ok, err = pcall(Holders.Handle, payload)
    if not ok then
        P.Log("holders failed: " .. P.Str(err))
    end
end)

local started = false

Ext.Events.SessionLoaded:Subscribe(function()
    Holders.Reset()
    if not started then
        started = true
        Ext.Timer.WaitFor(Holders.PeriodMs, loop)
    end
end)
