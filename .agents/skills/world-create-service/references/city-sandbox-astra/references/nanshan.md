# Lessons from Nanshan

Use these methods to make each stage of production easy to verify. You can follow this workflow without the old project. The original assets, working directory, production hours, and project scripts are outside this package.

## Rebuild the scene

- Fix the location, boundaries, and coordinate system first. Combine OpenStreetMap, terrain, height data, and published photographs. Track building outlines, ground heights, eaves, and facades separately. Use low-resolution satellite images for ground cover and vegetation. Use photos and reliable drawings for window types and roof shapes.
- Keep source IDs. Check routes, shores, bridges, tunnels, and building groups in a whitebox. Replace placeholders with individually designed landmarks at the original parcel anchors. Use one city model for several routes and inspect it from different cameras. Give ordinary buildings depth and ground contact. Add detail based on use, shape, frontage, orientation, and viewing distance.
- Test risky shots first. At a bay opening, resolve overlapping silhouettes. For passes near bridges and trees, watch consecutive frames, then inspect thin surfaces, shadows, and fine branches. Connect locations with a brief obstruction or a move in the same direction. Check the ending in the actual output. Separate light shows from daylight scenes so random windows stay dark during the day.
- Review the source project, visual quality, and encoded film separately. Reopen the scene in a fresh process to check dependencies. Fix random seeds and record versions. Save lossless frames and verify them individually before resuming. After changing hardware, graphics backend, or software version, render the same frame first. Report repeatability with the tested devices, samples, and differences. Give visual judgments separately.

## Apply the lessons to another city

1. For a skyline, choose three different profiles with distinctive crowns, openings, or setbacks. Try close passes and reverse angles. Include walkways, greenery, lanes, and ordinary buildings in the same short trial.
2. Test historic districts, ports, and close views of people separately. Rework a boatman who moves with the boat but never drives or recovers the oar. Fix pedestrians who slide along the bank without walking. See the [first review guide](first-pass.md).
3. If compute time is tight, shorten the trial while keeping the target size and motion quality. Record which landmarks you verified individually, which ordinary buildings you inferred by type, and which views remain untested. Keep the requested geographic coverage and delivery specifications.

## Related guides

[Prepare geographic data](geodata.md) · [Detail the district and surroundings](modeling.md) · [Film, resume renders, and check compression](film.md)
