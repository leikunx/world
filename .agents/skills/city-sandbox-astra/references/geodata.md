# Base maps and data formats

## Record evidence before building geometry

Keep the raw datasets unchanged and make intermediate layers reproducible. For each dataset, record the provider, URL or local path, retrieval and observation dates, license, credits, bounds, coordinate system, vertical datum, original resolution, hash, and processing script. Mark areas with no data as gaps. A block enclosed by roads does not establish that you have reconstructed it.

| Feature | Preferred evidence | Limits |
| --- | --- | --- |
| Building footprints, roads, and water | Permitted cadastral or survey vectors, OSM ways and relations, and orthophotos to check boundaries and changes | These may omit buildings and seldom show every window or the actual building height. |
| Building and ground heights | Elevation drawings, reliable height fields, floor counts, and surveys from the same period | True-color satellite imagery cannot establish floor heights. A roof pixel in a digital surface model (DSM) cannot give the ground elevation. |
| Terrain | Local terrain or elevation models (DTM or DEM). If only a DSM is available, filter out roofs and trees and label the result as approximate. | A denser mesh cannot improve the accuracy of the survey. |
| Land, water, and tree cover | Recent surveys, OSM land use, traceable land cover data, orthophotos, and satellite images | A land cover pixel cannot place individual trees. |
| Landmarks and street facades | Architects' drawings, photos from several angles, elevations, and published dimensions | Mark any assumptions about the back or hidden parts. |

For each feature, keep `source_id / part_id / footprint_source / ground_source / height_source / height_m / levels / facade_source / reference_date / artistic_changes`. Distinguish raw values, verified dimensions, estimates from floor counts, estimates by building type, and unknowns. Even map height tags can be estimates. Keep conflicting values and explain your choice. Report measured coverage separately from other sources. Keep visual guesses out of the raw geographic tables.

## Coordinates, terrain, and whitebox

1. Keep the original WGS84 longitude and latitude columns. Identify each layer's actual datum, units, and any offsets used in local Chinese maps. Register the data within its permitted use. Choose a metric origin near a permanent, visible control point. For an urban area, project into a suitable coordinate system and subtract the false easting and northing or the scene origin. Use the same transform for every parcel. Subtract a shared vertical origin from local elevations. Only records from the older Nanshan table use `x east / z south` and convert to Blender as `(x, -z, ground)`. Keep existing east and north coordinates as they are.
2. Recheck distances and bearings using independent building centers, bridge ends, shoreline corners, or clear intersections. Record horizontal and vertical errors, dates, and useful scale. Check junctions, crossings, and banks up close. For a system-wide shift, verify the origin, axis order, and transform. For local errors, check image dates, building lean, and changes to road alignments. Choose tolerances based on source accuracy and output resolution.
3. Assemble all outer rings, holes, and separate islands of OSM relations. Keep full outlines across tile boundaries until clipping. Resolve overlaps between buildings and `building:part`, neighboring tiles, stacked parts with the same footprint, basements, and roofs. Repair self-intersections, short edges, reversed normals, and duplicate faces. Compare areas and IDs before and after cleanup. Draw separate sections for decks, passages, and open space under raised structures.
4. Correct the DSM before creating a continuous surface. Add local detail at breaks in slope, ridges, shores, and road cuts. Give water its own elevation and model bank walls and transitions so slopes do not cut through it. Sample the support surface along building footprints and record any leveling. Use terraces or retaining walls on steep slopes. Keep bridges above ground and vehicles on actual lane curves. Share vertices and normals along tile edges.
5. Prefer verified dimensions and `height`. Next, multiply `building:levels` by a local floor height for that use. Otherwise estimate from similar nearby buildings. Check `min_height`, structural floors, podiums, roofs, and double-height spaces separately. A top height measured from ground already includes clearance beneath the building. Count input parts, source IDs, duplicates removed, landmark replacements, and ordinary buildings left in the final scene separately.

## Check building use before extrusion

Raster heights can come from trees, elevated roads, nearby towers, pitched roofs, or tensile canopies. Keep the original names, uses, sources, and heights. Identify parks, historic courtyards, bridges, stations, and waterfront sites that need special treatment. Align the proposed buildings and review zones in one coordinate system. Run the check below with external Python and Shapely. Omit `--zones` if you have only a building layer. Adjust `--special` to match the names and language in your data.

```powershell
python "$S/context_audit.py" blocks.geojson review.json --zones review-zones.geojson --special "academy|visitor center|pier"
```

- Both inputs are GeoJSON FeatureCollections of Polygon or MultiPolygon features with unique IDs. Keep building fields such as `building`, `historic`, `name`, `height`, `height_source`, and `building:levels`. Include only zones that need review. Check the datum and origin yourself. The script assumes clean, aligned inputs.
- By default it flags special tags and names, buildings with at least half their area in a review zone, and buildings without a raised base whose estimated height per floor falls outside 2–6 meters. Tune `--overlap`, `--floor-min`, and `--floor-max` for local types. Treat names and heights as clues. Review the area even if the list is empty. The script leaves heights unchanged.
- Fill in `decision`, `reference`, and `change` on a copy of the report. Check the outline, materials, use, open spaces, and the height difference between the crown and main body. Keep the earlier values. A waterfront tensile canopy needs masts, anchor cables, open space, and a double-curved roof. A historic compound needs courtyards, roof ridges, and walls. Changing the height alone can leave the wrong shape. Compare the water's edge, green space, and nearby buildings from the same camera after rebuilding.
- Two equally tall objects may be a podium and a facility on a retaining wall. Check intersecting tower parts and platforms for double counting. Mark uncertain uses or floor counts as estimates. Record areas that have not had close inspection.

## Build a whitebox

Run the commands from your project directory. Set `$S` to the absolute path of this skill's `scripts` folder and `$B` to the Blender executable. Use external Python with Shapely 2.1+ and GEOS 3.10+ for preprocessing. Blender uses its own Python. Choose fresh output names for every run.

- Prepare a building-only GeoJSON FeatureCollection of closed Polygon or MultiPolygon features. Holes are supported. Give each feature a unique top-level `id` or `properties.source_id`. Prefer a MultiPolygon for separate pieces of the same feature. For raw PBF, Overpass data, or open paths, use GIS tools to assemble relations, clip geometry, and resolve overlaps first.
- `--origin LON LAT` uses a linear approximation to the WGS84 ellipsoid at the origin. Use this for initial checks over small areas and verify independent control points. The 25 km limit alone cannot guarantee accuracy. Use `--local-m` for projected east and north coordinates in meters with the origin removed. Save them as a clearly labeled local intermediate dataset. Both modes read only XY. Supply the ground elevation separately from any third coordinate.
- Set the use in `building` or `use`. Both `height` (top) and `min_height` (bottom) are relative to ground. Use numbers in meters or values ending in `m`. Preserve the source of an estimate in `height_source`. Set `ground_m` in meters relative to the scene's vertical datum. A missing value produces a `flat_test` whitebox for testing only. Supply `floor_m` for `building:levels` or `building:min_level`. Supply `fallback_m` if height and floor count are both missing. Keep missing data distinguishable from measured heights.
- Derive `rules.json` from local samples. The following numbers are for testing only. The asterisk sets the default. Where evidence is missing, keep the gap visible and look for better sources.

```json
{"apartments":{"floor_m":3.1,"fallback_m":18.6},"office":{"floor_m":4.1},"*":{"floor_m":3.3}}
```

```powershell
python "$S/prepare_blocks.py" blocks.geojson blocks.json --local-m --rules rules.json
& $B --background --factory-startup --disable-autoexec --python-exit-code 1 -P "$S/build_blocks.py" -- blocks.json whitebox.blend
```

If a separate landmark model covers a verified footprint, append `--reserve reserve.json` to the Blender command. Supply an array of string IDs. Each reserved ID removes all its parts. Split partial replacements into separate IDs first. The object origin is just a convenient local center. Place landmarks using surveyed anchors. The average of the whitebox vertices may miss the tower axis.

In the intermediate `buildings[]` table, `p` holds local east and north points. `r` holds point indices for the outer ring followed by the holes. `t` holds triangle indices for the solid area. `z/h` give the bottom and top relative to ground. You can reuse existing local data with the same structure.

The tools check for invalid polygons, fully coincident solids, and closed topology. You still need to resolve partial overlaps, interpret building relationships, fit slopes, join terrain, and model facades. Before including the whitebox in a final film, review all `flat_test` entries, raised sections, and missing landmarks.
