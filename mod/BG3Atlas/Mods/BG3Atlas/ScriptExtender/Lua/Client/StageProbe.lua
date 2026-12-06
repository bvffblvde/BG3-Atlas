local P = BG3Atlas.Probe

local StageProbe = {}
BG3Atlas.StageProbe = StageProbe

StageProbe.Ids = {
    ["88ddc51d-2f1c-4871-9c5b-550ff0437cfc"] = "Deathstalker Mantle",
    ["39fed5b1-1f0b-40d4-96bb-14bd45901c97"] = "Ring of Evasion",
    ["e27514b7-5692-4667-b81f-5e17d4a87730"] = "Storage Box",
}
StageProbe.PeriodMs = 5000

local logged = {}

local function probe()
    for id, label in pairs(StageProbe.Ids) do
        if not logged[id] then
            local ok, entity = pcall(Ext.Entity.Get, id)
            if ok and entity then
                local names = {}
                pcall(function()
                    for _, n in pairs(entity:GetAllComponentNames(false)) do
                        names[#names + 1] = P.Str(n)
                    end
                end)
                table.sort(names)
                logged[id] = true
                P.Log("stage probe " .. label .. " " .. id .. ": " .. #names .. " components: " .. table.concat(names, ","))
            end
        end
    end
end

local function loop()
    pcall(probe)
    Ext.Timer.WaitFor(StageProbe.PeriodMs, loop)
end

local started = false

Ext.Events.SessionLoaded:Subscribe(function()
    logged = {}
    if not started then
        started = true
        Ext.Timer.WaitFor(StageProbe.PeriodMs, loop)
    end
end)
