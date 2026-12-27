local P = BG3Atlas.Probe

local Owner = {}
BG3Atlas.Owner = Owner

Owner.MaxDepth = 6

local function holderOf(entity)
    local member = P.Get(entity, "InventoryMember")
    local inventory = member and P.Get(member, "Inventory")
    local owned = inventory and P.Get(inventory, "InventoryIsOwned")
    return owned and P.Get(owned, "Owner") or nil
end

local function ours(holder)
    return P.Get(holder, "PartyMember") ~= nil or P.Get(holder, "CampChest") ~= nil
end

function Owner.Outer(entity)
    local holder = nil
    local current = entity
    for _ = 1, Owner.MaxDepth do
        local next = holderOf(current)
        if not next then
            break
        end
        holder, current = next, next
        if ours(holder) then
            return holder, true
        end
    end
    return holder, false
end

function Owner.WasOurs(entity)
    local history = P.Get(entity, "ServerOwneeHistory")
    local before = history and P.Get(history, "PreviousOwner")
    return before ~= nil and P.Get(before, "PartyMember") ~= nil
end

function Owner.IsOurs(entity)
    local _, mine = Owner.Outer(entity)
    return mine
end
