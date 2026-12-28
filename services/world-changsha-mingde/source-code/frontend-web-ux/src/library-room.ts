import { porchPlan as p, type facadePlan } from "./gallery-plan";
import { seeded } from "./site";
import type { Facade } from "./kit";
import { libraryPrint, type PrintSet } from "./library-print";
import { furnishSouthReadingRoom } from "./library-reading-room";

const oak = 0xcd914c,
  trim = 0xab6731,
  steel = 0xdddeda;
const shelf = 0.347;
const plinth = 0.088;

type Plan = ReturnType<typeof facadePlan>;

// The documented magazine racks and books share the original furniture
// footprints. Only the free-standing stacks need a second row of spines.
function stack(
  f: Facade,
  { u, v, w, d }: Plan["furniture"][number],
  index: number,
  art: PrintSet,
  low: boolean,
) {
  const y = p.floor;
  const rnd = seeded(17747 + index);
  const rear = v < -8;
  const fronts = rear ? [1] : [-1, 1];
  const section = index % art.cards.length;
  const width = w - 0.12,
    bay = width / 6,
    top = plinth + 6 * shelf;
  for (const offset of [-0.29, 0, 0.29])
    f("panel", 0xffffff, u + w * offset, y + 0.002, v, 0.7 * w, 0.004, d + 1.05, "shadow");
  f("block", trim, u, y, v, width, plinth, d - 0.015);
  f("block", oak, u, y + top, v, width, 0.07, d);
  f("block", 0x57493e, u, y + plinth, v, width, top - plinth, 0.062);
  for (const sign of [-1, 1]) {
    const end = u + sign * (w / 2 - 0.03);
    f("block", oak, end, y, v, 0.06, top + 0.07, d);
    f(
      "block",
      0xffffff,
      end + sign * 0.032,
      y + 1.32,
      v,
      0.48,
      0.57,
      0.006,
      art.cards[section]!,
      (sign * Math.PI) / 2,
    );
    if (!low) {
      for (const t of [-1, 1]) {
        f(
          "block",
          trim,
          end + sign * 0.031,
          y + 0.03,
          v + t * (d / 2 - 0.013),
          0.009,
          top - 0.03,
          0.025,
        );
        f(
          "block",
          0xffedb7,
          end + sign * 0.032,
          y + 1.981,
          v + t * 0.159,
          0.25,
          0.106,
          0.006,
          "plain",
          (sign * Math.PI) / 2,
        );
      }
    }
  }
  for (let i = 0; i < 6; i++) {
    const ledger = y + plinth + i * shelf;
    f("block", steel, u, ledger, v, width, 0.028, d - 0.024);
    for (const side of fronts) {
      const end = v + side * (d / 2 - 0.028);
      for (let j = 0; j < 6; j++) {
        const x = u + (j - 2.5) * bay;
        const magazine =
          !rear &&
          u === -8 &&
          side < 0 &&
          (i === 2 || i === 3) &&
          (j === 1 || j === 3 || (j === 5 && i === 3));
        if (magazine) {
          for (let k = 0; k < 4; k++) {
            const choice = (i * 5 + j * 2 + k) % art.journals.length;
            f(
              "block",
              0xffffff,
              x + (k - 1.5) * 0.211,
              ledger + 0.028,
              end - side * (0.036 + rnd() * 0.023),
              0.188,
              0.249 + 0.03 * rnd(),
              0.045,
              art.journals[choice]!,
              Math.PI,
            );
          }
          f("block", trim, x, ledger + 0.023, end, bay - 0.033, 0.031, 0.022);
        } else {
          const key = section * 2 + ((i + j + index) % 2);
          const depth = 0.224 + 0.029 * rnd();
          const face = end - side * (0.019 + 0.027 * rnd());
          const margin = rnd() < 0.22 ? 0.115 : 0;
          f(
            "block",
            0xffffff,
            x - margin * 0.5,
            ledger + 0.028,
            face - (side * depth) / 2,
            bay - 0.035 - margin,
            0.244 + rnd() * 0.051,
            depth,
            art.spines[key]!,
            side > 0 ? 0 : Math.PI,
          );
        }
      }
    }
  }
  for (let j = 1; j < 6; j++)
    f("block", 0xadb3ad, u + (j - 3) * bay, y + plinth, v, 0.032, top - plinth, d - 0.018);
}

export function readingRoom(f: Facade, plan: Plan, low: boolean, art = libraryPrint(low)) {
  if (plan.southReading) furnishSouthReadingRoom(f, low);
  let i = 0;
  for (const item of plan.furniture) {
    if (item.kind === "shelves") stack(f, item, i++, art, low);
    if (item.kind !== "reading") continue;
    // Open journal and two hardbacks. Their corners all rest on the desk.
    const y = p.floor + 0.78,
      v = item.v,
      u = item.u;
    f("panel", 0xffffff, u, p.floor + 0.002, v, 6.6, 0.004, 3.67, "shadow");
    const x = u + Math.sign(u) * 0.48;
    for (const dir of [-1, 1]) {
      f("block", 0x38635b, x + dir * 0.099, y, v + 0.19, 0.2, 0.012, 0.281);
      f("block", 0xfef3d9, x + dir * 0.096, y + 0.011, v + 0.19, 0.186, 0.024, 0.269);
      if (!low)
        for (let n = 0; n < 7; n++)
          f(
            "block",
            0x978875,
            x + dir * 0.096,
            y + 0.035,
            v + 0.111 + n * 0.025,
            0.135,
            0.001,
            0.004,
          );
    }
    for (let k = 0; k < 2; k++) {
      const angle = k ? -0.26 : 0.04;
      f(
        "block",
        k ? 0x37596a : 0xa66b46,
        u - 1.17,
        y + k * 0.045,
        v - 0.13,
        0.244,
        0.045,
        0.318,
        "plain",
        angle,
      );
      f(
        "block",
        0xffefd5,
        u - 1.17,
        y + 0.006 + k * 0.045,
        v - 0.13,
        0.232,
        0.033,
        0.32,
        "plain",
        angle,
      );
    }
  }
  // The two pendant rails and the three-bladed fans follow the stacks photograph.
  // Fan blades are fixed. At rest the room does not schedule any animation frames.
  for (const x of [-19.95, -8.55, 2.85, 14.25]) {
    for (const z of [-6.7, -15.72]) {
      f("column", 0xa19883, x, p.soffit - 0.402, z, 0.037, 0.402, 0.037);
      f("column", 0xece4d2, x, p.soffit - 0.491, z, 0.252, 0.12, 0.252);
      for (let k = 0; k < 3; k++) {
        const angle = (k * 2 * Math.PI) / 3 + x;
        f(
          "block",
          0xe6dfcd,
          x + Math.cos(angle) * 0.414,
          p.soffit - 0.438,
          z - Math.sin(angle) * 0.414,
          0.65,
          0.027,
          0.118,
          "plain",
          angle,
        );
      }
    }
  }
  // Both layers sit within the allowance of the existing rear wall.
  const wall = -plan.depth + 0.73;
  f("block", 0x6b5038, 0, p.floor + 0.779, wall + 0.041, 5.08, 1.653, 0.082);
  f("block", 0xffffff, 0, p.floor + 0.824, wall + 0.091, 4.99, 1.563, 0.022, art.sign);
}
