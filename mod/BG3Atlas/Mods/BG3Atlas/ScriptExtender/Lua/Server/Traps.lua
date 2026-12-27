local Traps = {}
BG3Atlas.Traps = Traps

Traps.Channel = "BG3Atlas_Traps"

function Traps.Idle(id)
    if not id:match("^%x+%-%x+%-%x+%-%x+%-%x+$") then
        return false
    end
    local ok, idle = pcall(function()
        return Ext.Entity.Get(id) ~= nil and Osi.IsTrapArmed(id) == 0
    end)
    return ok and idle
end

Ext.RegisterNetListener(Traps.Channel, function(_, payload)
    if type(payload) ~= "string" then
        return
    end
    for id in payload:gmatch("[^,]+") do
        if Traps.Idle(id) then
            BG3Atlas.Events.Send("disarm", id)
        end
    end
end)
