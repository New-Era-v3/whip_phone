-- whip_phone client: THE PHONE IN THE HAND, FOR OTHER RESOURCES (plan 015 phase 7). A camera app (nerp_chode_phone)
-- uses the Duo already in the hand instead of spawning a phone of its own, and takes the screen from the phone's focus
-- while its viewfinder is up. Prop mode only: in nui mode there is no hand prop, so GetHandProp returns nil and a
-- caller keeps its old way.

--- The Duo in the player's hand (a local object only this client sees), or nil: nui mode, put away, or being put away.
---@return integer|nil entity
exports('GetHandProp', function()
    local obj = Prop.isHeld() and Prop.entity() or nil
    if obj and DoesEntityExist(obj) then return obj end
    return nil
end)

--- Drop (false) or take back (true) the phone's focus while it stays in the hand: its camera, cursor and control
--- block go, so another screen (a camera viewfinder) can have the view and the keys. Taking it back does nothing
--- while the phone is not held, or for a driver.
---@param on boolean
---@return boolean focused
exports('SetHandFocus', function(on)
    if PhoneScreen.mode() ~= 'prop' then return false end
    if not on then
        Focus.leave()
        return false
    end
    if not Prop.isHeld() or not PhoneClient.isOpen() then return false end
    return Focus.enter() == true
end)
