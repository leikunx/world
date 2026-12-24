---
name: knowledge-world-campus-reconstruction
description: Rebuild a walkable Three.js campus from an official oblique map and ground photos. Use this skill to survey a new campus, align building footprints, roof ridges, and cameras, or find errors with repeatable grid tests at maximum zoom.
---

# Turn a campus map into a first-person scene

Before modeling, confirm the campus, map layer, coordinates, and acceptance tests. Follow [create-new-world-service](../create-new-world-service/SKILL.md) for service setup and delivery. New services use [Sculta and stdio MCP](../create-new-world-service/references/sculta.md) by default to build parts offline.

## Save the evidence

- Open the user's link and use the campus picker. Verify the visible name, URL after switching, public campus list, and landmarks. At Xiamen University, 377507 is Siming and 377509 is Zhangzhou. Check the current map for other campuses.
- Inspect the public map's layer requests. Wait for loading to finish after each zoom. Keep zooming until both the requested level and the landmark width in pixels stop changing. Record browser zoom, device pixel ratio (DPR), and map level separately.
- Use the full campus outline to set the test area. At maximum zoom, record tile IDs, checksums, and camera settings. Include corners, dense trees, waterfronts, and the edges between building groups. Report failed downloads, duplicates, missing tiles, zoom changes, and source changes. Keep original images in an authorized local cache. Save sources and reproducible measurements with the project. See [grid and camera setup](references/grid.md).

## Recover building shapes and heights

1. Find perpendicular field markings, campus axes, and roof ridges in the same group of buildings. Undo the compression from the oblique view and check for right angles. Use several widely spaced control points and record the remaining errors. Illustrated tile coordinates are separate from longitude and latitude.
2. Project ridges and eaves back into the scene at their known heights. Placing the building base at the roof pixel shifts it along the line of sight. Measure volumes, floor heights, and openings before building roofs and railings. Use photos to check materials, column counts, obstructions, and setbacks. Record the direction of each photo and which faces remain unseen.
3. Sculta uses Z-up internally. Its GLB output is already Y-up. Use `scene: true` to export all parts. Load the file and check names, dimensions, and materials. If parts share an origin in the library, check contact and gaps after placing them.
4. Use one coordinate system for photo viewpoints, foundations, collisions, support heights, and map travel. Walk from an entrance to a landmark and back. Inspect the side and rear views too. Test turning and touch controls on a phone. Even when the distant view matches, inspect lighting, materials, and motion up close.

## Repeat the checks

Run these commands at the repository root. The second example converts map pixels and a height into local meters.

```sh
bun .agents/skills/knowledge-world-campus-reconstruction/scripts/check.ts
bun .agents/skills/knowledge-world-campus-reconstruction/scripts/check.ts 5110 5150 20
```

Report errors for each cell, each building area, and the campus as a whole. Keep the same cameras and samples when comparing versions. Render the actual scene and keep a separate geometry check with materials removed. Check first-person views against photos independently of the color score. Keep the worst cells, causes of failures, obstructions, and gaps in coverage.

For many viewpoints, save full-size evidence locally. Review metrics and [small contact sheets](references/grid.md#keep-review-files-small) first. Use original images for regression tests.

## Evolution contract

Record the conditions, steps, and verification status for each finding. Keep private task notes in the local goal directory. Separate ideas awaiting tests from proven methods. Update this guide after an independent retest shows a measurable improvement or confirms a stable safety or operating constraint. In the [maintenance log](references/evolution-log.md), record the trigger, change, evidence, scope, and when to revert. Repeat the relevant checks before relying on the result again. This skill grants no extra permissions.
