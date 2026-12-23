import * as T from "three";
import { studies } from "../../models/landmarks.json";
import { block, batches } from "./college";
import { elevation } from "./elevation";

const axis = (z: number) => -50 + 0.105 * (z - 310);
const angle = Math.atan(0.105);
const paving = elevation(-50, 310) + 0.36;
export const bronzeBase = new T.Vector3(axis(210), paving + 0.18, 210);

// The study is flat. Register the piers to the existing gate opening and
// fit the basins between the road and the first flight, along the plaza axis.
export function studyPlaza(model: T.Group) {
  const gate = new T.Group();
  gate.name = "GateMarker";
  gate.position.set(-50, paving, 310);
  const plaza = new T.Group();
  plaza.name = "SouthAxisPlaza";
  plaza.position.set(axis(231), paving, 231);
  plaza.rotation.y = angle;
  const stones = batches(gate),
    garden = batches(plaza);
  for (const [key, pieces] of Object.entries(studies.Plaza)) {
    const [part, material] = key.split("/");
    for (const [x, z, w, d, y, h] of pieces) {
      if (["校门石柱", "柱座", "压顶", "石柱嵌板", "侧门"].includes(part)) {
        const u = Math.sign(x) * (19.5 + (Math.abs(x) - 39) * 0.91);
        const lintel = part === "侧门";
        stones.add(material, block([u, z - 78, lintel ? 7 : w, d, y, h]), lintel);
      } else if (["池岸", "水面", "喷泉", "绿篱"].includes(part)) {
        garden.add(
          material,
          block([x * 0.76, z * 0.74, w * 0.76, d * 0.74, y, h]),
          part === "喷泉",
        );
      } else if (part === "草坪") {
        garden.add(material, block([x, -21, w * 0.83, d * 0.77, y, h]));
      } else if (part === "升旗台" || part === "旗杆") {
        garden.add(material, block([x, 27, w * 0.8, d * 0.8, y, h]));
      } else if (part === "铺地分缝" && z > -27 && z < 27) {
        garden.add(material, block([0, z, 44, d * 0.6, 0, h]), true);
      }
    }
  }
  stones.finish();
  garden.finish();
  model.add(gate, plaza);

  // A stable collision hull is available even when the detailed bronze has
  // not been requested. It also serves as the simplified white model.
  const monument = new T.Group();
  monument.name = "SouthAxisMemorial";
  monument.position.copy(bronzeBase);
  monument.rotation.y = angle;
  const mass = batches(monument);
  mass.add("pave", block([0, 0, 2.11, 2.11, 0, 2.8]));
  mass.add("dark", block([0, 0, 1.32, 1.02, 2.8, 0.13]));
  mass.add("metal", block([0, 0, 0.8, 0.55, 2.93, 2.94]));
  mass.add("metal", new T.SphereGeometry(0.29, 8, 6).translate(0, 6.13, 0));
  mass.finish();
  model.add(monument);
  return monument;
}
