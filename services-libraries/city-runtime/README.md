# @libraries/city-runtime

## Project points and build meshes

Use `@libraries/city-runtime/planar` for XZ transforms, local coordinates, segment distance, point-in-polygon tests and deterministic samples. It has no Three.js imports. The site owns survey data, origin, height and place names. Keep the original seed sequence when moving a procedural layout.

```ts
import * as T from "three";
import { meshPrimitives } from "@libraries/city-runtime/mesh";

export const { Batch, frame, tone } = meshPrimitives({
  BufferGeometry: T.BufferGeometry,
  Color: T.Color,
  DoubleSide: T.DoubleSide,
  Float32BufferAttribute: T.Float32BufferAttribute,
  Mesh: T.Mesh,
  MeshLambertMaterial: T.MeshLambertMaterial,
  ShapeUtils: T.ShapeUtils,
  Uint8BufferAttribute: T.Uint8BufferAttribute,
  Vector2: T.Vector2,
  Vector3: T.Vector3,
});
export type Batch = InstanceType<typeof Batch>;

const batch = new Batch();
const local = frame(batch, x, z, yaw);
local.box(0, 1, 0, 4, 2, 3, 0xdad7ce);
const mesh = batch.finish(name, material);
```

`frame` rotates around the local Y axis. The horizontal coordinates are X and Z. `Batch.surface` selects a finish for subsequent vertices. A triangle can take separate colors for its second and third vertices. For a pole, the optional final angle rotates the ring in radians. `finish` returns a shadow-casting mesh with indexed geometry. The caller owns disposal of the geometry and material.

Bind the named Three.js members once in the site's mesh module and import that module from routes that need geometry. This keeps the renderer and mesh constructors on the same instance, including in Bun tests with a linked package. Passing the full namespace can pull unused engine code into the build. After changing this package, run the frozen install and tests in each owning service.
