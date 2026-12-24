import * as T from "three";
import { modelBytes } from "./resources";

export type ViewRoute = "flight" | "walk";
// Original camera samples from SpatiaOS scenes 02 and 05. The walk's
// look target follows the author's yaw and pitch, even on stairs.
export async function createTourView(route: ViewRoute) {
  const points = new Float32Array(await modelBytes("tour-" + route + ".bin"));
  if (points.length % 6 || points.length < 12) throw Error("Invalid camera track");
  const next = new T.Vector3();
  return (t: number, position: T.Vector3, target: T.Vector3) => {
    const last = points.length / 6 - 1,
      frame = T.MathUtils.clamp(t, 0, 1) * last;
    const i = Math.min(last - 1, Math.floor(frame)),
      a = frame - i;
    position.fromArray(points, 6 * i).lerp(next.fromArray(points, 6 * (i + 1)), a);
    target.fromArray(points, 6 * i + 3).lerp(next.fromArray(points, 6 * (i + 1) + 3), a);
  };
}
