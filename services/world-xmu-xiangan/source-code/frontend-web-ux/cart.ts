import { campusCart as createCart } from "@libraries/xmu-traveler/cart";

export function campusCart() {
  return createCart({
    name: "翔安 · 校园观光车",
    paint: 0x0c7069,
    plateColor: "#135451",
    lettering: "翔 安 · 01",
  });
}
