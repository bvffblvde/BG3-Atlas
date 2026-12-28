local P = BG3Atlas.Probe
local Found = BG3Atlas.Found
local Points = BG3Atlas.Points

local Detect = {}
BG3Atlas.Detect = Detect

Detect.BatchSize = 150
Detect.PeriodMs = 250
Detect.NearRadius = 40
Detect.StatsMs = 60000
Detect.StepRadius = 1.5
Detect.StepHeight = 2
Detect.GoneMs = 10000
Detect.EmptyMs = 10000

local itemCategories = {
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

local containerCategories = {
    chest = true,
    container = true,
    remains = true,
    fallen = true,
}

local openable = {
    chest = true,
    container = true,
    remains = true,
    hidden_stash = true,
    locked_door = true,
    trap = true,
}

local placed = {
    chest = true,
    container = true,
    remains = true,
    trap = true,
    lever = true,
    locked_door = true,
}

local story = 8
local noted = 4 | story
local stepped = 16
local copied = 32

local queue = nil
local queueMap = nil
local cursor = 1
local seenInWorld = {}
local seenFull = {}
local missingSince = {}
local emptySince = {}
local running = false
local stats = {}
local lastStats = nil
local lastError = nil
local offstageChanged = false

local function resetStats()
    stats = { checked = 0, itemsSeen = 0, full = 0, empty = 0, unreadable = 0, missing = 0, marked = 0, left = 0, came = 0 }
end

resetStats()

function Detect.BuildQueue(byCategory, map)
    local out = {}
    for cat, list in pairs(byCategory) do
        if itemCategories[cat] or containerCategories[cat] or openable[cat] or placed[cat] or cat == "boss" then
            for _, pt in ipairs(list) do
                if pt.map == map then
                    out[#out + 1] = { id = pt.id, cat = cat, map = pt.map, x = pt.x, y = pt.y, name = pt.name, flags = pt.flags }
                end
            end
        end
    end
    return out
end

function Detect.Add(entry)
    if queue and queueMap == entry.map then
        queue[#queue + 1] = entry
        return true
    end
    return false
end

function Detect.Near(list, x, y, radius)
    local out = {}
    local r2 = radius * radius
    for _, e in ipairs(list) do
        local dx, dy = e.x - x, e.y - y
        if dx * dx + dy * dy <= r2 then
            out[#out + 1] = e
        end
    end
    return out
end

local function containerCount(entity)
    local owner = P.Get(entity, "InventoryOwner")
    local inv = owner and P.Get(owner, "PrimaryInventory")
    local container = inv and P.Get(inv, "InventoryContainer")
    local items = container and P.Get(container, "Items")
    if not items then
        return nil
    end
    local n = 0
    for _ in pairs(items) do
        n = n + 1
    end
    return n
end

function Detect.Stepped(plate, feet)
    for _, p in ipairs(feet) do
        local dx, dy, dz = p[1] - plate[1], p[2] - plate[2], p[3] - plate[3]
        if math.abs(dy) <= Detect.StepHeight and dx * dx + dz * dz <= Detect.StepRadius * Detect.StepRadius then
            return true
        end
    end
    return false
end

local feet = {}

local function readFeet()
    feet = {}
    for _, e in ipairs(Ext.Entity.GetAllEntitiesWithComponent("PartyMember")) do
        local pos = P.Get(e, "ClientCharacter") and P.Pos(e)
        if pos then
            feet[#feet + 1] = { pos[1], pos[2], pos[3] }
        end
    end
end

local function mark(entry, reason)
    Found.SetFound(entry.id, true)
    stats.marked = stats.marked + 1
    P.Log("auto found " .. entry.cat .. " " .. P.Str(entry.name) .. " (" .. reason .. ")")
end

local function goneForGood(entry, near, entity)
    if entry.cat ~= "trap" or ((entry.flags or 0) & noted) ~= 0 then
        return false
    end
    if entity then
        missingSince[entry.id] = nil
        return false
    end
    if not near then
        return false
    end
    local now = Ext.Timer.MonotonicTime()
    missingSince[entry.id] = missingSince[entry.id] or now
    return now - missingSince[entry.id] >= Detect.GoneMs
end

local suspects = {}
local suspected = {}

local function suspect(entry)
    if suspected[entry.id] or not (itemCategories[entry.cat] or containerCategories[entry.cat] or entry.cat == "hidden_stash") or ((entry.flags or 0) & (story | copied)) ~= 0 then
        return
    end
    local now = Ext.Timer.MonotonicTime()
    missingSince[entry.id] = missingSince[entry.id] or now
    if now - missingSince[entry.id] >= Detect.GoneMs then
        suspected[entry.id] = true
        suspects[#suspects + 1] = entry.id
    end
end

function Detect.Suspects(max)
    local out = {}
    while #suspects > 0 and #out < max do
        out[#out + 1] = table.remove(suspects)
    end
    return out
end

local function setOff(entry, off)
    if Points.SetOffstage(entry.id, off) then
        offstageChanged = true
        stats[off and "left" or "came"] = stats[off and "left" or "came"] + 1
    end
end

local function elsewhere(entry)
    if ((entry.flags or 0) & copied) == 0 or not BG3Atlas.Live.Known() then
        return false
    end
    local ok, entity = pcall(BG3Atlas.Live.Entity, entry.id)
    local off = not ok or not entity
    setOff(entry, off)
    return off
end

local function check(entry, near)
    if elsewhere(entry) then
        return
    end
    if Found.IsFound(entry.id) or Found.IsBlocked(entry.id) then
        return
    end
    stats.checked = stats.checked + 1
    local ok, entity = pcall(BG3Atlas.Live.Entity, entry.id)
    if not ok then
        entity = nil
    end
    if not entity then
        stats.missing = stats.missing + 1
        suspect(entry)
    elseif entry.cat ~= "trap" then
        missingSince[entry.id] = nil
    end
    if goneForGood(entry, near, entity) then
        mark(entry, "gone from world")
        return
    end
    if entity and placed[entry.cat] and ((entry.flags or 0) & noted) == 0 then
        local off = P.Get(entity, "OffStage") ~= nil
        setOff(entry, off)
        if off then
            return
        end
    end
    if entity and openable[entry.cat] and P.Get(entity, "HasOpened") then
        mark(entry, "opened before")
        return
    end
    if near and entity and ((entry.flags or 0) & stepped) ~= 0 then
        local plate = P.Pos(entity)
        if plate and Detect.Stepped(plate, feet) then
            mark(entry, "stepped on")
            return
        end
    end
    local carried = entity and (itemCategories[entry.cat] or containerCategories[entry.cat]) and P.Get(entity, "InventoryMember")
    if carried then
        if BG3Atlas.Owner.IsOurs(entity) then
            mark(entry, "in inventory")
        end
        return
    end
    if itemCategories[entry.cat] then
        if entity then
            local storyless = ((entry.flags or 0) & noted) == 0
            local off = P.Get(entity, "Transform") == nil or (storyless and P.Get(entity, "OffStage") ~= nil)
            setOff(entry, off)
            if not off then
                seenInWorld[entry.id] = true
                stats.itemsSeen = stats.itemsSeen + 1
            end
        elseif near and seenInWorld[entry.id] then
            mark(entry, "gone from world")
        end
    elseif containerCategories[entry.cat] then
        if not entity then
            return
        end
        local n = containerCount(entity)
        if n == nil then
            stats.unreadable = stats.unreadable + 1
        elseif n > 0 then
            stats.full = stats.full + 1
            seenFull[entry.id] = true
            emptySince[entry.id] = nil
        else
            stats.empty = stats.empty + 1
            if seenFull[entry.id] then
                mark(entry, "emptied")
            elseif entry.cat == "fallen" then
                local now = Ext.Timer.MonotonicTime()
                emptySince[entry.id] = emptySince[entry.id] or now
                if now - emptySince[entry.id] >= Detect.EmptyMs then
                    mark(entry, "nothing to take")
                end
            end
        end
    elseif entry.cat == "boss" and not BG3Atlas.Movers.IsAlly(entry) then
        local health = entity and P.Get(entity, "Health")
        local hp = health and P.Get(health, "Hp")
        if type(hp) == "number" and hp <= 0 then
            mark(entry, "dead")
        end
    end
end

Detect.Check = check

local function logStats()
    local now = Ext.Timer.MonotonicTime()
    if not lastStats then
        lastStats = now
        return
    end
    if now - lastStats < Detect.StatsMs then
        return
    end
    lastStats = now
    P.Log(string.format("detect %s: queue %d, checked %d, items seen %d, containers full %d empty %d unreadable %d, missing %d, marked %d, hidden until the story %d, appeared %d", P.Str(queueMap), queue and #queue or 0, stats.checked, stats.itemsSeen, stats.full, stats.empty, stats.unreadable, stats.missing, stats.marked, stats.left, stats.came))
    resetStats()
end

local function step()
    if not running then
        return
    end
    Found.Hold()
    local ok, err = pcall(function()
        if not BG3Atlas.World.Ready() then
            return
        end
        local map = BG3Atlas.Layer and BG3Atlas.Layer.PlayerMap()
        if not map or not Points.HasMap(map) then
            return
        end
        if map ~= queueMap or not queue then
            queue = Detect.BuildQueue(Points.ByCategory(), map)
            queueMap = map
            cursor = 1
            seenInWorld = {}
            seenFull = {}
            missingSince = {}
            emptySince = {}
            suspects = {}
            suspected = {}
        end
        local pos = BG3Atlas.Layer.PlayerPos()
        if pos then
            local lx, ly = Points.ToLocal(map, pos[1], pos[3])
            if lx then
                readFeet()
                for _, entry in ipairs(Detect.Near(queue, lx, ly, Detect.NearRadius)) do
                    check(entry, true)
                end
            end
        end
        local last = math.min(#queue, cursor + Detect.BatchSize - 1)
        for i = cursor, last do
            check(queue[i], false)
        end
        cursor = last + 1
        if cursor > #queue then
            cursor = 1
        end
        if offstageChanged and BG3Atlas.Layer then
            offstageChanged = false
            BG3Atlas.Layer.RequestRebuild()
        end
        logStats()
    end)
    Found.Flush()
    if not ok then
        local msg = P.Str(err)
        if msg ~= lastError then
            lastError = msg
            P.Log("detect failed: " .. msg)
        end
    end
    Ext.Timer.WaitForRealtime(Detect.PeriodMs, step)
end

function Detect.Start()
    if running then
        return
    end
    running = true
    step()
end

Ext.Events.SessionLoaded:Subscribe(function()
    seenInWorld = {}
    seenFull = {}
    missingSince = {}
    emptySince = {}
    suspects = {}
    suspected = {}
    queue = nil
    queueMap = nil
    Detect.Start()
end)
