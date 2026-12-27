local Points = BG3Atlas.Points

local Place = {}
BG3Atlas.Place = Place

Place.MinMove = 3

local originals = {}

local function sameFloor(pt, building, floor)
    if pt.submap ~= building then
        return false
    end
    if type(pt.floor) ~= "table" then
        return pt.floor == floor
    end
    for _, f in ipairs(pt.floor) do
        if f == floor then
            return true
        end
    end
    return false
end

function Place.Put(pt, x, y, z, dx, dy)
    local lx, ly = Points.ToLocal(pt.map, x, z)
    if not lx then
        return false, false
    end
    lx, ly = lx + (dx or 0), ly + (dy or 0)
    if not originals[pt] then
        originals[pt] = { x = pt.x, y = pt.y, h = pt.h, submap = pt.submap, floor = pt.floor }
    end
    pt.h = y
    if (lx - pt.x) ^ 2 + (ly - pt.y) ^ 2 <= Place.MinMove ^ 2 then
        return false, false
    end
    pt.x, pt.y = lx, ly
    BG3Atlas.Layer.MovePoint(pt)
    local building, floor = BG3Atlas.Submaps.Assign(pt.map, x, y, z)
    if sameFloor(pt, building, floor) then
        return true, false
    end
    pt.submap, pt.floor = building, floor
    pt._keys = nil
    BG3Atlas.Layer.ViewsChanged()
    return true, true
end

function Place.Reset()
    for pt, was in pairs(originals) do
        pt.x, pt.y, pt.h, pt.submap, pt.floor = was.x, was.y, was.h, was.submap, was.floor
        pt._keys = nil
        BG3Atlas.Layer.MovePoint(pt)
    end
    originals = {}
    BG3Atlas.Layer.ViewsChanged()
end
