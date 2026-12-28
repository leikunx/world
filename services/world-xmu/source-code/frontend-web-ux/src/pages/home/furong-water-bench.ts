import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { furongWaterBench, furongWaterRestSeat } from "./tunnel-bench-plan";
import { signMaterial } from "./signs";

export function furongWaterBenchVisual() {
  const { x, y, z, yaw } = furongWaterRestSeat;
  const { width, depth, seatHeight } = furongWaterBench;
  const bench = new T.Group();
  bench.name = "furong-tunnel-rest-bench";
  bench.position.set(x, y, z);
  bench.rotation.y = -yaw;
  const plankHeight = 0.052;
  const plankDepth = (depth - 0.025) / 3;

  function joined(parts: T.BufferGeometry[], color: string, roughness: number) {
    const geometry = mergeGeometries(parts)!;
    for (const part of parts) part.dispose();
    const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ color, roughness }));
    mesh.castShadow = mesh.receiveShadow = true;
    bench.add(mesh);
  }

  joined(
    [-1, 0, 1].map((slat) =>
      new T.BoxGeometry(width, plankHeight, plankDepth).translate(
        0,
        seatHeight - plankHeight / 2,
        slat * (plankDepth + 0.012),
      ),
    ),
    "#7c553b",
    0.82,
  );

  const frameHeight = seatHeight - plankHeight;
  const supports = [-0.64, 0.64].flatMap((side) =>
    [-0.16, 0.16].map((leg) =>
      new T.BoxGeometry(0.043, frameHeight, 0.042).translate(side, frameHeight / 2, leg),
    ),
  );
  supports.push(new T.BoxGeometry(1.32, 0.055, 0.035).translate(0, frameHeight - 0.035, -0.164));
  supports.push(new T.BoxGeometry(1.32, 0.042, 0.035).translate(0, frameHeight - 0.04, 0.164));
  joined(supports, "#344047", 0.77);

  const label = new T.Mesh(
    new T.PlaneGeometry(0.22, 0.045),
    signMaterial("游戏休息座", 0.22, 0.045, "#344047", "#e1ddd0", false),
  );
  label.position.set(0, frameHeight - 0.035, -0.183);
  label.rotation.y = Math.PI;
  bench.add(label);
  return bench;
}
