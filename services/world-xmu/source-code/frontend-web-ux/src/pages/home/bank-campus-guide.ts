import { along, rows } from "./public-places";

const key = "p389958";
const row = rows.find(({ shops }) => shops.some((shop) => shop.key === key))!;
const unit = row.shops.find((shop) => shop.key === key)!;
const kiosk = { u: -3.55, v: -6.55 };
const [x, z] = along(row, unit.u + kiosk.u, -5.17);

export const bankCampusGuide = {
  key,
  label: "新生校园指引",
  hint: "游戏迎新路线。穿过原入口回到沿街步道，先到芙蓉4的两盏红灯笼外，再到三家村广场的题字石会合。",
  firstKey: "b382476",
  nextKey: "stop-12",
  kiosk,
  stand: { x, z, y: row.floor },
};

export function bankCampusGuideAt(x: number, z: number, height: number) {
  const stand = bankCampusGuide.stand;
  if (Math.abs(height - stand.y) <= 0.15 && Math.hypot(x - stand.x, z - stand.z) <= 1.05)
    return bankCampusGuide;
}
