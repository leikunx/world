import * as T from "three";
import { foliagePrimitives } from "@libraries/city-runtime/foliage";
import { Bark } from "./finishes";
import { tone, type Batch } from "./mesh";

const plants = foliagePrimitives(
  {
    BufferGeometry: T.BufferGeometry,
    CanvasTexture: T.CanvasTexture,
    Color: T.Color,
    DoubleSide: T.DoubleSide,
    Float32BufferAttribute: T.Float32BufferAttribute,
    Mesh: T.Mesh,
    MeshLambertMaterial: T.MeshLambertMaterial,
    SRGBColorSpace: T.SRGBColorSpace,
    Vector3: T.Vector3,
  },
  { name: "夏叶", tone, wind: "vertex" },
);
export const { foliage, Leaves, shrub } = plants;
export type Leaves = InstanceType<typeof Leaves>;

export function tree(
  b: Batch,
  leaves: Leaves,
  x: number,
  z: number,
  id: number,
  size: number,
  willow = false,
  low = false,
  lean = 0,
  level = 0,
) {
  b.surface = Bark;
  plants.tree(b, leaves, x, z, id, size, willow, low, lean, level);
}
