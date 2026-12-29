import { campusCart as createCart } from "@libraries/xmu-traveler/cart";

export function campusCart() {
  return createCart({
    name: "明德 · 校园观光车",
    paint: 0x904434,
    plateColor: "#80362a",
    lettering: "明 德 · 01",
  });
}
