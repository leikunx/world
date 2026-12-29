# XMU traveler

These modules adapt the repository’s Zhangzhou player, cycle pose and bicycle to a small read-only journey interface. They accept the supplied Egret and Lanyu rigs. The owning campus selects and streams the model, validates movement, handles cameras and schedules drawing. The renderer faces local −Z. Distances are metres and turns use radians. Pass elapsed seconds to the player. Update the crank and wheel angles from actual travel including reverse. Load the bicycle on demand.

Use `assetRequests` from `@libraries/xmu-traveler/asset-requests` once per scene. Give separate assets distinct keys. The job starts immediately and attaches the model before it resolves. Further frames skip pending and successful keys.

```ts
const load = assetRequests(redrawIfActive, reportFailure, "once");
load(costume, async () => attach(costume, await loadPlayer(costume)), "retry");
```

The default policy is `"retry"`. A failed key becomes available before `reportFailure(id, error)` runs, even if the player chose another costume in the meantime. Only a new call starts another attempt. Use `"once"` for details that would otherwise retry every frame. The host decides whether a failure warrants a view change.

The pedestrian geometry, joint poses and view-dependent batches adapt Siming’s original pedestrian-shapes, pedestrian-gait and pedestrians modules. Supply the campus ground probe and a stable walker ID in the range 0 through count minus one. The campus controls movement, proximity, timing and visibility. No Siming map or gameplay code is required.

For paired walking lanes, call `walkingPaths(rows)` from `@libraries/xmu-traveler/footpaths` with local `[x, z, endX, endZ, count]` rows of nonzero length. It returns `footpaths` and `nearPath(position, range)`. This entry checks the expanded bounding boxes without importing Three.js. The host decides when to load the crowd.

In the lazy module, call `visitorLanes(footpaths, elevation)` from `@libraries/xmu-traveler/visitors`. Create one crowd with `visitors(scene, camera, ground)`. Pass elapsed seconds and the player's x/z point to `update`, or call `hide()` when leaving the area. Ground probes may return null. The separate `walkers()` factory creates independent simulation state for each call.

The optional `coupe`, `cockpit` and `canopy` modules adapt Siming’s sports car and ram-air parachute. Import the visible vehicle only. Pass a registration label and the campus dusk uniform to `sportsCoupe`. Use signed distance divided by the 0.37 m wheel radius for wheel rotation. Speed is signed in metres per second. A driver in first person uses `cockpit` independently of the exterior.

For a parachute descent, set `canopy` from 0 to 1 on the journey and provide the right and forward steering inputs. After updating the player, copy its root pose to the parachute and pass `player.straps` to the wing update. The shoulder and hand positions use the player’s local coordinates. Hide the wing when packed. The owning game supplies the descent, flare and collision checks.

### Changfeng

Pass the `changfeng` factory from `@libraries/xmu-traveler/changfeng` as the optional second argument of `playerModel`. Call `player.equipment?.finish(index)` for Frostblade, Solar Gold or Tide (0 through 2). The pilot owns the same skeletal material slots, nozzles, wings and ribbons as the Siming export at `3ad30cc0ce04`. The host supplies `dusk`, actual speed and `boosted` in the journey. Wings bank relative to the avatar, with Mingde full thrust at 35.15 m/s. The original player call keeps the two standard plumes.

`@libraries/xmu-traveler/geometry-transfer` contains the matching lossless Siming attribute transform. It changes its input in place. Apply `packGeometry` to a copy before compression, and `unpackGeometry` once on the expanded buffer. The caller handles transport, compression and original-byte checks.

## Open campus cart

Keep the following call in a lazily loaded vehicle module. The service supplies its own name, body paint, plate background and lettering.

```ts
import { campusCart } from "@libraries/xmu-traveler/cart";

const cart = campusCart({ name, paint, plateColor, lettering });
scene.add(cart.root);
cart.update(wheelAngle, steering);
```

Forward is local −Z. Pass the accumulated wheel angle in radians, including reverse motion, and the steering input. Only the front wheels turn. The four wheels share two geometries and two materials within one cart. Create a separate cart for each rider. On removal, dispose of each distinct geometry, material and plate texture once. Movement, ground height, camera and routes stay in the service.
