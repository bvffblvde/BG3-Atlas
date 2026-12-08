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
