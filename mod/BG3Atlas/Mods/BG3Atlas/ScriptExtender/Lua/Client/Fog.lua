local P = BG3Atlas.Probe

local Fog = {}
BG3Atlas.Fog = Fog

local function drawn(entry)
    local map = entry.image and P.Get(entry.image, "DataContext")
    return map ~= nil and P.Get(map, "IsShroudActive") ~= false
end

function Fog.Mask(entry, model, on)
    if not entry.fog or not entry.fogMask or not entry.noMask then
        return false
    end
    on = on and drawn(entry)
    if model.fog == on then
        return on
    end
    if not on and P.Get(entry.fog, "OpacityMask") == nil then
        model.fog = false
        return false
    end
    local ok, err = pcall(function()
        entry.fog.ClipToBounds = on
        entry.fog.OpacityMask = (on and entry.fogMask or entry.noMask).Fill
    end)
    if not ok then
        P.Log("fog mask failed: " .. P.Str(err))
        model.fog = false
        return false
    end
    model.fog = on
    return on
end
