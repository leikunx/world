---
name: make-video
description: Make, resume or revise a Blender city or campus flythrough in the World repo. Reuse editable scenes, plan FPV cameras, estimate Cycles time and storage from a pilot, recover verified frames, and deliver checked MP4s.
---

# Make a World video

Start at the latest usable stage of the edit. Keep the editable scene and the finished movie separate. This skill includes the [Astra methods and utilities](references/city.md) and runs locally once its tools are installed.

If invoked without a commission, show an example and wait for a brief. A plan, model question, estimate or request for paths needs no production render.

> Use $make-video to make a 12-second daylight flight through the library entrance area from the existing XMU scene. Deliver a 1080p30 MP4. Test the closest pass before rendering the full route.
>
> Use $make-video to resume the Xiamen University FPV tour. Check which shots and frames we can reuse. Choose a plan that fits the time left and keep the original project intact.

## Find the cheapest valid starting point

Read the workspace instructions and locate the requested service. From the World root, inspect `services/<service>/models/`, its scene documentation, and any matching local `not-code/runtime/` delivery. Match the user's version by scene, cut list, settings and hashes. Local deliveries and render caches may be absent in a clean clone. Keep original models, maps, photos and accepted exports intact. Work in a new ignored directory under the owning service's `not-code/runtime/` or an authorized local work area.

| Request | First action |
| --- | --- |
| Find a movie, trim, resize, change music or titles | Check the existing MP4, clean edition, lossless plates and timeline. Use [finishing and handoff](references/finish.md). Avoid Blender for post-only edits. |
| Continue a batch, fix a shot, or reduce cost | Read [budget and recovery](references/batch.md). Account for completed and in-flight work before starting anything. Reuse the original producer and receipt format. |
| Continue the XMU FPV tour | Use the [XMU field notes](references/xmu.md) for editions, source paths, timing, recovery and optional game reuse. |
| Animate a static sandbox or reuse the XMU cameras | [Build a flight](references/flight.md) in a new Blender copy. The included [15-shot XMU route](assets/xmu-flight.json) also works without the private film package. |
| New district, close-up or realism repair | Use [city and motion](references/city.md) and the relevant bundled Astra guides. Start from verified geography and an editable scene. |

## Shoot and finish

1. Record the scene revision, region and date, duration, aspect, output pixels, rational fps, engine, requested sound and titles, native-frame requirements, time and spend limits. Preserve explicit requirements. Resolve choices that materially affect cost or quality before committing work. A request for speed alone gives no permission to bill, upload assets or change promised specifications.
2. Inspect the native scene in a fresh, auto-execution-disabled Blender process. Check dependencies, active cameras, cuts, color transform and sequencer. A map camera, static inspection views or a movie strip cannot supply a continuous flight. Use real geometry and sourced references for new scenery. Keep unverified details identifiable.
3. Use [camera and continuity guidance](references/film.md). Work in metres, use one frame clock for cuts, action and sound. Scout the opening second, fast and close passages, distant vegetation, both sides of each cut and the last second. Check the [swept path and near plane](references/city.md#check-the-flight-before-committing-a-batch) and moving subjects between frames. Look at ordinary buildings and ground alongside the hero. Compare at least two ending sightlines when choosing a route.
4. Time a short consecutive trial on the actual device. Include the riskiest shot at delivery scale. Review decoded motion, readable landmarks, shadows, edges and contacts before committing to the long run. Report the estimate with its assumptions. Follow [the local workflow](references/batch.md) to render bounded groups and resume verified work. Keep expensive choices reversible until the trial passes.
5. [Finish and verify](references/finish.md). Inspect the actual exported files and reopen the editable project separately. Deliver the playable file first, then absolute paths or an index, source and revision, checks and remaining limitations. Distinguish direct renders, reconstructed views, upscaling and inferred geometry. Keep media, caches and local evidence out of Git. Publishing, paid compute and game edits need their own applicable authorization.

## Evolution Contract

Keep run results in private task state. Keep proposed improvements separate from proven lessons. Change reusable guidance only after a later run demonstrates an improvement or confirms a stable safety or operational invariant. Record the trigger, exact change, scope, evidence and rollback condition in the task record and [evolution log](references/evolution-log.md). Validate changed instructions and scripts before relying on them in another run. The skill grants no additional authority.
