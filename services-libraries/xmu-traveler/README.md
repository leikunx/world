# XMU traveler

These modules adapt the repository’s Zhangzhou player, cycle pose and bicycle to a small read-only journey interface. They accept the supplied Egret and Lanyu rigs. The owning campus selects and streams the model, validates movement, handles cameras and schedules drawing. The renderer faces local −Z. Distances are metres and turns use radians. Pass elapsed seconds to the player. Update the crank and wheel angles from actual travel including reverse. Load the bicycle on demand.

The pedestrian geometry, joint poses and view-dependent batches adapt Siming’s original pedestrian-shapes, pedestrian-gait and pedestrians modules. Supply the campus ground probe and a stable walker ID in the range 0 through count minus one. The campus controls movement, proximity, timing and visibility. No Siming map or gameplay code is required.

The optional `coupe`, `cockpit` and `canopy` modules adapt Siming’s sports car and ram-air parachute. Import the visible vehicle only. Pass a registration label and the campus dusk uniform to `sportsCoupe`. Use signed distance divided by the 0.37 m wheel radius for wheel rotation. Speed is signed in metres per second. A driver in first person uses `cockpit` independently of the exterior.

For a parachute descent, set `canopy` from 0 to 1 on the journey and provide the right and forward steering inputs. After updating the player, copy its root pose to the parachute and pass `player.straps` to the wing update. The shoulder and hand positions use the player’s local coordinates. Hide the wing when packed. The owning game supplies the descent, flare and collision checks.
