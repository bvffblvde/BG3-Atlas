local Guard = {}
BG3Atlas.Guard = Guard

function Guard.Settled(state, names, now, ms)
    local current = {}
    for _, n in ipairs(names) do
        current[n] = true
    end
    for n in pairs(state.seen or {}) do
        if not current[n] then
            state.since = now
            break
        end
    end
    state.seen = current
    return not state.since or now - state.since >= ms
end

function Guard.Hold(state, lost, now, ms)
    if not lost then
        state.lost = nil
        return false
    end
    state.lost = state.lost or now
    return now - state.lost < ms
end

function Guard.Missing(categories, enabled, built)
    local out = {}
    for _, cat in ipairs(categories) do
        if enabled(cat) and not built[cat] then
            out[#out + 1] = cat
        end
    end
    return out
end

function Guard.Request(state)
    state.pending = true
end

function Guard.Due(state, now, ms)
    if not state.pending then
        return false
    end
    if state.last and now - state.last < ms then
        return false
    end
    state.pending = false
    state.last = now
    return true
end

function Guard.Overdue(state, missing, now, ms)
    if not missing then
        state.missing = nil
        state.told = nil
        return false
    end
    state.missing = state.missing or now
    if state.told or now - state.missing < ms then
        return false
    end
    state.told = true
    return true
end
