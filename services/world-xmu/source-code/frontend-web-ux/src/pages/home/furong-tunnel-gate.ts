import * as T from "three";
import { cube, type Campus } from "./campus";
import { canopyStation, gateCabinets } from "./furong-portal";
import { tunnelFloor, tunnelYaw, tunnelZ } from "./relief";

// Leave the same 0.72 m margin as the walking planner from each 0.12 m cabinet half-width.
// The other cabinet gaps are too narrow to guide a walker through reliably.
const inset = 0.12 + 0.72;
const minLane = gateCabinets[2] + inset;
const maxLane = gateCabinets[3] - inset;
const laneCenter = (minLane + maxLane) / 2;
const portalX = 805.4;
const portalZ = tunnelZ(portalX);
const axis = tunnelYaw + Math.PI / 2;
const sin = Math.sin(axis);
const cos = Math.cos(axis);

export function furongTunnelGateHint(x: number, z: number, yaw: number) {
  if (x < portalX + 3 || x > portalX + 11 || Math.abs(z - portalZ) > 5) return;
  const dx = x - portalX;
  const dz = z - portalZ;
  const u = dx * cos - dz * sin;
  const toGate = canopyStation - (dx * sin + dz * cos);
  if (Math.abs(toGate) > 3.25 || u < -3.35 || u > 4.3) return;
  if (u >= minLane - 0.07 && u <= maxLane + 0.07) return;
  const across = Math.cos(yaw + axis);
  if (Math.abs(across) < 0.65 || toGate * across >= 0) return;
  const side = (laneCenter - u) * across > 0 ? "右侧" : "左侧";
  return side + "两条白线之间是步行通道";
}

export function furongTunnelGateCues(c: Campus) {
  const paint = "#e7e2d1";
  for (const u of [minLane, maxLane]) {
    c.box(u, 0.024, canopyStation, 0.08, 0.009, 3.3, paint);
    for (const side of [-1, 1]) {
      for (const offset of [2.03, 2.89, 3.75])
        c.box(u, 0.024, canopyStation + side * offset, 0.08, 0.009, 0.55, paint);
    }
  }

  const base = c.base ?? tunnelFloor;
  const lamps = new T.InstancedMesh(
    cube,
    new T.MeshBasicMaterial({ color: "#f8eccb", toneMapped: false }),
    2,
  );
  lamps.name = "芙蓉隧道东口通道灯";
  for (const [i, side] of [-1, 1].entries()) {
    // The existing canopy ties run 1.139 m to either side of the cabinet row.
    const v = canopyStation + side * 1.139;
    c.box(laneCenter, 2.124, v, 1.14, 0.054, 0.17, "#4f4741");
    const { x, z } = c.project(laneCenter, v);
    const matrix = new T.Matrix4()
      .makeRotationY(c.axis)
      .scale(new T.Vector3(1.08, 0.027, 0.14))
      .setPosition(x, base + 2.091, z);
    lamps.setMatrixAt(i, matrix);
  }

  const pool = new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2).scale(1.04, 1, 1.51);
  const warm = new T.Color("#f1d4a2");
  const colors = new Float32Array(pool.attributes.position!.count * 4);
  for (let i = 0; i < colors.length; i += 4) {
    warm.toArray(colors, i);
    colors[i + 3] = i === 0 ? 0.21 : 0;
  }
  pool.setAttribute("color", new T.BufferAttribute(colors, 4));
  const spill = new T.Mesh(
    pool,
    new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
  );
  spill.name = "芙蓉隧道东口通道灯光";
  const point = c.project(laneCenter, canopyStation);
  spill.position.set(point.x, base + 0.022, point.z);
  spill.rotation.y = c.axis;
  c.scene.add(lamps, spill);
}
