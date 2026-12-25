// Doors face the streets and courts shown on the campus plan. The exact
// registration of the end walls, unlike the photographed signs, is estimated.
import solids from "../../../data/survey/entrances.json";
import { local, toLocal, wings, type Wing } from "./survey";

export const truss = solids["038"];
export const halls = (
  [
    ["037", "芙蓉园", "furong-3", 1],
    ["039", "映雪园", "yingxue-2", 1],
    ["040", "笃行园", "duxing-2", 1],
    ["041", "囊萤园", "nangying-2", -1],
    ["042", "博学园", "boxue-2", -1],
    ["046", "南安园", "nanan-6", 1],
    ["047", "南光园", "nanguang-a-2", 1],
  ] as const
).map(([id, name, owner, sign]) => {
  const wing = wings.find((w) => w.id === owner)!;
  const pos = local(wing, sign * (wing.w / 2 + 0.36), 0);
  const parts = solids[id];
  const steps = parts.paver0.map(([x, y, z, w, h, d]) => ({
    x: x!,
    z: z!,
    rx: w! / 2,
    rz: d! / 2,
    top: y! + h! / 2,
  }));
  const landing = steps[0]!;
  const end =
    Math.max(...steps.map((t) => t.z + t.rz)) +
    (id === "037" ? 3.1 : id === "047" ? 6.8 : id === "046" ? 4.6 : 9.8);
  const underGlass = id === "040" || id === "046";
  const nameHeight = id === "047" ? 4.79 : landing.top + (underGlass ? 2.823 : 3.132);
  const nameDepth = id === "047" ? 0.508 : underGlass ? 0.565 : 0.476;
  return {
    ...pos,
    yaw: wing.yaw + (sign * Math.PI) / 2,
    id,
    name,
    wing,
    sign,
    parts,
    steps,
    w: 2 * landing.rx,
    d: Math.max(...steps.map((t) => t.z + t.rz)),
    end,
    nameHeight,
    nameDepth,
  };
});

// Use the same bounds as the exported meshes even on oblique southern wings.
export function entranceLevel(x: number, z: number) {
  if (x < 810 && x > -585) return;
  for (const h of halls) {
    if (Math.abs(h.x - x) > 11 || Math.abs(h.z - z) > 11) continue;
    const at = toLocal(h, { x, z });
    for (const t of h.steps)
      if (Math.abs(at.x - t.x) <= t.rx + 0.0001 && Math.abs(at.z - t.z) <= t.rz + 0.0001)
        return t.top;
  }
}

type Add = (
  x: number,
  z: number,
  w: number,
  d: number,
  top: number,
  base: number,
  yaw: number,
) => void;
export function entranceSolids(add: Add) {
  for (const h of halls) {
    // A closed frontage, including window returns on both sides. The
    // covered landing and each intermediate step remain accessible.
    const arched = h.id === "047";
    const wall = local(h, 0, 0.32);
    add(
      wall.x,
      wall.z,
      arched ? 9.84 : h.w + 9.02,
      0.77,
      arched ? 7.33 : h.steps[0]!.top + 3.24,
      0,
      h.yaw,
    );
    if (arched) continue;
    for (const [key, parts] of Object.entries(h.parts)) {
      for (const [x, y, z, w, height, d] of parts) {
        if (key === "pilaster0" || key === "soffit0" || (key === "brick0" && z! > 2.5)) {
          const at = local(h, x!, z!);
          add(
            at.x,
            at.z,
            w!,
            d!,
            y! + height! / 2,
            key === "soffit0" ? y! - height! / 2 : 0,
            h.yaw,
          );
        }
      }
    }
  }
}

export function trussSolids(wing: Wing, add: Add) {
  // An open roof is not a landing plane. Permit flight above the ridge
  // while excluding the sloped framework from vertical landings.
  add(wing.x, wing.z, Math.max(wing.w, 27.42), 17.62, wing.h + 5.939, wing.h - 0.1, wing.yaw);
}

export function serviceBays(p: Wing) {
  const count = Math.max(2, Math.round(p.w / 17));
  return { count, pitch: p.w / count };
}

// Gables and balconies use the same centres for rendering, flight and contact.
export const broad = { "023": 10.22, "024": 7.182, "133": 7.238 };
export function residentialProfile(p: Wing) {
  if (p.kind !== "dorm") return;
  const code = p.id.startsWith("nanan-")
    ? null
    : p.id.startsWith("nanguang-") || p.id.startsWith("qinye-")
      ? "133"
      : p.id.startsWith("ruogu-")
        ? "024"
        : "023";
  const count = code ? Math.max(1, Math.round(p.w / (code === "024" ? 16 : 22))) : 0;
  const cap = code ? broad[code] : 0;
  const gables = Array.from({ length: count }, (_, i) => ((i + 0.5 - count / 2) * p.w) / count);
  return { code: code as keyof typeof broad | null, cap, gables };
}
// 134. ZSH-5670/5710 and J23-10 show the housing above the
// retaining wall and a stepped skyline. The offsets are estimates.
// The registered plan positions and roof shapes stay fixed.
export function terrace(p: Wing) {
  switch (p.id) {
    case "nanguang-b-1":
      return 2.36;
    case "nanguang-b-2":
      return 3.46;
    case "nanguang-b-3":
      return 4.49;
    default:
      return 0;
  }
}
export const bankFace = 7.553;
export const dwellings = new Map(wings.map((p) => [p, residentialProfile(p)]));

// Piecewise profile of the clay roof in campus.sculta, from ridge to eave.
function tile(t: number) {
  if (t < 0.13) return 1 - (0.363 * t) / 0.13;
  if (t < 0.25) return 0.637 - (0.257 * (t - 0.13)) / 0.12;
  if (t < 0.4) return 0.38 - (0.235 * (t - 0.25)) / 0.15;
  return Math.max(0.04, 0.145 - 1.05 * (t - 0.4));
}
export function dwellingRoof(p: Wing, u: number, v: number) {
  const style = dwellings.get(p);
  if (!style) return;
  if (!style.code) {
    const { count, pitch } = serviceBays(p);
    const dist = Math.abs(((u + (count * pitch) / 2) % pitch) - pitch / 2);
    if (v <= 2.109 && dist <= 1.381) return p.h + 1.9465;
    if (u >= p.w / 2 - 0.195) return p.h + 1.56;
    if (v <= 2.5275) return p.h + 0.282;
    if (v <= 2.709) return p.h + 1.4395;
    return p.h + 0.833 + 0.0925 / Math.cos(0.286) + (4.388 - v) * Math.tan(0.286);
  }
  let top = v <= 0.133 ? p.rise + 0.2245 : 0.176 + p.rise * tile(v / (p.d + 1.033));
  for (const x of style.gables) {
    const d = Math.abs(u - x) / (style.cap * 0.862);
    if (d <= 0.5 && v > 1.018 - p.d * 0.006) top = Math.max(top, 0.045 + 2.27 * tile(d));
  }
  return terrace(p) + p.h + top;
}

export function dwellingSolids(p: Wing, add: Add) {
  const style = dwellings.get(p);
  if (!style) return;
  for (const s of [-1, 1]) {
    const line = local(p, 0, s * (p.d / 2 + 0.422));
    add(line.x, line.z, p.w + 0.12, 0.708, p.h, 0, p.yaw);
    if (!style.code) continue;
    const centre = style.code === "023" ? 2.93 : style.code === "024" ? 3.45 : 2.78;
    for (const x of style.gables) {
      const at = local(p, x, s * (p.d / 2 + 1.018));
      const half = (style.cap - centre) / 2;
      for (const k of [-1, 1]) {
        const pilaster = local(p, x + (k * (half + centre)) / 2, s * (p.d / 2 + 0.689));
        add(pilaster.x, pilaster.z, half + 0.028, 1.32, p.h, 0, p.yaw);
      }
      add(at.x, at.z, centre, 0.376, p.h, 0, p.yaw);
      add(at.x, at.z, style.cap, 0.69, p.h + 2.96, p.h - 0.34, p.yaw);
      const box = local(p, x, s * (p.d / 2 + 1.619));
      add(box.x, box.z, centre + 0.125, 0.611, p.h - 1.8, p.h / p.levels - 0.004, p.yaw);
    }
    const end = local(p, (s * p.w) / 2, 0);
    add(end.x, end.z, 0.55, p.d + 0.28, p.h + 2.96, p.h - 0.32, p.yaw);
  }
}
