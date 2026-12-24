# Maintenance log

| Trigger and scope | Change and evidence | When to revisit |
| --- | --- | --- |
| A link preselected a different campus. | Compare the picker, URL, and campus list. Switching to XMU Zhangzhou gave 377509. Zoom controls and tile requests both confirmed level 19. Saved coordinates and checksums for 398 tiles. | If the campus picker, map service, or levels change, sample again and keep the old baseline. |
| Tall buildings were offset on an oblique map. | Project back using height. Check ground direction against the main building axis and two tracks. The check script verifies coordinate round trips and offsets at nonzero heights. | Recalibrate if lines converge in perspective, control point errors look unusual, or the map style changes. |
| Exporting several parts lost objects. | Export the scene in Sculta and check named nodes and dimensions in the GLB. Both native and WASM MCP tests produced byte-identical files after rollback and re-export. | Retest scenes, units, and rollback after an exporter update. |

## Ideas to test

Keep only ideas that may apply elsewhere and still need a trial. Keep task screenshots, failure logs, and local paths on the workstation.

## Photo viewpoints and environment textures

- The near eave was too high while distant buildings mostly lined up. Use near, middle, and distant control points. A new comparison with a gate photo corrected horizontal spacing and canopy height while preserving the library axis. Use this for views close to a pinhole camera with independent control points. Correct strong lens distortion first.
- A bright line in the first-person sky moved as the player turned. Using the shortest periodic difference for longitude derivatives fixed mip selection. The line disappeared in a new shot at the same gate. This applies only to skies that repeat in longitude. Remove the fix for a cube map.

## Materials and scale in an orthographic overview

- A mobile pixel limit could still scale a fixed-width view. Read back the drawing buffer and check both dimensions with antialiasing off. This covered all building wings in sequence. Retest with a new canvas, DPR, or encoding.
- Batch material sampling produced horizontal bands. After reshaping one-dimensional samples into N rows, checks at distinct coordinates and a full render showed no bands. Keep shape and point tests when changing image libraries.
- Long strips of color appeared on shallow roofs. Applying the inverse transpose to normals with each part's actual axis lengths raised the number of passing cells from 392/398 to 398/398 at the same maximum zoom. Structural similarity and edge scores improved as well. This applies to instances with positive scales and no shear. Review face selection after changing matrices or surface parameters.

## 2026-12-22 Landmark arrivals and the mobile directory

- In Zhangzhou, a player could stand at a stop and still see only a tree crown or a nearby wall. Capture all 15 views with the journey's actual foot height, direction, and field of view. Adjust the direction and leave a narrow clear sightline in the center. Two seeds checked nearby trunks. Each view was captured again in the browser. The check covers trunks and entrance directions only. Repeat the full set after changing terrain, cameras, vegetation, or arrival radius.
- With the directory open, iOS Safari once selected a map marker of the same name underneath. Give each row a distinct accessible name and mark the current location. Set the covered layer to `inert` while open. Restore it on close or when switching to desktop layout. An iOS Simulator test selected the library and returned to the gate. Chrome touch tests checked selectors and expanded state. Use this for overlays that cover the map. Keep the map interactive beside a permanent sidebar.

## 2026-12-22 Thin parts and differences between whole tiles and buildings

- All 398 Zhangzhou tiles passed, yet only 128/139 visible wings met the same color threshold. Add a separate ID buffer and keep the original full-map comparison. This covers visible parts in a fixed projection. Recheck IDs and pixel counts when models are added, removed, rearranged, or obscured.
- With the same material classes and one sample, reducing panel size from 37.5 cm to 34 cm lowered the number of passing wings from 135 to 133. Five symmetric survey rays produced 138 and 139 passing wings respectively. A rebuild reproduced the results for all 398 cells and the per-building scores. These values depend on the Zhangzhou scale and sources. Choose parameters for each campus independently.
- Finer panels produced many short runs. Variable-length encoding reduced the number of 96,000-byte chunks for the ground cover and building tables from 62 to 36. All 33,018,136 class entries, including walking terrain, matched element by element. Render scores stayed the same. Retest after changing class count, maximum run length, or GPU addressing.

## 2026-12-22 Canopies, fine lines, and brief overlaps

- Zhangzhou woodland had little color error, but tree shadows, forest edges, and shorelines looked blurred. Preserve local light and dark edges from the survey one level down. Exclude buildings before classifying crowns, grass, and boundaries. Generate water ripples in world coordinates. Two independent builds agreed across the same 398 cells. Mean luminance SSIM rose from 0.482 to 0.554, edge F1 from 0.483 to 0.589, and the lowest full-cell score from 90.58% to 90.84%. Both levels came from one illustration. Redefine classes and sampling scale for other styles or photos. Revert the affected class or texture changes if edges double, roofs leak into the ground, or details drift during motion.
- Library and walkway labels overlapped when the map appeared, then separated. In landscape Chrome this lasted four frames. Remove the position transition from markers and rotate only the location arrow. Four viewports and pinch zoom and rotation in the built version showed no intersections on retest. This applies to labels that switch anchors immediately. If layout starts animating around other labels, recheck intermediate bounds and tap results.

## 2026-12-22 Large screenshot sets and site boundaries

- A conversation that reviewed many large captures hit HTTP 413. A large model request was a plausible cause. Without gateway logs of request sizes, the exact image or limit remains unknown. A local preview script combined 9 views into 145,297 bytes, then into 8,009 bytes under an 8,192-byte budget. Three large grid images produced 109,843 bytes in another trial. Tests covered JPEG decoding, dimensions, byte limits, and refusal to overwrite. If thin lines disappear, crop more closely or use fewer frames. Keep the original measurements.
- After adding flower beds in Zhangzhou, journey and connectivity tests passed. A separate footprint check still found seats inside planters and hedges crossing dormitory walls. Test both rectangles' separating axes and check roots, ground, and path collisions. After moving the objects, both vegetation seeds and all 53 site features passed. Check slopes, curved walls, and irregular crowns with separate contact tests. Rectangle clearance alone cannot establish full collision safety.

## 2026-12-22 Deck support and the navigation grid

- The full Zhangzhou color check passed. Straightening the lower-zoom oblique view and comparing it with walkable terrain still revealed a shortened stream under trees and small bridges filled in as land. Trace both banks and bridge ends in sections. Verify connections in real photos. Model continuous water, deck support, and rails separately. Mark unseen heights and materials as estimates. Add multiple support layers when boats or roads can pass underneath.
- Even after all landmarks were reachable, a short route with endpoints about 49 m apart exposed a problem. With a 4 m grid, the west branch footbridge took a 356.46 m detour. All six short routes failed. Add entrance nodes at both ends and run the player's collision checks along each link. After fixing tree roots on bridges and floating-point errors at endpoints, all 18 tests passed for two-way walking, riding, rails, and short paths on a coarse grid across six bridges. With another seed, a player crossed all six, then resumed riding from a save after bridge three. Revalidate links when temporary obstacles or moving decks change access.
- Two features can share the same horizontal coordinates. Keep the original surface class separate from the current support underfoot. Exclude vegetation by placement bounds. Using only walkability to decide where to plant once put two trees on the east branch footbridge.

## 2026-12-22 Near-shore reflections, offline review, and simulator captures

- On low quality, Mirror Pool originally reflected only the sky. Share one render pass between the pool and the lake. Choose a water body visible to the main camera and use a 416 × 256 reflection target on low quality. Observing the real render targets confirmed one draw per first arrival at both quality settings, reuse during short rests, no draw when looking away or flying high, and updates after lighting or camera changes. Check recursive draws with several reflective surfaces. Measure phone performance separately on real hardware.
- The mobile map card and walking HUD shared a landmark name. XCUITest found the name, yet the first Mirror Pool screenshot still showed the map. Wait for the card to disappear, the walking controls to accept input, and the landmark name to match. Move with the joystick on first arrival to check that WebGL has drawn the new scene. Safari on a fresh iPhone 17 simulator showed the main building reflection and the wooden bridge. This applies to map, indoor, and outdoor transitions. Limit retries to an `openurl` POSIX 60 timeout just after simulator startup. Never retry or skip UI assertions to obtain a pass.
- Keep lossless frames in batches. For review, load only the selected cell's original and its rendered batch. Display the crop by row and column offset. Zhangzhou's local review page was 57,832 bytes. Chrome decoded 398 pairs and verified cropping, filters for 139 wings, and counts at different color thresholds. Keep open cells and mark them as having no building samples. The page uses private relative paths only. Recheck all links after changes to the grid, projection, or file layout. Keep the cache out of the client.
