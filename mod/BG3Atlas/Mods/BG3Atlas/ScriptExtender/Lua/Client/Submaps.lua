local Submaps = {}
BG3Atlas.Submaps = Submaps

local boxesByMap = {}
for _, map in ipairs(BG3Atlas.Points.Maps) do
    boxesByMap[map] = Ext.Require("Client/Data/Submaps_" .. map .. ".lua")
end

local function cross(ax, ay, az, bx, by, bz)
    return ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx
end

local function contains(b, x, y, z)
    local vx, vy, vz = x - b[3], y - b[4], z - b[5]
    local ux, uy, uz, w = -b[9], -b[10], -b[11], b[12]
    local tx, ty, tz = cross(ux, uy, uz, vx, vy, vz)
    tx, ty, tz = 2 * tx, 2 * ty, 2 * tz
    local cx, cy, cz = cross(ux, uy, uz, tx, ty, tz)
    local lx, ly, lz = vx + w * tx + cx, vy + w * ty + cy, vz + w * tz + cz
    return math.abs(lx) <= b[6] and math.abs(ly) <= b[7] and math.abs(lz) <= b[8]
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

local known = {}
for map, boxes in pairs(boxesByMap) do
    known[map] = {}
    for _, b in ipairs(boxes) do
        if b[1] ~= nil then
            known[map][b[1]] = true
        end
    end
end

function Submaps.Known(map, building)
    return known[map] ~= nil and known[map][building] == true
end

function Submaps.Key(map, submap, floor)
    if submap == nil then
        return tostring(map) .. "|surface"
    end
    return tostring(map) .. "|" .. submap .. "#" .. tostring(floor or 0)
end

function Submaps.Keys(map, submap, floor)
    if type(floor) ~= "table" then
        return { Submaps.Key(map, submap, floor) }
    end
    local out = {}
    for _, f in ipairs(floor) do
        out[#out + 1] = Submaps.Key(map, submap, f)
    end
    return out
end

Submaps.CentreTolerance = 3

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
    if math.abs((box.x1 + box.x2) / 2 - x) > Submaps.CentreTolerance or math.abs((box.y1 + box.y2) / 2 - y) > Submaps.CentreTolerance then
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
