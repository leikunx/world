import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { carFactory } from "@libraries/world-actors/car";

export const { coachwork, createSportWheels } = carFactory(
  {
    BoxGeometry: T.BoxGeometry,
    BufferAttribute: T.BufferAttribute,
    BufferGeometry: T.BufferGeometry,
    CircleGeometry: T.CircleGeometry,
    Color: T.Color,
    CubicInterpolant: T.CubicInterpolant,
    CylinderGeometry: T.CylinderGeometry,
    DoubleSide: T.DoubleSide,
    DynamicDrawUsage: T.DynamicDrawUsage,
    ExtrudeGeometry: T.ExtrudeGeometry,
    Float32BufferAttribute: T.Float32BufferAttribute,
    Group: T.Group,
    InstancedMesh: T.InstancedMesh,
    LatheGeometry: T.LatheGeometry,
    Material: T.Material,
    MathUtils: T.MathUtils,
    Matrix4: T.Matrix4,
    Mesh: T.Mesh,
    MeshBasicMaterial: T.MeshBasicMaterial,
    MeshPhongMaterial: T.MeshPhongMaterial,
    Object3D: T.Object3D,
    Shape: T.Shape,
    ShapeUtils: T.ShapeUtils,
    Sphere: T.Sphere,
    Vector2: T.Vector2,
    Vector3: T.Vector3,
  },
  mergeGeometries,
);
