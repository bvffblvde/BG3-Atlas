local Submaps = {}
BG3Atlas.Submaps = Submaps

local boxesByMap = {}
for _, map in ipairs(BG3Atlas.Points.Maps) do
    boxesByMap[map] = Ext.Require("Client/Data/Submaps_" .. map .. ".lua")
end

local function cross(ax, ay, az, bx, by, bz)
    return ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx
end

local function contains(b, x, y, z, flat)
    local vx, vy, vz = x - b[3], y - b[4], z - b[5]
    local ux, uy, uz, w = -b[9], -b[10], -b[11], b[12]
    local tx, ty, tz = cross(ux, uy, uz, vx, vy, vz)
    tx, ty, tz = 2 * tx, 2 * ty, 2 * tz
    local cx, cy, cz = cross(ux, uy, uz, tx, ty, tz)
    local lx, ly, lz = vx + w * tx + cx, vy + w * ty + cy, vz + w * tz + cz
    return math.abs(lx) <= b[6] and (flat or math.abs(ly) <= b[7]) and math.abs(lz) <= b[8]
end

function Submaps.Assign(map, x, y, z)
    local building = nil
    for _, b in ipairs(boxesByMap[map] or {}) do
        if b[1] ~= nil and contains(b, x, y, z) then
            if not building or b[13] < building[13] then
                building = b
            end
        end
    end
    if building then
        return building[1], building[2]
    end
    return nil, nil
end

local endless = 1000000000
local known = {}
for map, boxes in pairs(boxesByMap) do
    known[map] = {}
    for _, b in ipairs(boxes) do
        if b[1] ~= nil then
            local house = known[map][b[1]] or { open = true, flat = true, boxes = {} }
            known[map][b[1]] = house
            house.boxes[#house.boxes + 1] = b
            house.open = house.open and (b[14] == true or b[7] >= endless)
            house.flat = house.flat and b[2] == 0
        end
    end
end

local function house(map, building)
    return building ~= nil and known[map] and known[map][building] or nil
end

function Submaps.Known(map, building)
    return house(map, building) ~= nil
end

function Submaps.Key(map, submap, floor)
    if submap == nil then
        return tostring(map) .. "|surface"
    end
    return tostring(map) .. "|" .. submap .. "#" .. tostring(floor or 0)
end

function Submaps.Keys(map, submap, floor)
    local out = {}
    local ground = false
    for _, f in ipairs(type(floor) == "table" and floor or { floor or 0 }) do
        out[#out + 1] = Submaps.Key(map, submap, f)
        ground = ground or f == 0
    end
    local h = house(map, submap)
    if h and h.open and ground then
        out[#out + 1] = Submaps.Key(map, nil, nil)
    end
    return out
end

function Submaps.View(map, building, floor)
    local h = house(map, building)
    if building == nil or h and h.open and h.flat then
        return { key = Submaps.Key(map, nil, nil), surface = Submaps.Key(map, nil, nil), boxes = {} }
    end
    local view = { key = Submaps.Key(map, building, floor), boxes = {} }
    if h then
        view.surface = Submaps.Key(map, nil, nil)
        for _, b in ipairs(h.boxes) do
            if b[2] <= (floor or 0) then
                view.boxes[#view.boxes + 1] = b
            end
        end
    end
    return view
end

function Submaps.Sees(view, keys, x, z)
    if keys[view.key] then
        return true
    end
    if not view.surface or not keys[view.surface] then
        return false
    end
    for _, b in ipairs(view.boxes) do
        if contains(b, x, 0, z, true) then
            return false
        end
    end
    return true
end

function Submaps.AreaBox(shown, x, y)
    local world, ai, offset, low, high = shown.world, shown.ai, shown.offset, shown.min, shown.max
    if not (world and ai and offset and low and high) then
        return nil
    end
    local left = (world[1] - ai[1]) / 2 + offset[1]
    local top = (world[2] - ai[2]) / 2 - offset[2]
    local box = {
        x1 = left + low[1] * ai[1],
        x2 = left + high[1] * ai[1],
        y1 = top + (1 - high[2]) * ai[2],
        y2 = top + (1 - low[2]) * ai[2],
    }
    if x < box.x1 or x > box.x2 or y < box.y1 or y > box.y2 then
        return nil
    end
    return box
end

function Submaps.InArea(area, x, y)
    if not area then
        return true
    end
    local box = area.box
    if box then
        return x >= box.x1 and x <= box.x2 and y >= box.y1 and y <= box.y2
    end
    local dx, dy = x - area.x, y - area.y
    return dx * dx + dy * dy <= area.r2
end

local function near(a, b, slack)
    return math.abs(a - b) <= slack
end

function Submaps.SameArea(a, b)
    if not a or not b then
        return a == b
    end
    if not near(a.x, b.x, 1) or not near(a.y, b.y, 1) or not near(a.r2, b.r2, 4) then
        return false
    end
    local p, q = a.box, b.box
    if not p or not q then
        return p == q
    end
    return near(p.x1, q.x1, 1) and near(p.x2, q.x2, 1) and near(p.y1, q.y1, 1) and near(p.y2, q.y2, 1)
end
