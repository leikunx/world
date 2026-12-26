# Survey an oblique map

Follow [local image registration](images.md) for each place. Retain a permitted local image of each cited map region, including its source version and grid or tile reference. List satellite imagery and maps separately. Map screenshots, tile counts and synthetic viewpoints never add ground or aerial photo coverage. If local storage is unavailable, record the lead and the missing image.

Confirm the site, layer, coordinate system and acceptance criteria before modeling. For maps with a campus picker, verify the selected campus as follows.

- Open the user's link and use the campus picker. Verify the visible name, URL after switching, public campus list, and landmarks. At Xiamen University, 377507 is Siming and 377509 is Zhangzhou. Check the current map for other campuses.
- Inspect the public map's layer requests. Wait for loading to finish after each zoom. Keep zooming until both the requested level and the landmark width in pixels stop changing. Record browser zoom, device pixel ratio (DPR), and map level separately.
- Use the full campus outline to set the test area. At maximum zoom, record tile IDs, checksums, and camera settings. Include corners, dense trees, waterfronts, and the edges between building groups. Report failed downloads, duplicates, missing tiles, zoom changes, and source changes. Keep original images in an authorized local cache. Save sources and reproducible measurements with the project.

Use the [site projection](../../world-create-service/references/reconstruction.md) to convert between pixels and meters. Register the following samples before [verification](../../world-verify-and-refine/references/grid.md).

## Build a repeatable test set

- Each row in the [sample list](../../../../services/world-xmu-zhangzhou/data/survey/grid.json) gives a relative row number and the first and last columns, both inclusive. Add the offsets to the origin to get global tiles. Use half-open pixel bounds and sample pixel centers at half-pixel offsets. Find the ground point at the center of the cell. Move back along the viewing ray to place the camera. Set the orthographic view's side length to the tile width in pixels divided by the scale. When rendering several cells together, keep the same pixel density and split at integer boundaries.
- The [local capture script](../../../../services/world-xmu-zhangzhou/source-code/frontend-web-ux/tests/reference.py) checks the cache, PNG dimensions, source hashes, and full set of tiles first. Keep a read-only baseline. Review changed sources by hand before refreshing it so a regression stays visible. Include images in the game only when redistribution is allowed.
## Check the Zhangzhou baseline

From the repository root, validate the 398 tile IDs, hash manifest format and projection round trips. The optional arguments are pixel u, pixel v and height in meters. The second command should return x = −20 and z = 20. Use the capture script above to verify actual image bytes.

```sh
bun .agents/skills/world-build-test-dataset/scripts/check-zhangzhou.ts
bun .agents/skills/world-build-test-dataset/scripts/check-zhangzhou.ts 5110 5150 20
```
