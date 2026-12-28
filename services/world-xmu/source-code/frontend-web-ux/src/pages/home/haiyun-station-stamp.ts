import { inStampPorch, type StampPorch } from "../../../../backend-service/landmarks";
import { transitNetwork } from "./transit-path";

export const HAIYUN_STATION_STAMP_KEY = "p389913";

export function haiyunStationStampPorches(): StampPorch[] {
  const { stops } = transitNetwork();
  return (["zeng", "zengBack"] as const).map((id) => {
    const { x, z, dx, dz } = stops.get(id)!;
    return {
      x,
      z,
      sin: -dz,
      cos: dx,
      // The east roadway reaches 1.22 m from the shelter center.
      // The west platform has a paved shoulder in front of its apron.
      start: id === "zeng" ? -1.2 : -1.7,
      end: 1.28,
      halfWidth: 4.19,
    };
  });
}

export function inHaiyunStationStampArea(x: number, z: number) {
  return haiyunStationStampPorches().some((porch) => inStampPorch(porch, x, z));
}
