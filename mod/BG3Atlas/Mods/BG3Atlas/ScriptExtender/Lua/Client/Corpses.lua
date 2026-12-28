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

function Corpses.Place(map, id, x, y, z, name)
    if seen[id] then
        return false
    end
    seen[id] = true
    local lx, ly = Points.ToLocal(map, x, z)
    if not lx or not ly then
        return false
    end
    local building, floor = BG3Atlas.Submaps.Assign(map, x, y, z)
    name = name or BG3Atlas.Locale.Text(BG3Atlas.Settings.Language()).corpse
    if not Points.AddDynamic(Corpses.Category, { id = id, x = lx, y = ly, name = name, nameRu = name, flags = 0, submap = building, floor = floor, map = map }) then
        return false
    end
    BG3Atlas.Detect.Add({ id = id, cat = Corpses.Category, map = map, x = lx, y = ly, name = name })
    return true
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
        local health = P.Get(e, "Health")
        local hp = health and P.Get(health, "Hp")
        local id = type(hp) == "number" and hp <= 0 and P.Uuid(e)
        if id and not seen[id] then
            local info = {
                character = P.Get(e, "ClientCharacter") ~= nil,
                hp = hp,
                party = P.Get(e, "PartyMember") ~= nil,
                static = BG3Atlas.Live.Point(id) ~= nil,
                summon = P.Get(e, "IsSummon") ~= nil,
            }
            if Corpses.Candidate(info) then
                local pos = P.Pos(e)
                if pos and Corpses.Place(map, id, pos[1], pos[2], pos[3], displayName(e)) then
                    added = added + 1
                end
                seen[id] = true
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
