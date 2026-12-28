import { furong6WaterPoints } from "./furong6-water-points";
import { along, campusMarket, campusMarketAt, rows } from "./public-places";

export const furongWaterShopKey = "p391226";
const row = rows.find(({ shops }) => shops.some(({ key }) => key === furongWaterShopKey))!;
const unit = row.shops.find(({ key }) => key === furongWaterShopKey)!;
const market = campusMarket(furongWaterShopKey)!;
export const furongWaterShopFloor = market.floor;

function shopPoint(du: number, v: number) {
  const [x, z] = along(row, unit.u + du, v);
  return { x, z };
}

const { pickup, checkout } = furong6WaterPoints;
export const furongWaterPickup = shopPoint(pickup.du, pickup.v);
export const furongWaterCheckout = shopPoint(checkout.du, checkout.v);
const [doorX, doorZ] = market.door;

export function furongWaterNearShop(x: number, z: number) {
  return Math.hypot(x - doorX, z - doorZ) < 16;
}

export function insideFurongWaterShop(x: number, z: number) {
  const found = campusMarketAt(x, z);
  return found?.market.key === furongWaterShopKey && found.zone === "interior";
}

export { furongWaterBench, furongWaterRestSeat, furongWaterRestBlocked } from "./tunnel-bench-plan";
