local P = BG3Atlas.Probe

local Holders = {}
BG3Atlas.Holders = Holders

Holders.Channel = "BG3Atlas_Holders"
Holders.RepairChannel = "BG3Atlas_Repair"
Holders.RepairBatch = 100

local held = {}

local function nameHandle(entity)
    local display = P.Get(entity, "DisplayName")
    local key = display and P.Get(display, "NameKey")
    local handle = key and P.Get(key, "Handle")
    local text = handle and P.Get(handle, "Handle")
    return type(text) == "string" and text or ""
end

local function dead(entity)
    local health = P.Get(entity, "Health")
    local hp = health and P.Get(health, "Hp")
    return type(hp) == "number" and hp <= 0
end

local function line(id, entity, name)
    local pos = P.Pos(entity)
    if not pos then
        return nil
    end
    local level = P.Get(entity, "Level")
    local map = level and P.Get(level, "LevelName") or ""
    local on = P.Get(entity, "OffStage") == nil
    return string.format("%s|%.1f|%.1f|%.1f|%d|%s|%s", id, pos[1], pos[2], pos[3], on and 1 or 0, name, map)
end

function Holders.Describe(id)
    local entity = Ext.Entity.Get(id)
    if not entity then
        return nil
    end
    if P.Get(entity, "ServerCharacter") then
        if dead(entity) or P.Get(entity, "PartyMember") then
            return nil
        end
        return line(id, entity, "")
    end
    local holder, ours = BG3Atlas.Owner.Outer(entity)
    if ours then
        return nil
    end
    if holder then
        held[id] = true
        return line(id, holder, nameHandle(holder))
    end
    if held[id] then
        held[id] = nil
        return line(id, entity, "")
    end
    return nil
end

function Holders.NeverTaken(id)
    if not id:match("^%x+%-%x+%-%x+%-%x+%-%x+$") then
        return false
    end
    local ok, entity = pcall(Ext.Entity.Get, id)
    if not ok or not entity or not P.Get(entity, "ServerItem") then
        return false
    end
    local holder, ours = BG3Atlas.Owner.Outer(entity)
    return holder ~= nil and not ours and P.Get(holder, "ServerItem") ~= nil and P.Get(holder, "HasOpened") == nil
end

Ext.RegisterNetListener(Holders.RepairChannel, function(_, map)
    local ids = BG3Atlas.Found.Repair(map, Holders.NeverTaken)
    for i = 1, #ids, Holders.RepairBatch do
        Ext.ServerNet.BroadcastMessage(Holders.RepairChannel, table.concat(ids, ",", i, math.min(#ids, i + Holders.RepairBatch - 1)))
    end
    if #ids > 0 then
        P.Log("removed " .. #ids .. " wrong found marks on " .. map)
    end
end)

Ext.RegisterNetListener(Holders.Channel, function(_, payload)
    if type(payload) ~= "string" then
        return
    end
    local out = {}
    for id in payload:gmatch("[^,]+") do
        local ok, text = pcall(Holders.Describe, id)
        if ok and text then
            out[#out + 1] = text
        end
    end
    if #out > 0 then
        Ext.ServerNet.BroadcastMessage(Holders.Channel, table.concat(out, "\n"))
    end
end)

Ext.Events.SessionLoaded:Subscribe(function()
    held = {}
end)
