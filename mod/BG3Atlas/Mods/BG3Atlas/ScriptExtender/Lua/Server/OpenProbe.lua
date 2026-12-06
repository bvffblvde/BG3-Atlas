local P = BG3Atlas.Probe

local OpenProbe = {}
BG3Atlas.OpenProbe = OpenProbe

OpenProbe.Events = {
    { "Opened", 1 },
    { "Closed", 1 },
    { "UseStarted", 2 },
    { "UseFinished", 3 },
    { "RequestCanLoot", 2 },
    { "CharacterLootedCharacter", 2 },
    { "TreasureGenerated", 1 },
    { "DialogStarted", 2 },
    { "DialogEnded", 2 },
    { "DialogActorJoined", 4 },
    { "DialogActorLeft", 4 },
}
OpenProbe.MaxLines = 300

local lines = 0

local function describe(v)
    local s = P.Str(v)
    if type(v) ~= "string" or not s:match("%x%x%x%x%x%x%x%x%-%x%x%x%x%-") then
        return s
    end
    local name = "?"
    pcall(function()
        name = Osi.ResolveTranslatedString(Osi.GetDisplayName(v))
    end)
    local container = "?"
    pcall(function()
        container = P.Str(Osi.IsContainer(v))
    end)
    return s .. " [" .. P.Str(name) .. ", container " .. container .. "]"
end

for _, ev in ipairs(OpenProbe.Events) do
    local name, arity = ev[1], ev[2]
    local ok, err = pcall(Ext.Osiris.RegisterListener, name, arity, "after", function(...)
        if lines >= OpenProbe.MaxLines then
            return
        end
        lines = lines + 1
        local parts = {}
        for i = 1, select("#", ...) do
            parts[#parts + 1] = describe((select(i, ...)))
        end
        P.Log("osiris " .. name .. ": " .. table.concat(parts, " | "))
    end)
    P.Log("open probe " .. name .. "/" .. arity .. ": " .. (ok and "listening" or ("failed " .. P.Str(err))))
end
