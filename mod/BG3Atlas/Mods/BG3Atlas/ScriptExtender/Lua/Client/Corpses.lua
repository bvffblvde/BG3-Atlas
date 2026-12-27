local P = BG3Atlas.Probe
local stale = false
local Points = BG3Atlas.Points

local Corpses = {}
BG3Atlas.Corpses = Corpses

Corpses.Category = "fallen"
Corpses.PeriodMs = 5000
Corpses.MaxPerStep = 40

function Corpses.Candidate(info)
    if not info.character or type(info.hp) ~= "number" or info.hp > 0 then
        return false
    end
    return not info.party and not info.static and not info.summon
end

local seen = {}

local function displayName(entity)
    local name = nil
    pcall(function()
        local dn = entity.DisplayName
        name = Ext.Loca.GetTranslatedString(dn.NameKey.Handle.Handle)
    end)
    if type(name) ~= "string" or name == "" then
        return nil
    end
    return name
end

local function step()
    if not BG3Atlas.World.Ready() then
        return
    end
    local Layer = BG3Atlas.Layer
    local map = Layer and Layer.PlayerMap()
    if not map or not Points.HasMap(map) then
        return
    end
    local added = 0
    for _, e in ipairs(Ext.Entity.GetAllEntitiesWithComponent("ClientCharacter")) do
        if added >= Corpses.MaxPerStep then
            break
        end
        local id = P.Uuid(e)
        if id and not seen[id] then
            local health = P.Get(e, "Health")
            local info = {
                character = P.Get(e, "ClientCharacter") ~= nil,
                hp = health and P.Get(health, "Hp"),
                party = P.Get(e, "PartyMember") ~= nil,
                static = BG3Atlas.Live.Point(id) ~= nil,
                summon = P.Get(e, "IsSummon") ~= nil,
            }
            if Corpses.Candidate(info) then
                seen[id] = true
                local pos = P.Pos(e)
                local lx, ly = nil, nil
                if pos then
                    lx, ly = Points.ToLocal(map, pos[1], pos[3])
                end
                if lx and ly then
                    local building, floor = BG3Atlas.Submaps.Assign(map, pos[1], pos[2], pos[3])
                    local text = BG3Atlas.Locale.Text(BG3Atlas.Settings.Language())
                    local name = displayName(e) or text.corpse
                    local pt = { id = id, x = lx, y = ly, name = name, nameRu = name, flags = 0, submap = building, floor = floor, map = map }
                    if Points.AddDynamic(Corpses.Category, pt) then
                        BG3Atlas.Detect.Add({ id = id, cat = Corpses.Category, map = map, x = lx, y = ly, name = name })
                        added = added + 1
                    end
                end
            end
        end
    end
    stale = stale or added > 0
    if stale and BG3Atlas.Settings.IsEnabled(Corpses.Category) then
        stale = false
        Layer.RequestRebuild()
    end
    if added > 0 then
        if BG3Atlas.Panel then
            BG3Atlas.Panel.MarkDirty()
        end
        P.Log("added " .. added .. " bodies of the fallen to the map")
    end
end

local function loop()
    local ok, err = pcall(step)
    if not ok then
        P.Log("corpses failed: " .. P.Str(err))
    end
    Ext.Timer.WaitFor(Corpses.PeriodMs, loop)
end

local started = false

Ext.Events.SessionLoaded:Subscribe(function()
    seen = {}
    if not started then
        started = true
        Ext.Timer.WaitFor(Corpses.PeriodMs, loop)
    end
end)
