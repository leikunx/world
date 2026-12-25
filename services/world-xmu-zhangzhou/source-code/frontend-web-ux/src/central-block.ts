import type * as T from "three";
import detail from "../../../data/survey/canteen-detail.json";
import frontage from "../../../data/survey/central-arcade.json";
import { type Kit, Pieces } from "./kit";
import { wings } from "./survey";
import { blocks } from "./sport-model";

// P 29–31 and ZCC 109–111 s. The shop sits below the first court
// opposite the canteen. The trade signs in the 2019 guide are dated.
// Keep the shopfront and canopy, without applying a current brand.
export function fronts(kit: Kit, material: T.Material) {
  const b = new Pieces();
  blocks(b, wings.find((p) => p.id === "central-dining-1")!, detail);
  const shop = wings.find((p) => p.id === "fengting-6")!;
  blocks(b, shop, frontage);
  return b.build(kit, material);
}
