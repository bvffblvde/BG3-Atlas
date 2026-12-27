local P = BG3Atlas.Probe

local Fights = {}
BG3Atlas.ServerFights = Fights

Fights.Channel = "BG3Atlas_Fights"
Fights.Var = "Fights"
Fights.Away = 40
Fights.RescanMs = 60000

Ext.Vars.RegisterModVariable(BG3Atlas.Found.ModUuid, Fights.Var, {
    Server = true,
    Client = false,
    WriteableOnServer = true,
    WriteableOnClient = false,
    SyncToClient = false,
    SyncToServer = false,
})

local origins = {}
local rows = {}
for _, entry in ipairs(Ext.Require("Client/Data/Maps.lua")) do
    local map = entry[1]
    local ok, list = pcall(Ext.Require, "Client/Data/Fights_" .. map .. ".lua")
    origins[map] = { x = entry[2], z = entry[3] }
    rows[map] = ok and type(list) == "table" and list or {}
end

local instances = nil
local scanned = -Fights.RescanMs

local function scan()
    local now = Ext.Timer.MonotonicTime()
    if instances and now - scanned < Fights.RescanMs then
        return
    end
    scanned = now
    instances = {}
    for _, e in ipairs(Ext.Entity.GetAllEntitiesWithComponent("ServerCharacter")) do
        local original = P.Get(e, "OriginalTemplate")
        local template = original and P.Get(original, "OriginalTemplate")
        if template then
            instances[template] = P.Uuid(e)
        end
    end
end

local function find(id)
    local entity = Ext.Entity.Get(id)
    if entity then
        return entity
    end
    scan()
    return instances[id] and Ext.Entity.Get(instances[id]) or nil
end

function Fights.Member(id, map, x, z, reach)
    local entity = find(id)
    if not entity then
        return "unknown"
    end
    local health = P.Get(entity, "Health")
    local hp = health and P.Get(health, "Hp")
    if P.Get(entity, "PartyMember") then
        return "joined"
    end
    if type(hp) == "number" and hp <= 0 then
        return "dead"
    end
    local level = P.Get(entity, "Level")
    if level and P.Get(level, "LevelName") ~= map then
        return "left"
    end
    if P.Get(entity, "OffStage") then
        return "off"
    end
    local pos = P.Pos(entity)
    if pos and (pos[1] - x) ^ 2 + (pos[3] - z) ^ 2 > reach * reach then
        return "left"
    end
    return "here"
end

function Fights.State(members, seen)
    local n = { here = 0, off = 0, dead = 0, left = 0, joined = 0, unknown = 0 }
    for _, m in ipairs(members) do
        n[m] = n[m] + 1
    end
    if n.here > 0 then
        return "here"
    end
    if n.unknown == #members then
        return "unknown"
    end
    if n.off > 0 then
        return (seen or n.dead + n.left + n.joined > 0) and "over" or "later"
    end
    return "over"
end

function Fights.Check(map)
    local o = origins[map]
    if not o then
        return ""
    end
    local v = Ext.Vars.GetModVariables(BG3Atlas.Found.ModUuid)
    local stored = v[Fights.Var] or {}
    local fresh = {}
    local added = false
    local out = {}
    for _, row in ipairs(rows[map]) do
        local members = {}
        local x, z = row[2] + o.x, o.z - row[3]
        for i, id in ipairs(row[12] or {}) do
            local ok, status = pcall(Fights.Member, id, map, x, z, row[4] + Fights.Away)
            members[i] = ok and status or "unknown"
        end
        local state = Fights.State(members, stored[row[1]])
        if state == "here" and not stored[row[1]] then
            fresh[row[1]] = true
            added = true
        end
        if state == "over" or state == "later" then
            out[#out + 1] = state .. ":" .. row[1]
        end
    end
    if added then
        for id in pairs(stored) do
            fresh[id] = true
        end
        v[Fights.Var] = fresh
    end
    return map .. "|" .. table.concat(out, ",")
end

Ext.RegisterNetListener(Fights.Channel, function(_, map)
    local ok, text = pcall(Fights.Check, map)
    if ok then
        Ext.ServerNet.BroadcastMessage(Fights.Channel, text)
    else
        P.Log("fights failed: " .. P.Str(text))
    end
end)

Ext.Events.SessionLoaded:Subscribe(function()
    instances = nil
    scanned = -Fights.RescanMs
end)
