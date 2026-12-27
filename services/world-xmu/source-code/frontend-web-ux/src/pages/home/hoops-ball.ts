import * as T from "three";
import { ballRadius, type BallPoint } from "./hoops-physics";

type BallFrame = {
  position: BallPoint;
  floor: number;
  rotation?: BallPoint;
};

export function hoopsHand(
  player: { x: number; z: number; yaw: number },
  floor: number,
  out = new T.Vector3(),
) {
  const c = Math.cos(player.yaw);
  const s = Math.sin(player.yaw);
  return out.set(player.x + 0.29 * c + 0.17 * s, floor + 1.02, player.z + 0.29 * s - 0.17 * c);
}

function seams() {
  const positions: number[] = [];
  const triangles: number[] = [];
  const around = 48;
  const section = 5;
  const groove = 0.00135;
  const point = new T.Vector3();
  const tangent = new T.Vector3();
  const normal = new T.Vector3();
  const radial = new T.Vector3();
  function curve(path: (theta: number, out: T.Vector3) => T.Vector3) {
    const start = positions.length / 3;
    for (let i = 0; i < around; i++) {
      const theta = (i * 2 * Math.PI) / around;
      path(theta, point);
      path(theta + 0.002, tangent)
        .sub(point)
        .normalize();
      radial.copy(point).normalize();
      normal.crossVectors(radial, tangent).normalize();
      for (let j = 0; j < section; j++) {
        const phase = (j * 2 * Math.PI) / section;
        const a = groove * Math.sin(phase);
        const b = groove * Math.cos(phase);
        positions.push(
          point.x + a * normal.x + b * radial.x,
          point.y + a * normal.y + b * radial.y,
          point.z + a * normal.z + b * radial.z,
        );
        const index = start + i * section + j;
        const across = start + i * section + ((j + 1) % section);
        const next = start + ((i + 1) % around) * section;
        triangles.push(index, next + j, across, across, next + j, next + ((j + 1) % section));
      }
    }
  }
  curve((a, out) => out.set(ballRadius * Math.cos(a), 0, ballRadius * Math.sin(a)));
  curve((a, out) => out.set(0, ballRadius * Math.cos(a), ballRadius * Math.sin(a)));
  for (const side of [-1, 1]) {
    curve((a, out) => {
      const x = ballRadius * side * (0.57 + 0.11 * Math.cos(2 * a));
      const width = Math.sqrt(ballRadius ** 2 - x ** 2);
      return out.set(x, width * Math.cos(a), width * Math.sin(a));
    });
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}

function floorShadow() {
  const geometry = new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
  const color: number[] = [];
  for (let i = 0; i < geometry.getAttribute("position").count; i++) {
    color.push(1, 1, 1, i === 0 ? 1 : 0);
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(color, 4));
  return new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      color: 0x152421,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
}

export function createHoopsBall(scene: T.Scene) {
  const root = new T.Group();
  root.name = "Basketball set";
  const ball = new T.Group();
  ball.name = "Basketball";
  const cover = new T.Mesh(
    new T.SphereGeometry(ballRadius, 28, 18),
    new T.MeshStandardMaterial({ color: 0xdf702e, roughness: 0.86 }),
  );
  const panels = new T.Mesh(
    seams(),
    new T.MeshStandardMaterial({ color: 0x361d16, roughness: 0.92 }),
  );
  const shadow = floorShadow();
  shadow.name = "Basketball floor shadow";
  ball.add(cover, panels);
  root.add(ball, shadow);
  root.visible = false;
  scene.add(root);
  scene.userData.lightAddedMeshes?.(ball);
  let disposed = false;

  return {
    show({ position, floor, rotation }: BallFrame) {
      if (disposed) return;
      root.visible = true;
      ball.position.copy(position);
      ball.rotation.set(rotation?.x ?? 0, rotation?.y ?? 0, rotation?.z ?? 0);
      const altitude = Math.max(0, position.y - floor - ballRadius);
      // The court's visible paint and linework rise up to 0.062 m from the floor.
      shadow.position.set(position.x, floor + 0.064, position.z);
      shadow.scale.setScalar(0.175 + Math.min(altitude, 5) * 0.058);
      shadow.material.opacity = 0.48 / (1 + altitude * 0.86);
    },
    hide() {
      root.visible = false;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      for (const mesh of [cover, panels, shadow]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
