import { campusCart as createCart } from "@libraries/xmu-traveler/cart";

export function campusCart() {
  return createCart({
    name: "南大苏州 · 校园观光车",
    paint: 0x714180,
    plateColor: "#135451",
    lettering: "南 大 · 01",
  });
}
