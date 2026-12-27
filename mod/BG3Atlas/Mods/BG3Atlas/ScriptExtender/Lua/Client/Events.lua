local P = BG3Atlas.Probe

local ClientEvents = {}
BG3Atlas.ClientEvents = ClientEvents

ClientEvents.Channel = "BG3Atlas_Events"
ClientEvents.Marks = {
    open = { chest = true, container = true, remains = true, fallen = true, hidden_stash = true, locked_door = true, trap = true },
    use = { lever = true, hidden_stash = true, trap = true },
    disarm = { trap = true },
    gone = { trap = true, hidden_stash = true, chest = true, container = true, remains = true },
    talk = { trader = true, quest_npc = true, animal = true },
}

function ClientEvents.Handle(payload)
    if type(payload) ~= "string" then
        return false
    end
    local kind, id = payload:match("^(%a+):(.+)$")
    local allowed = kind and ClientEvents.Marks[kind]
    if not allowed then
        return false
    end
    local map = BG3Atlas.Layer.PlayerMap()
    local away = map and BG3Atlas.Points.Away(id, map)
    if away and BG3Atlas.Points.CategoryOf(away) then
        id = away
    end
    local cat = BG3Atlas.Points.CategoryOf(id)
    if not cat or not allowed[cat] then
        return false
    end
    BG3Atlas.Found.SetFound(id, true)
    P.Log("auto found " .. cat .. " " .. P.Str(id) .. " (" .. kind .. ")")
    return true
end

Ext.RegisterNetListener(ClientEvents.Channel, function(_, payload)
    local ok, err = pcall(ClientEvents.Handle, payload)
    if not ok then
        P.Log("events failed: " .. P.Str(err))
    end
end)
