local P = BG3Atlas.Probe

local Points = {}
BG3Atlas.Points = Points

Points.Categories = Ext.Require("Client/Data/Categories.lua")
Points.Maps = {}
local origins = {}
for _, entry in ipairs(Ext.Require("Client/Data/Maps.lua")) do
    Points.Maps[#Points.Maps + 1] = entry[1]
    origins[entry[1]] = { x = entry[2], z = entry[3] }
end

local byCategory = {}
local ids = {}
local byId = {}
local counts = {}
local total = 0

for _, cat in ipairs(Points.Categories) do
    byCategory[cat] = {}
end

for _, map in ipairs(Points.Maps) do
    counts[map] = {}
    for _, cat in ipairs(Points.Categories) do
        counts[map][cat] = 0
    end
    local rows = Ext.Require("Client/Data/Points_" .. map .. ".lua")
    for _, row in ipairs(rows) do
        local cat = row[2]
        local list = byCategory[cat]
        if list then
            ids[row[1]] = cat
            list[#list + 1] = { id = row[1], x = row[3], y = row[4], name = row[5], nameRu = row[6], flags = row[7], submap = row[8], floor = row[9], rarity = row[10], loot = row[11], h = row[12], cat = cat, map = map }
            byId[row[1]] = list[#list]
            counts[map][cat] = counts[map][cat] + 1
            total = total + 1
        end
    end
end

P.Log("points loaded: " .. total .. " on " .. #Points.Maps .. " maps")

function Points.ByCategory()
    return byCategory
end

function Points.Counts(map)
    return counts[map] or {}
end

local doneKey = nil
local done = {}

function Points.Done(map, version, isFound)
    local key = tostring(map) .. "|" .. version .. "|" .. total
    if key ~= doneKey then
        doneKey = key
        done = {}
        for cat, list in pairs(byCategory) do
            local n = 0
            for _, pt in ipairs(list) do
                if pt.map == map and isFound(pt.id) then
                    n = n + 1
                end
            end
            done[cat] = n
        end
    end
    return done
end

function Points.ToLocal(map, x, z)
    local o = origins[map]
    if not o then
        return nil, nil
    end
    return x - o.x, o.z - z
end

function Points.ToWorld(map, x, y)
    local o = origins[map]
    if not o then
        return nil, nil
    end
    return x + o.x, o.z - y
end

function Points.HasMap(map)
    return counts[map] ~= nil
end

function Points.Has(id)
    return ids[id] ~= nil
end

function Points.Base(id)
    return id:match("^[^@]+")
end

function Points.Away(id, map)
    return Points.Base(id) .. "@" .. map
end

function Points.DropDynamic()
    for cat, list in pairs(byCategory) do
        for i = #list, 1, -1 do
            local pt = list[i]
            if pt.dynamic then
                table.remove(list, i)
                ids[pt.id] = nil
                byId[pt.id] = nil
                counts[pt.map][cat] = counts[pt.map][cat] - 1
                total = total - 1
            end
        end
    end
end

function Points.Get(id)
    return byId[id]
end

function Points.CategoryOf(id)
    return ids[id]
end

function Points.ImageUri(name)
    return "pack://application:,,,/Core;component/Assets/BG3Atlas/" .. name .. ".png"
end

local spotted = 64

function Points.IconUri(pt)
    local loot = pt.loot and #pt.loot > 0
    local name = ids[pt.id]
    if name == "hidden_stash" and ((pt.flags or 0) & spotted) ~= 0 then
        name = "hidden_spot"
    end
    return Points.ImageUri(name .. (loot and "_loot" or ""))
end

function Points.SetOffstage(id, off)
    local pt = byId[id]
    off = off ~= false
    if not pt or (pt.offstage == true) == off then
        return false
    end
    pt.offstage = off
    return true
end

function Points.AddDynamic(cat, pt)
    local list = byCategory[cat]
    if not list or ids[pt.id] or not counts[pt.map] then
        return false
    end
    ids[pt.id] = cat
    byId[pt.id] = pt
    pt.dynamic = true
    list[#list + 1] = pt
    counts[pt.map][cat] = (counts[pt.map][cat] or 0) + 1
    total = total + 1
    return true
end
