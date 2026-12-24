# Reconstruct a site from an oblique map and ground photos

Start with the [survey grid](../../world-build-test-dataset/references/survey.md). Use [$world-create-blender-model](../../world-create-blender-model/SKILL.md) to turn the verified footprint and elevations into a building.

1. Find perpendicular field markings, campus axes, and roof ridges in the same group of buildings. Undo the compression from the oblique view and check for right angles. Use several widely spaced control points and record the remaining errors. Illustrated tile coordinates are separate from longitude and latitude.
2. Project ridges and eaves back into the scene at their known heights. Placing the building base at the roof pixel shifts it along the line of sight. Measure volumes, floor heights, and openings before building roofs and railings. Use photos to check materials, column counts, obstructions, and setbacks. Record the direction of each photo and which faces remain unseen.
3. If hardware limitations require a [Sculta](sculta.md) whitebox, it uses Z-up internally. Its GLB output is already Y-up. Use `scene: true` to export all parts. Load the file and check names, dimensions, and materials. If parts share an origin in the library, check contact and gaps after placing them.
4. Use one coordinate system for photo viewpoints, foundations, collisions, support heights, and map travel. Walk from an entrance to a landmark and back. Inspect the side and rear views too. Test turning and touch controls on a phone. Even when the distant view matches, inspect lighting, materials, and motion up close.

## Undo the oblique projection

Zhangzhou's [survey coordinates](../../../../services/world-xmu-zhangzhou/source-code/frontend-web-ux/src/survey.ts) use an orthographic camera. On the map, u increases to the right and v increases downward. Local +X follows the main road toward the north campus, +Z points from the library to the gate, and Y is height. The origin is the midpoint of the library front. At z19 the scale is about 4 pixels per meter. The azimuth is −45° and the downward angle is about 35.264°. For this symmetric isometric view, use the following equations.

```text
u = u0 + s (x + z) / √2
v = v0 + s (z − x − 2y) / √6
x = ((u − u0) √2 − (v − v0) √6) / (2s) − y
z = ((u − u0) √2 + (v − v0) √6) / (2s) + y
```

Here, treating a 20 m roof as ground shifts its position by 20 m along each axis. A round trip through both transforms checks only the arithmetic. Verify the projection against the rectangular pool, parallel sections of the track, and the centerline from the gate to the library. Fit the origin, scale, and camera again for each site. Other projections need their own transforms.

## Calibrate an entrance from one photo

On the original image, mark the near eave corners and column tops on both sides, the base of the gatehouse in the middle distance, and the roof peaks and wall bases on distant buildings. Match each point to an actual model coordinate. Hold back at least one group of features for a later test shot. With only one wall, changes in focal length, camera position, and building width can mask each other.

1. Keep the photo's aspect ratio. Fix ground control points, symmetry between the two columns, and measured heights first. Take a separate portrait shot on a phone. Check the principal point first if the image was cropped.
2. Start with a plausible eye height and focal length. Minimize reprojection error at several depths. For a camera facing −Z with positive pitch looking up, use `d = camera Z − point Z`, `h = point height − eye height`, pitch `p`, and `q = d cos(p) + h sin(p)`. With principal point `(cx,cy)` and focal length `f` in pixels, project to `(cx + f x/q, cy − f (h cos(p) − d sin(p))/q)`. The 3D camera's vertical field of view is `2 atan(image height / (2 f))`. If the camera has yaw, transform the point to camera-relative horizontal coordinates first.
3. Compare the direction of errors on both sides of the new shot. If both near eaves move inward and the distant building has the right width, check column spacing. If near and far features drift together, check the camera position first. Record uncertainty and differences between photographic perspective and the oblique illustration. Keep the rest of the campus at its measured scale.
4. Turn slowly to both sides of the centerline and look for background seams. When the U coordinate of an equirectangular sky jumps from 1 to 0, implicit derivatives can select a mip level that is too coarse. For repeating U, correct `dFdx` and `dFdy` with `dx.x -= round(dx.x)` and `dy.x -= round(dy.x)` before sampling with `textureGrad`. Apply this only on the periodic axis. Repeat the original and adjacent angles to check the skyline and glass reflections.

## Check materials measured on individual parts

- Isolate the ground, 3D buildings, labels, and helper layers before calibration. Read back integer part IDs with antialiasing, tone mapping, and color conversion off. Check the actual drawing buffer size because mobile pixel limits can shrink the image. Use flat interpolation for high-precision integer IDs. Add assertions for bit width, texture dimensions, and unknown IDs.
- Classify ground cover on a lower-zoom survey set first. For visible roofs and facades, group observations in each part's local meter coordinates and map them to a shared, limited material palette. Leave the original materials on hidden faces. Check the part count, material version, and explicit unknown values at rebuild time. Measure again after changing outlines, floor counts, or part order. See [Zhangzhou panel sampling](../../../../services/world-xmu-zhangzhou/source-code/sculta/panels.mjs) and [classification](../../../../services/world-xmu-zhangzhou/source-code/sculta/finishes.py).
- To choose a projection plane, apply the inverse transpose of the scale matrix to the local normal. With positive scales and no shear, divide each normal component by its axis scale and compare absolute values. Using the original normal after flattening and widening a unit roof can squeeze the whole slope into a few rows of wall panels. Compare the same grid before and after. Inspect from the rear at an angle, from the side, and at ground level.
- Classify only authorized observations. Record the zoom levels, how the survey and acceptance sets are related, and usage rights. Different levels of the same illustration are highly correlated. Check independent photos, outlines, and ground access separately.
- Test batches with two predictable rows of different colors. OpenCV may return a row for a one-dimensional coordinate array when you expect a column. Reshape samples to N × 3 and assert that N equals the coordinate count. This prevents broadcasting from repeating a whole band of color.

## Check bridges, boardwalks, and streams under trees

1. Use ground elevations to convert the oblique map to a top view. Compare it with the collision surface. Trace both banks to establish continuous water. Then identify bridges, paths parallel to the shore, bridge ends, and shade. Raised decks shift along the viewing direction. Photos from behind and gaps in the trees can reveal whether streams connect.
2. Use the same cross sections for the deck mesh, rails, and foot height. Interpolate along the chord between adjacent sloped sections. Keep the underlying water or ground class. Keep trees off the deck and rails and out of the clearance at both ends. Check each end, the center, water on both sides, and front and rear wheels entering and leaving at an angle.
3. The navigation grid spacing may exceed the clear width between rails. Add explicit entry points at both ends and connect them to reachable nearby nodes. Use the actual collision checks on the deck and approaches. Test starting at midspan, approaching diagonally from the bank, and turning around. Compare the planned distance with the span plus both approaches. A reachable destination can still require a long detour. See the [six Zhangzhou bridges](../../../../services/world-xmu-zhangzhou/source-code/frontend-web-ux/tests/bridges.test.ts).

See the [verification guide](../../world-verify-and-refine/references/grid.md) for fixed views and gameplay checks.
