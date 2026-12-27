import * as T from "three";
import type { BoardFlightState } from "./board-flight-motion";

export type FlightAnchors = {
  deck: T.Vector3;
  stance: T.Vector3;
  rightHand: T.Vector3;
  leftHand: T.Vector3;
  head: T.Vector3;
  back: T.Vector3;
  backRotation: T.Quaternion;
  height: number;
};

export type FlightFrame = {
  open: number;
  airborne: boolean;
  time: number;
  launch: number;
  landing: number;
  descent: number;
  speed: number;
  turn: number;
  boost: number;
  anchors: FlightAnchors;
  boardFlight?: BoardFlightState;
  seaDeck?: T.Matrix4;
};

export type FlightProp = (frame: FlightFrame) => void;

export function group(parent: T.Group, name: string) {
  const node = new T.Group();
  node.name = name;
  parent.add(node);
  return node;
}

export function mesh(
  parent: T.Group,
  name: string,
  geometry: T.BufferGeometry,
  material: T.Material,
) {
  const node = new T.Mesh(geometry, material);
  node.name = name;
  parent.add(node);
  return node;
}

export function metal(color: number, roughness = 0.34, metalness = 0.62) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}

export function luminous(color: number, opacity: number) {
  return new T.MeshBasicMaterial({
    color,
    opacity,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}

export function sweep(points: [number, number, number][], radius: number, radial = 5, steps = 24) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  return new T.TubeGeometry(curve, steps, radius, radial, false);
}

export function wireBatch(parent: T.Group, name: string, count: number, material: T.Material) {
  const wires = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 6, 1, true), material, count);
  wires.name = name;
  wires.instanceMatrix.setUsage(T.DynamicDrawUsage);
  wires.frustumCulled = false;
  parent.add(wires);
  const axis = new T.Vector3(0, 1, 0);
  const direction = new T.Vector3();
  const midpoint = new T.Vector3();
  const rotation = new T.Quaternion();
  const scale = new T.Vector3();
  const matrix = new T.Matrix4();
  return {
    mesh: wires,
    begin() {
      wires.count = 0;
    },
    segment(a: T.Vector3, b: T.Vector3, radius: number, color?: T.Color) {
      direction.subVectors(b, a);
      const length = direction.length();
      if (length < 0.00001) return;
      const index = wires.count++;
      rotation.setFromUnitVectors(axis, direction.multiplyScalar(1 / length));
      midpoint.lerpVectors(a, b, 0.5);
      wires.setMatrixAt(
        index,
        matrix.compose(midpoint, rotation, scale.set(radius, length, radius)),
      );
      if (color) wires.setColorAt(index, color);
    },
    end() {
      wires.instanceMatrix.needsUpdate = true;
      if (wires.instanceColor) wires.instanceColor.needsUpdate = true;
    },
  };
}

export function ribbons(
  parent: T.Group,
  name: string,
  colors: number[],
  segments: number,
  radius: number,
) {
  const vertexCount = (segments + 1) * 4;
  const positions = new T.BufferAttribute(new Float32Array(colors.length * vertexCount * 3), 3);
  const tint = new T.BufferAttribute(new Float32Array(colors.length * vertexCount * 4), 4);
  const indices: number[] = [];
  const color = new T.Color();
  for (const [path, value] of colors.entries()) {
    color.setHex(value);
    for (let step = 0; step <= segments; step++) {
      const base = path * vertexCount + step * 4;
      const u = step / segments;
      const alpha = Math.min(1, u * 13 + 0.05) * (1 - u) ** 1.65;
      for (let corner = 0; corner < 4; corner++)
        tint.setXYZW(base + corner, color.r, color.g, color.b, alpha);
      if (!step) continue;
      for (let side = 0; side < 4; side += 2) {
        const i = base + side;
        indices.push(i - 4, i - 3, i, i - 3, i + 1, i);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  positions.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position", positions);
  geometry.setAttribute("color", tint);
  geometry.setIndex(indices);
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    forceSinglePass: true,
    toneMapped: false,
  });
  const node = mesh(parent, name, geometry, material);
  node.frustumCulled = false;
  const point = new T.Vector3();
  return {
    mesh: node,
    update(
      opacity: number,
      width: number,
      sample: (target: T.Vector3, path: number, u: number) => void,
    ) {
      node.visible = opacity > 0.012;
      if (!node.visible) return;
      material.opacity = opacity;
      for (let path = 0; path < colors.length; path++) {
        for (let step = 0; step <= segments; step++) {
          const u = step / segments;
          sample(point, path, u);
          const r = radius * width * (0.98 - u * 0.7);
          const i = path * vertexCount + step * 4;
          positions.setXYZ(i, point.x - r, point.y, point.z);
          positions.setXYZ(i + 1, point.x + r, point.y, point.z);
          positions.setXYZ(i + 2, point.x, point.y - r, point.z);
          positions.setXYZ(i + 3, point.x, point.y + r, point.z);
        }
      }
      positions.needsUpdate = true;
    },
  };
}

export function coloredGeometry(position: number[], colors: number[], index: number[]) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function quad(index: number[], a: number, b: number, c: number, d: number) {
  index.push(a, b, c, a, c, d);
}
