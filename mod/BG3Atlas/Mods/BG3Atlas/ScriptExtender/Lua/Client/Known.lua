local P = BG3Atlas.Probe
local Points = BG3Atlas.Points

local Known = {}
BG3Atlas.Known = Known

Known.Channel = "BG3Atlas_Known"
Known.GoneChannel = "BG3Atlas_Gone"
Known.PeriodMs = 3000
Known.Batch = 100

local asked = nil

local function place(id, map)
    local away = Points.Away(id, map)
    if Points.CategoryOf(away) then
        id = away
    end
    return id, Points.CategoryOf(id)
end

local function markOnce(id)
    if BG3Atlas.Found.IsFound(id) or BG3Atlas.Found.IsBlocked(id) then
        return false
    end
    BG3Atlas.Found.SetFound(id, true)
    return true
end

function Known.Opened(text, map)
    local id, cat = place(text, map)
    return cat ~= nil and BG3Atlas.ClientEvents.Marks.open[cat] == true and markOnce(id)
end

function Known.Gone(text, map)
    local id, cat = place(text, map)
    return cat ~= nil and markOnce(id)
end

function Known.Body(text, map)
    local id, template, x, y, z, handle = text:match("^([^|]+)|([^|]*)|([%-%d%.]+)|([%-%d%.]+)|([%-%d%.]+)|([^|]*)$")
    x, y, z = tonumber(x), tonumber(y), tonumber(z)
    if not id or not x or not y or not z or Points.Has(id) or Points.Has(template) then
        return false
    end
    local ok, name = pcall(Ext.Loca.GetTranslatedString, handle)
    return BG3Atlas.Corpses.Place(map, id, x, y, z, ok and type(name) == "string" and name ~= "" and name or nil)
end

local handlers = {
    opened = { fn = Known.Opened, log = "auto found %d places opened before" },
    gone = { fn = Known.Gone, log = "auto found %d objects that are not in the world any more" },
    bodies = { fn = Known.Body, log = "added %d bodies far away" },
}

function Known.Handle(payload)
    local map = BG3Atlas.Layer.PlayerMap()
    local kind = type(payload) == "string" and payload:match("^(%a+)\n")
    if not map or not kind then
        return 0
    end
    local handler = handlers[kind]
    if not handler then
        return 0
    end
    local n = 0
    BG3Atlas.Found.Hold()
    local ok, err = pcall(function()
        for text in payload:sub(#kind + 2):gmatch("[^\n]+") do
            if handler.fn(text, map) then
                n = n + 1
            end
        end
    end)
    BG3Atlas.Found.Flush()
    if not ok then
        P.Log("known failed: " .. P.Str(err))
    end
    if n > 0 then
        P.Log(string.format(handler.log, n))
        BG3Atlas.Panel.MarkDirty()
        BG3Atlas.Layer.RequestRebuild()
    end
    return n
end

function Known.Ask()
    local map = BG3Atlas.World.Ready() and BG3Atlas.Layer.PlayerMap()
    if not map or not Points.HasMap(map) then
        return
    end
    if map ~= asked then
        asked = map
        Ext.ClientNet.PostMessageToServer(Known.Channel, map)
        return
    end
    local ids = BG3Atlas.Detect.Suspects(Known.Batch)
    if #ids > 0 then
        Ext.ClientNet.PostMessageToServer(Known.GoneChannel, table.concat(ids, "\n"))
    end
end

Ext.RegisterNetListener(Known.Channel, function(_, payload)
    Known.Handle(payload)
end)

local function loop()
    local ok, err = pcall(Known.Ask)
    if not ok then
        P.Log("known failed: " .. P.Str(err))
    end
    Ext.Timer.WaitFor(Known.PeriodMs, loop)
end

local started = false

Ext.Events.SessionLoaded:Subscribe(function()
    asked = nil
    if not started then
        started = true
        Ext.Timer.WaitFor(Known.PeriodMs, loop)
    end
end)
