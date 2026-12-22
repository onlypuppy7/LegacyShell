# Benedict Box

Adds a new primary weapon with the existing RPEGG model, reload animation and sounds.

- 3 rockets loaded, 27 in reserve. Ammo pickups give 3 rockets.
- Click again 0.1–0.5 seconds after a shot to fire a quick follow-up. Miss the window and the launcher takes 2 seconds from the last shot to recover.
- Rockets travel 75% faster than the RPEGG with a quarter of its base splash damage.
- No aiming down sights.
- Fire at the ground nearby for a boost of roughly two tiles. The launcher does not damage its owner.
- The server sends the initial lift immediately and syncs it until landing, including when OnlyGuard replaces the normal room sync packets.

Run `node plugins_default/benedictbox/test.js` to check the plugin.

The weapon uses the shared `Gun.canFire()` cooldown check and `canAim` property. The `game:rocketExplode` and `game:explosionHit` hooks handle the ground boost and self-damage rule. `Player.applyVerticalImpulse()` handles the server packet and client movement reconciliation.

v1.1.0 was tested with two real browser clients in a private Flat match with OnlyGuard enabled and 75ms of additional latency in each direction. Three single ground shots and a three-rocket burst reached approximately the same height on both clients and the server, and both clients returned to the ground.
