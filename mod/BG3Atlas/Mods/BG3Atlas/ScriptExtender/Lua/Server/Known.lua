local P = BG3Atlas.Probe

local Known = {}
BG3Atlas.Known = Known

Known.Channel = "BG3Atlas_Known"
Known.Batch = 100
Known.GoneChannel = "BG3Atlas_Gone"
Known.CacheMs = 10000
Known.Chunk = 300
Known.ChunkMs = 50

function Known.Opened()
    local out = {}
    for _, e in ipairs(Ext.Entity.GetAllEntitiesWithComponent("HasOpened")) do
        local id = P.Uuid(e)
        if id then
            out[#out + 1] = id
            out[#out + 1] = BG3Atlas.Events.Original(id)
        end
    end
    return out
end

local function carries(entity)
    local owner = P.Get(entity, "InventoryOwner")
    local inventory = owner and P.Get(owner, "PrimaryInventory")
    local container = inventory and P.Get(inventory, "InventoryContainer")
    local items = container and P.Get(container, "Items")
    if not items then
        return false
    end
    for _ in pairs(items) do
        return true
    end
    return false
end

local function handleOf(entity)
    local display = P.Get(entity, "DisplayName")
    local key = display and P.Get(display, "NameKey")
    local handle = key and P.Get(key, "Handle")
    local text = handle and P.Get(handle, "Handle")
    return type(text) == "string" and text or ""
end

function Known.Body(entity, map)
    local health = P.Get(entity, "Health")
    local hp = health and P.Get(health, "Hp")
    if type(hp) ~= "number" or hp > 0 or P.Get(entity, "PartyMember") or P.Get(entity, "IsSummon") or P.Get(entity, "OffStage") then
        return nil
    end
    local level = P.Get(entity, "Level")
    local id, pos = P.Uuid(entity), P.Pos(entity)
    if not id or not pos or not level or P.Get(level, "LevelName") ~= map or not carries(entity) then
        return nil
    end
    return string.format("%s|%s|%.1f|%.1f|%.1f|%s", id, BG3Atlas.Events.Original(id) or "", pos[1], pos[2], pos[3], handleOf(entity))
end

function Known.Bodies(map)
    local out = {}
    for _, e in ipairs(Ext.Entity.GetAllEntitiesWithComponent("ServerCharacter")) do
        local ok, text = pcall(Known.Body, e, map)
        if ok and text then
            out[#out + 1] = text
        end
    end
    return out
end

local function send(kind, list)
    for i = 1, #list, Known.Batch do
        Ext.ServerNet.BroadcastMessage(Known.Channel, kind .. "\n" .. table.concat(list, "\n", i, math.min(#list, i + Known.Batch - 1)))
    end
end

Ext.RegisterNetListener(Known.Channel, function(_, map)
    if type(map) ~= "string" or map == "" then
        return
    end
    local ok, err = pcall(function()
        local opened, bodies = Known.Opened(), Known.Bodies(map)
        send("opened", opened)
        send("bodies", bodies)
        P.Log("told the client about " .. #opened .. " opened objects and " .. #bodies .. " bodies on " .. map)
    end)
    if not ok then
        P.Log("known failed: " .. P.Str(err))
    end
end)

local alive = nil
local aliveAt = 0
local walk = nil
local asked = {}

local function note(known, entity)
    local original = P.Get(entity, "OriginalTemplate")
    local visual = P.Get(entity, "GameObjectVisual")
    local id = P.Uuid(entity)
    for _, name in pairs({ id, original and P.Get(original, "OriginalTemplate"), visual and P.Get(visual, "RootTemplateId") }) do
        known[name] = true
    end
    return id ~= nil
end

local function answer()
    local out = {}
    for id in pairs(asked) do
        if not alive[id] and not Ext.Entity.Get(id) then
            out[#out + 1] = id
        end
    end
    asked = {}
    table.sort(out)
    send("gone", out)
end

local function step(job)
    if job ~= walk then
        return
    end
    local last = math.min(#job.list, job.at + Known.Chunk - 1)
    for i = job.at, last do
        job.named = job.named + (note(job.known, job.list[i]) and 1 or 0)
    end
    job.at = last + 1
    if job.at <= #job.list then
        Ext.Timer.WaitFor(Known.ChunkMs, function()
            step(job)
        end)
        return
    end
    walk = nil
    if job.named * 2 < #job.list then
        asked = {}
        P.Log("gone check gave up: " .. job.named .. " of " .. #job.list .. " objects have a name")
        return
    end
    alive = job.known
    aliveAt = Ext.Timer.MonotonicTime()
    answer()
end

function Known.Gone(ids)
    for _, id in ipairs(ids) do
        if not Ext.Entity.Get(id) then
            asked[id] = true
        end
    end
    if walk or next(asked) == nil then
        return
    end
    if alive and Ext.Timer.MonotonicTime() - aliveAt < Known.CacheMs then
        answer()
        return
    end
    walk = { list = {}, known = {}, at = 1, named = 0 }
    for _, component in ipairs({ "ServerItem", "ServerCharacter" }) do
        for _, e in ipairs(Ext.Entity.GetAllEntitiesWithComponent(component)) do
            walk.list[#walk.list + 1] = e
        end
    end
    step(walk)
end

Ext.RegisterNetListener(Known.GoneChannel, function(_, payload)
    local ids = {}
    for id in (type(payload) == "string" and payload or ""):gmatch("[^\n]+") do
        ids[#ids + 1] = id
    end
    local ok, err = pcall(Known.Gone, ids)
    if not ok then
        walk = nil
        P.Log("gone check failed: " .. P.Str(err))
    end
end)

Ext.Events.SessionLoaded:Subscribe(function()
    alive = nil
    walk = nil
    asked = {}
end)
