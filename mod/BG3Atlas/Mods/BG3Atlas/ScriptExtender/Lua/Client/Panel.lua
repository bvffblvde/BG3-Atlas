local P = BG3Atlas.Probe
local Settings = BG3Atlas.Settings
local Points = BG3Atlas.Points

local Panel = {}
BG3Atlas.Panel = Panel


local registered = false
local version = 1
local selectedBy = {}

local function sel(player)
    return selectedBy[player or 1] or 1
end

Panel.BaseWidth = 740
Panel.OptionCount = 4

function Panel.Nav(cur, dir, n, k)
    k = k or 2
    local total = n + k
    if dir == "prev" then
        return (cur - 2) % total + 1
    elseif dir == "next" then
        return cur % total + 1
    end
    local rows = math.ceil(n / 2)
    local row, col
    if cur <= n then
        row, col = (cur - 1) // 2, (cur - 1) % 2
    else
        local o = cur - n - 1
        row, col = rows + o // 2, o % 2
    end
    local step = dir == "down" and 1 or -1
    local nextRow = (row + step) % (rows + math.ceil(k / 2))
    if nextRow >= rows then
        local o = (nextRow - rows) * 2 + col
        if o >= k then
            o = o - 1
        end
        return n + 1 + o
    end
    local c = nextRow * 2 + col
    if c >= n then
        c = c - 1
    end
    return c + 1
end

local function register()
    if registered then
        return
    end
    local props = {
        Title = { Type = "String" },
        Ver = { Type = "Int32" },
        AllText = { Type = "String" },
        NoneText = { Type = "String" },
        FoundText = { Type = "String" },
        FogText = { Type = "String" },
        ToggleFog = { Type = "Command" },
        ToggleGrid = { Type = "Command" },
        GridText = { Type = "String" },
        SearchHint = { Type = "String" },
        Query = {
            Type = "String",
            WriteCallback = function(obj)
                local ok, value = pcall(function()
                    return obj.Query
                end)
                if ok then
                    BG3Atlas.Search.Set(value)
                end
            end,
        },
        Toggle = { Type = "Command" },
        ShowAll = { Type = "Command" },
        HideAll = { Type = "Command" },
        ToggleFound = { Type = "Command" },
        PadHint = { Type = "String" },
        MouseHint = { Type = "String" },
        PadPrev = { Type = "Command" },
        PadNext = { Type = "Command" },
        PadToggle = { Type = "Command" },
        ToggleMarkText = { Type = "String" },
        PadUp = { Type = "Command" },
        PadDown = { Type = "Command" },
        PanelWidth = { Type = "Single" },
        SizeText = { Type = "String" },
        LegendText = { Type = "String" },
        CycleSize = { Type = "Command" },
        ToggleLegend = { Type = "Command" },
        Sel_size = { Type = "Single" },
        Sel_legend = { Type = "Single" },
        Sel_found = { Type = "Single" },
        Sel_fights = { Type = "Single" },
        FightsText = { Type = "String" },
        ToggleFights = { Type = "Command" },
    }
    for _, cat in ipairs(Points.Categories) do
        props["Label_" .. cat] = { Type = "String" }
        props["Count_" .. cat] = { Type = "String" }
        props["Alpha_" .. cat] = { Type = "Single" }
        props["Sel_" .. cat] = { Type = "Single" }
    end
    Ext.UI.RegisterType("BG3A_Panel", props)
    registered = true
end

local function paramString(param)
    if type(param) == "string" then
        return param
    end
    local ok, s = pcall(function()
        return param:ToString()
    end)
    if ok and type(s) == "string" then
        return s
    end
    return P.Str(param)
end

local searchFocused = false

function Panel.SearchFocused()
    return searchFocused
end

local function fillModel(vm, player)
    local text = BG3Atlas.Locale.Text(Settings.Language())
    P.Set(vm, "Title", text.title)
    P.Set(vm, "AllText", text.all)
    P.Set(vm, "NoneText", text.none)
    P.Set(vm, "FoundText", text["found" .. Settings.FoundMode()])
    P.Set(vm, "FightsText", Settings.ShowFights() and text.fights1 or text.fights0)
    P.Set(vm, "FogText", Settings.FogOnly(player) and text.fogOn or text.fogOff)
    P.Set(vm, "GridText", text["mapStyle" .. Settings.MapStyle(player)])
    P.Set(vm, "SizeText", text["panelSize" .. Settings.PanelSize(player)])
    P.Set(vm, "LegendText", Settings.HideLegend(player) and text.legendHidden or text.legendShown)
    P.Set(vm, "PanelWidth", Panel.BaseWidth * Settings.PanelScale(Settings.PanelSize(player)))
    if P.Get(vm, "Query") ~= BG3Atlas.Search.Query() then
        P.Set(vm, "Query", BG3Atlas.Search.Query())
    end
    P.Set(vm, "SearchHint", BG3Atlas.Search.Hint())
    local map = BG3Atlas.Layer and BG3Atlas.Layer.CurrentMap()
    local counts = Points.Counts(map)
    local byCategory = Points.ByCategory()
    for _, cat in ipairs(Points.Categories) do
        local done = 0
        for _, pt in ipairs(byCategory[cat] or {}) do
            if pt.map == map and BG3Atlas.Found.IsFound(pt.id) then
                done = done + 1
            end
        end
        P.Set(vm, "Label_" .. cat, text[cat] or cat)
        P.Set(vm, "Count_" .. cat, done .. "/" .. (counts[cat] or 0))
        P.Set(vm, "Alpha_" .. cat, Settings.IsEnabled(cat) and 1.0 or 0.35)
    end
    for i, cat in ipairs(Points.Categories) do
        P.Set(vm, "Sel_" .. cat, (i == sel(player)) and 1.0 or 0.0)
    end
    local n = #Points.Categories
    P.Set(vm, "Sel_size", (sel(player) == n + 1) and 1.0 or 0.0)
    P.Set(vm, "Sel_legend", (sel(player) == n + 2) and 1.0 or 0.0)
    P.Set(vm, "Sel_found", (sel(player) == n + 3) and 1.0 or 0.0)
    P.Set(vm, "Sel_fights", (sel(player) == n + 4) and 1.0 or 0.0)
    P.Set(vm, "PadHint", text.padHint)
    P.Set(vm, "MouseHint", text.mouseHint)
    P.Set(vm, "ToggleMarkText", text.toggleMark)
end

local commandSeen = {}

local navCommands = { PadPrev = true, PadNext = true, PadUp = true, PadDown = true }

local function guarded(vm, player, name, fn)
    P.Handle(vm, name, function(a, b)
        local key = name .. "@" .. tostring(player or 1)
        if name == "Toggle" then
            key = key .. "|" .. paramString(b)
        end
        local H = BG3Atlas.Hotkey
        local now = Ext.Timer.MonotonicTime()
        if H and not H.AllowFor(player, now) then
            return
        end
        if H and navCommands[name] and not H.NavAllowed(player, now) then
            return
        end
        if H and not H.Fresh(commandSeen, key, now) then
            return
        end
        fn(a, b)
    end)
end

function Panel.CycleSize(player)
    Settings.NextPanelSize(player)
    Settings.Save()
    if BG3Atlas.Layer then
        BG3Atlas.Layer.ForceRebuild()
    end
    version = version + 1
end

function Panel.ToggleFights()
    Settings.SetShowFights(not Settings.ShowFights())
    Settings.Save()
    version = version + 1
end

function Panel.CycleFound()
    Settings.NextFoundMode()
    Settings.Save()
    version = version + 1
end

function Panel.ToggleLegend(player)
    Settings.SetHideLegend(not Settings.HideLegend(player), player)
    Settings.Save()
    version = version + 1
end

local function newModel(player)
    local vm = Ext.UI.Instantiate("BG3A_Panel")
    fillModel(vm, player)
    local n = #Points.Categories
    guarded(vm, player, "PadPrev", function()
        selectedBy[player or 1] = Panel.Nav(sel(player), "prev", n, Panel.OptionCount)
        version = version + 1
    end)
    guarded(vm, player, "PadNext", function()
        selectedBy[player or 1] = Panel.Nav(sel(player), "next", n, Panel.OptionCount)
        version = version + 1
    end)
    guarded(vm, player, "PadUp", function()
        selectedBy[player or 1] = Panel.Nav(sel(player), "up", n, Panel.OptionCount)
        version = version + 1
    end)
    guarded(vm, player, "PadDown", function()
        selectedBy[player or 1] = Panel.Nav(sel(player), "down", n, Panel.OptionCount)
        version = version + 1
    end)
    guarded(vm, player, "PadToggle", function()
        local cat = Points.Categories[sel(player)]
        if sel(player) == n + 1 then
            Panel.CycleSize(player)
        elseif sel(player) == n + 2 then
            Panel.ToggleLegend(player)
        elseif sel(player) == n + 3 then
            Panel.CycleFound()
        elseif sel(player) == n + 4 then
            Panel.ToggleFights()
        elseif cat then
            Settings.SetEnabled(cat, not Settings.IsEnabled(cat))
            Settings.Save()
            version = version + 1
        end
    end)
    guarded(vm, player, "ToggleFog", function()
        Settings.SetFogOnly(not Settings.FogOnly(player), player)
        Settings.Save()
        if BG3Atlas.Layer then
            BG3Atlas.Layer.ForceRebuild()
        end
        version = version + 1
    end)
    guarded(vm, player, "ToggleGrid", function()
        Settings.NextMapStyle(player)
        Settings.Save()
        version = version + 1
    end)
    guarded(vm, player, "CycleSize", function()
        Panel.CycleSize(player)
    end)
    guarded(vm, player, "ToggleLegend", function()
        Panel.ToggleLegend(player)
    end)
    guarded(vm, player, "ToggleFights", function()
        Panel.ToggleFights()
    end)
    guarded(vm, player, "ToggleFound", function()
        Panel.CycleFound()
    end)
    guarded(vm, player, "Toggle", function(_, param)
        local cat = paramString(param)
        Settings.SetEnabled(cat, not Settings.IsEnabled(cat))
        Settings.Save()
        P.Log("panel toggle " .. P.Str(cat) .. " -> " .. tostring(Settings.IsEnabled(cat)))
        version = version + 1
    end)
    guarded(vm, player, "ShowAll", function()
        Settings.SetAll(Points.Categories, true)
        Settings.Save()
        version = version + 1
    end)
    guarded(vm, player, "HideAll", function()
        Settings.SetAll(Points.Categories, false)
        Settings.Save()
        version = version + 1
    end)
    return vm
end

local function findNamed(node, name, depth)
    if not node or depth > 20 then
        return nil
    end
    if P.Get(node, "Name") == name then
        return node
    end
    local count = P.Get(node, "VisualChildrenCount") or 0
    for i = 1, count do
        local ok, c = pcall(function()
            return node:VisualChild(i)
        end)
        if ok and c then
            local found = findNamed(c, name, depth + 1)
            if found then
                return found
            end
        end
    end
    return nil
end

local function findPanel(node, depth)
    if not node or depth > 30 then
        return nil
    end
    if P.Get(node, "Name") == "BG3A_Panel" then
        return node
    end
    if P.Str(P.Get(node, "Type")) == "ls.LSWorldMap" then
        return nil
    end
    local count = P.Get(node, "VisualChildrenCount") or 0
    for i = 1, count do
        local ok, c = pcall(function()
            return node:VisualChild(i)
        end)
        if ok and c then
            local found = findPanel(c, depth + 1)
            if found then
                return found
            end
        end
    end
    return nil
end

local panelNodes = {}

function Panel.Reset()
    panelNodes = {}
end

function Panel.Update(widget, player)
    register()
    panelNodes[player or 1] = widget
    local panel = findPanel(widget, 0)
    if not panel then
        return false
    end
    local dc = P.Get(panel, "DataContext")
    local ours = dc and P.Str(P.Get(dc, "Type")):find("BG3A_Panel", 1, true)
    local key = player or 1
    if not ours then
        local vm = newModel(key)
        P.Set(vm, "Ver", version)
        panel.DataContext = vm
    elseif P.Get(dc, "Ver") ~= version then
        fillModel(dc, key)
        P.Set(dc, "Ver", version)
    end
    local box = findNamed(panel, "BG3A_SearchBox", 0)
    searchFocused = box ~= nil and P.Get(box, "IsKeyboardFocused") == true
    local info = findNamed(panel, "BG3A_SearchInfo", 0)
    local hint = BG3Atlas.Search.Hint()
    if info and P.Get(info, "Text") ~= hint then
        info.Text = hint
    end
    return true
end

function Panel.SetCursorInfo(player, text)
    local widget = panelNodes[player or 1]
    local info = widget and findNamed(widget, "BG3A_CursorInfo", 0)
    if not info then
        return false
    end
    return P.Set(info, "Text", text)
end

function Panel.MarkDirty()
    version = version + 1
end
