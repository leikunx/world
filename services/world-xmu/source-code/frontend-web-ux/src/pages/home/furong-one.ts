import { arcadeVisit, furongHouses } from "./furong-plan";

export const furongOneKey = "b382470";

const [x, z, yaw, , depth] = furongHouses[0];
const sine = Math.sin(yaw);
const cosine = Math.cos(yaw);
const stand = 11.95;
function onDoorAxis(distance: number): [number, number] {
  const v = depth / 2 + distance;
  return [x + sine * v, z + cosine * v];
}

// Leave both lanterns in view on portrait screens and keep the old arcade queries.
export const furongOneDoor = {
  walk: onDoorAxis(stand),
  look: onDoorAxis(1.04),
  pitch: -0.04,
  aliases: arcadeVisit(furongOneKey)?.aliases ?? [],
  access: {
    label: "住宅 · 楼外",
    hint: "沿湖侧道路认两盏红灯笼下的黑色拱门。游戏内拱门关闭，从旁边栏杆开口的短阶可上连廊。",
  },
};

export function furongOneDoorAt(px: number, pz: number) {
  const dx = px - x;
  const dz = pz - z;
  const across = dx * cosine - dz * sine;
  const fromFront = dx * sine + dz * cosine - depth / 2;
  // The central forecourt is narrower than the neighbouring porch gardens.
  if (Math.abs(across) <= 3.5 && fromFront >= 0.9 && fromFront <= stand + 0.65) return furongOneKey;
}
