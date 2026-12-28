local P = BG3Atlas.Probe

local Known = {}
BG3Atlas.Known = Known

Known.Channel = "BG3Atlas_Known"
Known.Batch = 100
Known.GoneChannel = "BG3Atlas_Gone"
Known.CacheMs = 10000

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

local alive = nil
local aliveAt = 0

local function everything()
    local now = Ext.Timer.MonotonicTime()
    if alive and now - aliveAt < Known.CacheMs then
        return alive
    end
    alive = {}
    aliveAt = now
    for _, component in ipairs({ "ServerItem", "ServerCharacter" }) do
        for _, e in ipairs(Ext.Entity.GetAllEntitiesWithComponent(component)) do
            local original = P.Get(e, "OriginalTemplate")
            local visual = P.Get(e, "GameObjectVisual")
            for _, id in pairs({ P.Uuid(e), original and P.Get(original, "OriginalTemplate"), visual and P.Get(visual, "RootTemplateId") }) do
                alive[id] = true
            end
        end
    end
    return alive
end

function Known.Gone(ids)
    local known = everything()
    local out = {}
    for _, id in ipairs(ids) do
        if not known[id] then
            out[#out + 1] = id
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

Ext.RegisterNetListener(Known.GoneChannel, function(_, payload)
    local ids = {}
    for id in (type(payload) == "string" and payload or ""):gmatch("[^\n]+") do
        ids[#ids + 1] = id
    end
    local ok, gone = pcall(Known.Gone, ids)
    if ok then
        send("gone", gone)
    else
        P.Log("gone check failed: " .. P.Str(gone))
    end
end)

Ext.Events.SessionLoaded:Subscribe(function()
    alive = nil
end)
