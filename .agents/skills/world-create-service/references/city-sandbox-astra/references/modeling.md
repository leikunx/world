# From a district map to a close-up

Use the [first review guide](first-pass.md) to choose matching photos, viewing distances, and motion checks. Give priority to details the viewer can see in the finished image.

## Decide where close inspection matters

Choose representative shots at the final resolution and focal length. For a freely viewable model, mark inspection points along water, ridges, main roads, residential and commercial areas, urban villages, industrial sites, and back streets. Include at least one demanding location without a landmark in each category. If the whole area must support close inspection, track missing coverage by parcel and keep filling it in. Model every visible side. Split large scenes into editable libraries by parcel and use instances or load sections as needed.

Plan cameras in the whitebox first. Render the starting point, closest frame, a turn showing the back, and the exit. Use [shot_budget.py](../scripts/shot_budget.py) to prioritize work. Run it on a `.blend` with the actual cameras. Supply a `blocks.json` in exactly the same coordinates. Set `$B` to Blender and `$S` to the scripts folder. Replace `District` with the scene name.

```powershell
& $B --background --factory-startup --disable-autoexec "layout.blend" --python-exit-code 1 -P "$S/shot_budget.py" -- blocks.json priority.json --scene "District" --range 1 300 --starts 1 151 --step 5
```

The two clips start at frames 1 and 151. The script projects each volume's axis-aligned bounding box through the perspective camera. For each clip it reports candidate `record` and `id` values, maximum screen span, and a reference frame. Sample for the first review. Use `--step 1` for close passes and final checks. The default treats the full range as one shot. Supply cut positions yourself. A near-plane crossing gets full-screen priority. The ranking ignores occlusion, actual outlines, modifiers, and transparency. Measure visible pixels and collisions separately.

Choose geometry for the **whole shot**, including transitions. Account for the closest distance, effect on the silhouette, reflections, and output pixels. Keep detail consistent during flight. Represent repeated lines thinner than a pixel with stable normals, roughness, and broad light and dark patterns. Check a moving sample for moiré. Recalculate priorities after changing the route, lens, speed, or resolution.

## Build landmarks individually

1. Record each group's ID, real parcel, base, main axis, coordinates, orientation, total height, definition of roof height, sections that define the outline, photos or drawings, visible facades, conflicting measurements, estimates, and placeholder IDs. Note which wings, podiums, and outbuildings share a base. When photos are missing, use supported structural rules and mark assumptions.
2. Build an editable model in local meters. Start with the openings and silhouette that make it recognizable. Check crown taper, roof openings, setbacks, bridge spans, and raised floors. Use plans, elevations, sections, or multiple views to recover the shape. Then build slabs, curtain wall framing, glazing, refuge floors, cornices, entrance halls, canopies, railings, equipment, and ground contact. Sample smooth curves according to curvature. Fit steel ribs to the surface. In close views of a gridshell, the inner surfaces and shadows should show through the openings.
3. Control thickness, roughness, reflections, and contact shadows separately for glass, metal, stone, and dark recesses. Check glass backs, black patches, seams between facets, and flickering surfaces at low angles. In daylight, check each material for emission nodes, old light animations, and random lit windows. Use HDR images only for the sky or environment lighting. Test materials in sunlight and side lighting.
4. Position the model by its root and keep the child hierarchy. Prefer appending collections or local libraries. Compare the detailed model's bounds with the placeholder before disabling covered parts and extra tree positions. Keep any parts at the same site that the new model does not replace. Check plan alignment, the main facade, back, top, entrance close-up, and flight side. Keep any changes to passages, dimensions, or relative positions made for composition in a separate shot version and disclose them.

## Give each block a basis in real evidence

| Layer | What to build | How to check it |
| --- | --- | --- |
| Ordinary buildings | Let footprint, holes, floor heights, era, and use guide building type. Keep related designs within a complex. Use frontage, orientation, and stable source IDs to vary bays, glazing ratio, balconies, entrances, and rooftop equipment. Add bay windows, side panels, and drying space to homes, mullions and refuge bands to offices, and spans, frames, and loading bays to factories. Keep equipment on usable roof space. | Check lobbies and corners from the street, roofs in a dive, and window spacing and depth in level flight. If neighboring buildings differ only in color, revisit their types and volumes. Label inferred facades. |
| Hills and ground | Tile one elevation surface. Add detail to nearby slopes, ridges, rock faces, gullies, and road cuts. Use slope, cover, and image colors for surface detail. Avoid projecting aerial images with baked building shadows onto flat ground. | Check the skyline and road cuts from below, leftover roof colors from above, and seams between tiles against the light. |
| Water and banks | Use separate meshes and materials for lakes, sea, and rivers. Preserve islands. Vary depth, grazing reflections, wave direction, and scale. Add riprap, walls, decks, railings, wet edges, and tide lines. | Look along the surface for shore contact, sliding reflections, intersections with banks, and floating plants. |
| Roads and bridges | Turn centerlines into connected pavement. Check widths by road class, junctions, curve radii, markings, curbs, and planted islands. Set deck heights and continuous grades for each level. Model joints, abutments, bearings, piers, towers, and cables. Keep tires in contact with pavement. | Pass under the bridge and look back. Check traffic, dense markings, blocked views, gaps at crests, and cable flicker. |
| Plants | Vary local species, branch order, crown shape, compound leaves, and age. Give branches and foliage direction and light transmission. Group plants by forest edge, slope exposure, wetland, street, or park. Use stable seeds for height, density, tilt, and color. Model trunks, branches, and shrubs up close. Keep trees clear of water, buildings, decks, playing fields, lines, and cameras. | Check for round blobs, regular grids, and repeated trees from above. In motion, look for color jumps, changing crown shapes, and sudden disappearances. |
| Moving subjects | Place people, vehicles, boats, and birds only where appropriate and use reliable scale cues. Animate bird joints, glides, and flock spacing. Step through nearby occlusions frame by frame. | Check direction, crossing traffic, boat draft, wingtip collisions, and animation resets. |

## Confirm delivery quality

For each representative area, save a wide view, a close view, and a short sequence from a matching camera. Mark each item as ready for close inspection, suitable for medium or distant views only, missing evidence, or needing repair. Inspect the instanced geometry and moving objects. Raw mesh counts cannot establish detail quality. Even for a `.blend`-only delivery, reopen the file in a clean process, render samples, and list the collections, camera positions, sources, and limitations.
