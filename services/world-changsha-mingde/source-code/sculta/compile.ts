import { bedBoundary } from "../frontend-web-ux/src/forecourt-plan";
import { treads, hardCourt, upperYard } from "../frontend-web-ux/src/apron";
import type { Point } from "../frontend-web-ux/src/site";
// Reproducible Sculta source export, independent of the browser. All units in metres.
import { loadSculta } from "sculta-3d";
import { NodeIO } from "@gltf-transform/core";
import { rename, rm } from "node:fs/promises";
import { resolve } from "node:path";
import survey from "../../data/survey/grounds.json";
import {
  excavation,
  earthExcavation,
  earthApronFill,
  drop,
  gym,
} from "../frontend-web-ux/src/field-plan";
import { southGym as foyer } from "../frontend-web-ux/src/gym-south-plan";
import { residenceLinks } from "../frontend-web-ux/src/fixtures";
import { linkSection } from "../frontend-web-ux/src/gallery-plan";
import { c, s, line } from "../frontend-web-ux/src/site";
import { heights as height } from "../frontend-web-ux/src/massing";
const root = resolve(import.meta.dir, "../..");
// Both solid bases have a closed bottom below the track. The smaller
// white kit keeps the unrotated map frame, unlike the walkable assembly.
function fieldRing(north: boolean, points: Point[] = excavation) {
  const ring = points
    .map(([u, v]) => {
      const [x, z] = north ? [c * u - s * v, s * u + c * v] : [u, v];
      return "(" + x!.toFixed(4) + "," + (-z!).toFixed(4) + ")";
    })
    .join(",");
  return ring;
}
function fieldCut(north: boolean) {
  return " | cut(extrude2d([" + fieldRing(north, earthExcavation) + "],-" + drop + ",0.3))";
}
const apronParts = {
  apronFill: earthApronFill,
  stepLip: treads[0]!,
  stepDeck: treads[1]!,
  hardCourt,
  upperYard,
};
function apronKit(north: boolean) {
  return Object.entries(apronParts).map(
    ([id, ring]) => id + " = extrude2d([" + fieldRing(north, ring) + "],-1,0)",
  );
}
export function sportKit(kit: string) {
  const start = kit.split("# 047 ")[0]!.trimEnd();
  return (
    start +
    "\n# 047 and 080: shared treads and apron. See apron.ts.\n" +
    apronKit(false).join("\n") +
    "\n"
  );
}
export function terrainKit(kit: string) {
  const outline: Point[] = bedBoundary().map(([u, v]) => [u - 0.5, 0.5 - v]);
  const apron = "fieldBase = extrude2d([" + fieldRing(false) + "],-0.16,0)";
  return kit
    .replace(
      /^forecourtBed = .*$/m,
      "forecourtBed = extrude2d([" + fieldRing(false, outline) + "],-0.5,0.5)",
    )
    .replace(/^fieldBase = .*\n/m, "")
    .replace(
      /^(parcel = extrude2d.*?\],)-[\d.]+,0\).*$/m,
      (_, base) => base + "-4.5,0)" + fieldCut(false) + "\n" + apron,
    );
}
// Subtract a rectangular opening from a north-up shell. The walk uses
// east/right, south/down, while Sculta uses east/right, north/up.
function passage(left: number, right: number, start: number, end: number, ceiling: number) {
  const points = [
    [left, start],
    [left, end],
    [right, end],
    [right, start],
  ] as const;
  const ring = points
    .map(([u, v]) => "(" + (c * u - s * v).toFixed(4) + "," + (-s * u - c * v).toFixed(4) + ")")
    .join(",");
  return " | cut(extrude2d([" + ring + "],-0.2," + ceiling.toFixed(4) + "))";
}
// The survey joins all three dormitories in one footprint. The two narrow
// joins span footways 470178231 and 470178232. Cut right through the bottom
// in the same north-up coordinates as the shell, retaining the end supports.
function dormPassages() {
  const outline = line(470178182);
  return residenceLinks
    .map((link, i) => {
      const [x, , width] = link;
      const [north, south] = i === 0 ? [4, 18] : [6, 12];
      const z0 = outline[north]![1] + 0.12,
        z1 = outline[south]![1] - 0.12;
      const left = x - width / 2 - 1,
        right = x + width / 2 + 1;
      return passage(left, right, z0, z1, linkSection(link).clearance);
    })
    .join("");
}
export function massing() {
  const lines = [
    "# Mingde High School. OSM footprints, east, north, up. Estimated heights.",
    'units("m")',
    "slab = box(1,1,1)",
    ...apronKit(true),
    "disc = cyl(0.5,1,segs=32)",
    "crown = revolve([(0.12,-0.5),(0.43,-0.31),(0.5,0),(0.38,0.35),(0.15,0.5)],segs=10)",
  ];
  const cuts: Record<string, string> = {
    "470107989": fieldCut(true),
    "470178182": dormPassages(),
    // The mapped edge is the projecting upper foyer. Recess the face to
    // the glass doors so the top flight does not disappear inside the shell.
    "470178175":
      passage(gym.x - gym.glass / 2, gym.x + gym.glass / 2, gym.start, gym.door, gym.shade) +
      passage(
        foyer.x - foyer.clear,
        foyer.x + foyer.clear,
        foyer.door,
        foyer.front + 0.4,
        foyer.lintel,
      ),
  };
  for (const [id, w] of Object.entries(survey.ways)) {
    const h = height[id.slice(6)];
    if (!h && !["470107989", "470178155", "470178157", "470178179", "470178167"].includes(id))
      continue;
    if (w.p[0]?.join() !== w.p.at(-1)?.join()) throw new Error("Open ring " + id);
    const poly = w.p
      .slice(0, -1)
      .map(([x, z]) => "(" + x + "," + -z! + ")")
      .join(",");
    lines.push(
      "w" +
        id +
        " = extrude2d([" +
        poly +
        "]," +
        (id === "470107989" ? "-4.5,0" : "0," + (h ?? (id === "470178179" ? 0.21 : 0.11))) +
        ")" +
        (cuts[id] ?? ""),
    );
  }
  return lines.join("\n") + "\n";
}

export const libraries = ["mingde", "architecture", "lakeside", "sports"] as const;
export type Library = (typeof libraries)[number];
export const source = (key: Library) => resolve(root, "models", key + ".sculta");
export const target = (key: Library) =>
  resolve(root, "source-code/frontend-web-ux/src/assets", key + ".glb");
const engine = loadSculta();
export async function compile(key: Library) {
  const session = (await engine).createSession();
  try {
    const full = await Bun.file(source(key)).text();
    // Keep the retired gate parts available to standalone Sculta assemblies.
    // The playable east gate only instantiates the Baicheng facet and plinth.
    const code = key === "architecture" ? full.replace(/^lion(?:Body|Mask) = .*\n/gm, "") : full;
    const result = session.eval(code, { strict: true, unit: "m" });
    if (!result.ok || result.boolean_approximate) throw Error(result.text);
    const bytes = session.exportSceneBytes("glb").slice();
    const doc = await new NodeIO().readBinary(bytes);
    const nodes = doc.getRoot().listNodes();
    if (!nodes.length || nodes.length !== Object.keys(result.parts).length)
      throw Error("Incomplete Sculta export");
    for (const node of nodes) {
      const part = result.parts[node.getName()];
      if (
        !part?.watertight ||
        !part.consistent_winding ||
        part.boundary_edges ||
        part.non_manifold_edges ||
        part.nan_verts ||
        part.degenerate_faces ||
        !(part.volume > 0)
      )
        throw Error("Invalid " + node.getName());
      const pos = node.getMesh()?.listPrimitives()[0]?.getAttribute("POSITION");
      if (!pos) throw Error("Empty mesh");
      const lo = pos.getMin([]),
        hi = pos.getMax([]);
      const [width, depth, h] = part.size;
      if ([width, h, depth].some((d, i) => Math.abs(hi[i]! - lo[i]! - d) > 0.0001))
        throw Error("Bad GLB orientation " + node.getName());
    }
    return { bytes, count: nodes.length };
  } finally {
    session.free();
  }
}
if (import.meta.main) {
  if (Bun.argv.includes("--survey")) {
    await Bun.write(source("mingde"), massing());
    const f = source("architecture");
    await Bun.write(f, terrainKit(await Bun.file(f).text()));
    const west = source("sports");
    await Bun.write(west, sportKit(await Bun.file(west).text()));
  }
  for (const key of libraries) {
    const { bytes, count } = await compile(key);
    const out = target(key),
      tmp = out + "." + process.pid + ".tmp";
    if (
      !(await Bun.file(out).exists()) ||
      !Buffer.from(bytes).equals(await Bun.file(out).bytes())
    ) {
      try {
        await Bun.write(tmp, bytes);
        await rename(tmp, out);
      } finally {
        await rm(tmp, { force: true });
      }
    }
    console.log("Sculta ·", key, count, "solids", bytes.length, "bytes");
  }
}
