local Found = {}
BG3Atlas.Found = Found

Found.ModUuid = "09fefa51-cb5f-4d58-802e-fd6fb192e748"
Found.Var = "Found"
Found.Channel = "BG3Atlas_Found"

Ext.Vars.RegisterModVariable(Found.ModUuid, Found.Var, {
    Server = true,
    Client = true,
    WriteableOnServer = true,
    WriteableOnClient = true,
    SyncToClient = true,
    SyncToServer = true,
})

local cache = nil
local autos = {}
local held = nil
local synced = false
local version = 0

local function vars()
    local ok, v = pcall(Ext.Vars.GetModVariables, Found.ModUuid)
    if ok then
        return v
    end
    return nil
end

local function load()
    if cache and synced then
        return cache
    end
    local v = vars()
    local stored = v and v[Found.Var]
    if type(stored) == "table" then
        local fresh = {}
        for id, on in pairs(stored) do
            if type(on) == "boolean" then
                fresh[id] = on
            end
        end
        if cache then
            for id, on in pairs(cache) do
                if not (autos[id] and fresh[id] == false) then
                    fresh[id] = on
                end
            end
            version = version + 1
        end
        cache = fresh
        synced = true
    elseif not cache then
        cache = {}
    end
    return cache
end

local codes = { on = true, auto = true, off = false, clear = "clear" }

function Found.Encode(id, value, auto)
    local code = "clear"
    if value == true then
        code = auto and "auto" or "on"
    elseif value == false then
        code = "off"
    end
    return code .. ":" .. id
end

function Found.Decode(payload)
    if type(payload) ~= "string" then
        return nil
    end
    local code, id = payload:match("^(%a+):(.+)$")
    local value = codes[code]
    if not id or value == nil then
        return nil
    end
    if value == "clear" then
        return id, nil
    end
    return id, value, code == "auto"
end

function Found.Apply(stored, id, value, auto)
    if auto and type(stored) == "table" and stored[id] == false then
        return stored
    end
    local copy = {}
    if type(stored) == "table" then
        for k, on in pairs(stored) do
            copy[k] = on
        end
    end
    copy[id] = value
    return copy
end

Found.Batch = 100

function Found.ApplyMany(stored, ids)
    local copy = {}
    if type(stored) == "table" then
        for k, on in pairs(stored) do
            copy[k] = on
        end
    end
    for _, id in ipairs(ids) do
        if copy[id] ~= false then
            copy[id] = true
        end
    end
    return copy
end

function Found.DecodeMany(payload)
    local list = type(payload) == "string" and payload:match("^many:(.+)$")
    if not list then
        return nil
    end
    local ids = {}
    for id in list:gmatch("[^,]+") do
        ids[#ids + 1] = id
    end
    return ids
end

function Found.Prime()
    load()
end

function Found.IsFound(id)
    return load()[id] == true
end

function Found.IsBlocked(id)
    return load()[id] == false
end

local function store(id, value, auto)
    local set = load()
    if set[id] == value then
        return
    end
    set[id] = value
    autos[id] = auto or nil
    version = version + 1
    if Ext.IsClient() then
        if held and auto and value then
            held[#held + 1] = id
            return
        end
        local ok, err = pcall(Ext.ClientNet.PostMessageToServer, Found.Channel, Found.Encode(id, value, auto))
        if not ok and BG3Atlas.Probe then
            BG3Atlas.Probe.Log("found message failed: " .. tostring(err))
        end
        return
    end
    local v = vars()
    if v then
        v[Found.Var] = Found.Apply(v[Found.Var], id, value, auto)
    end
end

function Found.Hold()
    held = held or {}
end

function Found.Flush()
    local ids = held or {}
    held = nil
    for i = 1, #ids, Found.Batch do
        Ext.ClientNet.PostMessageToServer(Found.Channel, "many:" .. table.concat(ids, ",", i, math.min(#ids, i + Found.Batch - 1)))
    end
end

function Found.SetFound(id, on)
    local set = load()
    if set[id] == false and on then
        return
    end
    if (set[id] == true) == (on == true) then
        return
    end
    store(id, on and true or nil, true)
end

function Found.Toggle(id)
    local on = not Found.IsFound(id)
    store(id, on)
    return on
end

function Found.Forget(ids)
    local set = load()
    for _, id in ipairs(ids) do
        set[id] = nil
        autos[id] = nil
    end
    version = version + 1
end

function Found.Repair(map, wrong)
    local v = vars()
    local stored = v and v[Found.Var]
    local key = "repaired:" .. map
    if type(stored) ~= "table" or stored[key] then
        return {}
    end
    local copy, out = {}, {}
    for id, on in pairs(stored) do
        if on == true and wrong(id) then
            out[#out + 1] = id
        else
            copy[id] = on
        end
    end
    copy[key] = true
    v[Found.Var] = copy
    return out
end

function Found.Version()
    return version
end

function Found.Reset()
    cache = nil
    autos = {}
    held = nil
    synced = false
    version = version + 1
end

if Ext.IsServer() then
    Ext.RegisterNetListener(Found.Channel, function(_, payload)
        local many = Found.DecodeMany(payload)
        local all = many and vars()
        if all then
            all[Found.Var] = Found.ApplyMany(all[Found.Var], many)
            return
        end
        local id, value, auto = Found.Decode(payload)
        if not id then
            return
        end
        local v = vars()
        if v then
            v[Found.Var] = Found.Apply(v[Found.Var], id, value, auto)
            if BG3Atlas.Probe then
                BG3Atlas.Probe.Log("found saved on server " .. id .. " " .. tostring(value))
            end
        end
    end)
end

Ext.Events.SessionLoaded:Subscribe(function()
    Found.Reset()
end)
