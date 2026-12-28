local P = BG3Atlas.Probe

local Events = {}
BG3Atlas.Events = Events

Events.Channel = "BG3Atlas_Events"

function Events.Uuid(guid)
    if type(guid) ~= "string" then
        return nil
    end
    return guid:match("(%x%x%x%x%x%x%x%x%-%x%x%x%x%-%x%x%x%x%-%x%x%x%x%-%x%x%x%x%x%x%x%x%x%x%x%x)$")
end

local function original(id)
    local ok, template = pcall(function()
        return Ext.Entity.Get(id).OriginalTemplate.OriginalTemplate
    end)
    return ok and template ~= id and Events.Uuid(template) or nil
end

Events.Original = original

local function send(kind, guid)
    local id = Events.Uuid(guid)
    if id then
        Ext.ServerNet.BroadcastMessage(Events.Channel, kind .. ":" .. id)
        local template = original(id)
        if template then
            Ext.ServerNet.BroadcastMessage(Events.Channel, kind .. ":" .. template)
        end
    end
end

Events.Send = send

local function yes(fn, guid)
    local ok, r = pcall(fn, guid)
    return ok and r == 1
end

local dialogs = {}

local function dialog(instance)
    local key = tostring(instance)
    local d = dialogs[key]
    if not d then
        d = { actors = {}, player = false, told = {} }
        dialogs[key] = d
    end
    return d
end

local function tell(d, actor)
    if not d.told[actor] then
        d.told[actor] = true
        send("talk", actor)
    end
end

local function listen(name, arity, fn)
    local ok, err = pcall(Ext.Osiris.RegisterListener, name, arity, "after", fn)
    if not ok then
        P.Log("events: cannot listen to " .. name .. ": " .. P.Str(err))
    end
end

listen("UseStarted", 2, function(character, item)
    if yes(Osi.IsPlayer, character) then
        send(yes(Osi.IsContainer, item) and "open" or "use", item)
    end
end)

listen("CharacterLootedCharacter", 2, function(character, body)
    if yes(Osi.IsPlayer, character) then
        send("open", body)
    end
end)

listen("Opened", 1, function(item)
    if not yes(Osi.IsContainer, item) then
        send("open", item)
    end
end)

listen("AttemptedDisarm", 4, function(item, _, _tool, success)
    if success == 1 then
        send("disarm", item)
    end
end)

listen("DestroyedBy", 4, function(item)
    send("gone", item)
end)

listen("DialogActorJoined", 4, function(_, instance, actor)
    local d = dialog(instance)
    if yes(Osi.IsPlayer, actor) then
        d.player = true
        for _, other in ipairs(d.actors) do
            tell(d, other)
        end
        return
    end
    d.actors[#d.actors + 1] = actor
    if d.player then
        tell(d, actor)
    end
end)

listen("DialogEnded", 2, function(_, instance)
    dialogs[tostring(instance)] = nil
end)
