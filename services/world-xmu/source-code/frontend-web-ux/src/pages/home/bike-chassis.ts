import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { bikeFactory } from "@libraries/world-actors/bike";

export const {
  navy,
  blue,
  orange,
  white,
  alloy,
  graphite,
  rubber,
  ice,
  amber,
  sides,
  Parts,
  chassis,
} = bikeFactory(
  {
    AdditiveBlending: T.AdditiveBlending,
    BufferAttribute: T.BufferAttribute,
    BufferGeometry: T.BufferGeometry,
    Color: T.Color,
    CylinderGeometry: T.CylinderGeometry,
    ExtrudeGeometry: T.ExtrudeGeometry,
    Float32BufferAttribute: T.Float32BufferAttribute,
    Group: T.Group,
    MathUtils: T.MathUtils,
    Mesh: T.Mesh,
    MeshBasicMaterial: T.MeshBasicMaterial,
    MeshStandardMaterial: T.MeshStandardMaterial,
    Quaternion: T.Quaternion,
    Shape: T.Shape,
    TorusGeometry: T.TorusGeometry,
    Vector2: T.Vector2,
    Vector3: T.Vector3,
  },
  mergeGeometries,
);
export type Parts = InstanceType<typeof Parts>;
