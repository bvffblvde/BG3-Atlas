local Label = {}
BG3Atlas.Label = Label

local flagKeys = { [1] = "flagLocked", [2] = "flagTrapped", [4] = "flagHidden", [8] = "flagStory" }
local carriers = { trader = true, quest_npc = true, boss = true, animal = true }

function Label.Build(pt, found, text, lang)
    local ru = lang == "ru"
    local name = ru and pt.nameRu or pt.name
    local extra = {}
    if pt.rarity and pt.rarity > 0 then
        extra[#extra + 1] = text["rarity" .. pt.rarity]
    end
    for _, bit in ipairs({ 1, 2, 4, 8 }) do
        if pt.flags and (pt.flags & bit) ~= 0 then
            extra[#extra + 1] = text[flagKeys[bit]]
        end
    end
    if found then
        extra[#extra + 1] = text.flagFound
    end
    local label = name
    if #extra > 0 then
        label = label .. " (" .. table.concat(extra, ", ") .. ")"
    end
    if pt.loot and #pt.loot > 0 then
        local items = {}
        for _, l in ipairs(pt.loot) do
            local notes = { text["rarity" .. l[3]] }
            if not l[4] then
                notes[#notes + 1] = text.lootMaybe
            end
            items[#items + 1] = (ru and l[2] or l[1]) .. " (" .. table.concat(notes, ", ") .. ")"
        end
        local header = carriers[pt.cat] and text.lootCarried or text.lootInside
        label = label .. "\n" .. header .. ": " .. table.concat(items, ", ")
    end
    return label
end
