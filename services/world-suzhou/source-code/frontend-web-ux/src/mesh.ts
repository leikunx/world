import * as T from "three";
import { meshPrimitives } from "@libraries/city-runtime/mesh";

export const { Batch, distance, frame, tone } = meshPrimitives({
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
