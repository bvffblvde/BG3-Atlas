local Moved = {}
BG3Atlas.Moved = Moved

Moved.ModUuid = "09fefa51-cb5f-4d58-802e-fd6fb192e748"
Moved.Var = "Moved"
Moved.Channel = "BG3Atlas_Moved"

Ext.Vars.RegisterModVariable(Moved.ModUuid, Moved.Var, {
    Server = true,
    Client = true,
    WriteableOnServer = true,
    WriteableOnClient = true,
    SyncToClient = true,
    SyncToServer = true,
})

local cache = {}

local function round(v)
    return math.floor(v * 10 + 0.5) / 10
end

local function vars()
    local ok, v = pcall(Ext.Vars.GetModVariables, Moved.ModUuid)
    if ok then
        return v
    end
    return nil
end

function Moved.Decode(payload)
    if type(payload) ~= "string" then
        return nil
    end
    local id, x, y = payload:match("^([^|]+)|([%-%d%.]+)|([%-%d%.]+)$")
    x, y = tonumber(x), tonumber(y)
    if not id or not x or not y then
        return nil
    end
    return id, x, y
end

local function fmt(v)
    local s = string.format("%.1f", v)
    return (s:gsub("%.0$", ""))
end

function Moved.Get(id)
    local hit = cache[id]
    if hit then
        return hit[1], hit[2]
    end
    local v = vars()
    local stored = v and v[Moved.Var]
    local raw = type(stored) == "table" and stored[id]
    if type(raw) ~= "string" then
        return nil
    end
    local _, x, y = Moved.Decode(id .. "|" .. raw)
    if not x then
        return nil
    end
    cache[id] = { x, y }
    return x, y
end

function Moved.Set(id, x, y)
    x, y = round(x), round(y)
    cache[id] = { x, y }
    local ok = pcall(Ext.ClientNet.PostMessageToServer, Moved.Channel, id .. "|" .. fmt(x) .. "|" .. fmt(y))
    if not ok and BG3Atlas.Probe then
        BG3Atlas.Probe.Log("moved message failed for " .. tostring(id))
    end
end

function Moved.Reset()
    cache = {}
end

if Ext.IsServer() then
    Ext.RegisterNetListener(Moved.Channel, function(_, payload)
        local id, x, y = Moved.Decode(payload)
        if not id then
            return
        end
        local v = vars()
        if not v then
            return
        end
        local copy = {}
        if type(v[Moved.Var]) == "table" then
            for k, val in pairs(v[Moved.Var]) do
                copy[k] = val
            end
        end
        copy[id] = fmt(x) .. "|" .. fmt(y)
        v[Moved.Var] = copy
    end)
end

Ext.Events.SessionLoaded:Subscribe(function()
    Moved.Reset()
end)
