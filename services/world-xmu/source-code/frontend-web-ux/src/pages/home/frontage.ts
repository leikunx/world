import { Campus, post } from "./campus";
import { canopy } from "./plants";
import { type Outline } from "./geography";
import { frontagePlan, porchLevel, publicPorch } from "./porch-plan";
import { terrainHeight } from "./relief";
import { walks } from "./walk-surfaces";
import { approach } from "./campus-approaches";
import { addChemistryPlinth, chemistryMasonry } from "./chemistry-plinth";

const doorwayClearance = 2.67;
const apron = { z: 0.85, y: -0.047, height: 0.095, depth: 1.68 };
const porchPath = { z: 4.17, y: -0.02, width: 3.62, height: 0.035, depth: 4.95 };
const windowSill = { z: 0.26, y: 1.15, width: 2.16, height: 0.116, depth: 0.515 };
const planterRim = { z: 0.72, y: 0.143, width: 3.44, height: 0.274, depth: 0.954 };
// The two planter bays confirmed against the Lingyun walking review and the GLB.
const solidPlanters = new Map([
  [164548742, { face: 4, bay: 3 }],
  [164548750, { face: 0, bay: 0 }],
]);
const bayCentre = (i: number, width: number, bays: number) =>
  ((i + 0.5) * width) / bays - width * 0.5;
const hasPlanter = (i: number) => i % 4 !== 1;
// These modeled school and arts facades have individual stone planting beds.
const eastPlanterLots = new Set([
  693346273, 693346274, 693346275, 693346276, 693346277, 1289670438,
]);
const hedgeHeight = 1.51;
const hedgeCentre = (u: number, bay: number) => 0.594 + 0.053 * Math.sin(bay + u);

// Missing façade surveys use a small family of approximate campus entrances.
// Choose the longest wall per footprint and derive its outward normal from winding.
export function frontage(
  c: Campus,
  outline: Outline,
  height: number,
  pitch: number,
  id: number,
  runtimeAnnex = false,
) {
  const authoring = !!c.scene.userData.recordLot;
  if (height < 6 || (authoring && !c.high)) return;
  const contact = authoring ? undefined : solidPlanters.get(id);
  const solidBeds = !authoring && eastPlanterLots.has(id);
  const detail = c.high || runtimeAnnex;
  for (const face of frontagePlan(outline, pitch, authoring ? undefined : id)) {
    if (runtimeAnnex && face.index > 1) continue;
    const { x, z, width, yaw, bays } = face;
    const door = authoring ? (face.entry ? face.door : undefined) : publicPorch(id, face);
    const entry = door !== undefined;
    if (c.lot === "OSM 154987224" && Math.hypot(x + 514.65, z + 80.7) < 0.1) continue;
    c.place(x, z, yaw);
    if (!authoring && id === 1110997838 && face.index === 0) yanwuAlleyContacts(c, width, bays);
    const variant = Math.abs(Math.trunc(x - z)) % 3;
    if (!authoring && id === 560035875 && face.index < 2 && !entry) {
      // The south apron is graded down to the street in the GLB. Its top
      // stays above the pavement on both faces beside the building return.
      const p = c.project(0, apron.z);
      const ground = terrainHeight(p.x, p.z);
      const top = (c.base ?? ground) + apron.y + apron.height / 2;
      c.solid(0, apron.z, width, apron.depth, top - ground, true, top);
      Object.assign(c.game.obstacles.at(-1)!, { wall: true, retainingWall: true });
    }
    if (!authoring && entry) {
      const { base, lot } = c;
      c.lot = "";
      if (id === 164548750 && face.index === 0) {
        c.base = raisedPorch(c, door, width);
      } else if (id === 1289670438) {
        // The graded model already carries these treads and the approach strip.
        modelPorchSteps(c, door);
        // The exposed end of the strip stands 0.31 m above the grass.
        const lip = porchPath.z + porchPath.depth / 2;
        const top = c.base! + porchPath.y + porchPath.height / 2;
        approach(c, door, lip, lip + 0.575, porchPath.width, top, 2, "#b9b3a5");
      } else {
        c.base = porchLevel({ ...face, door });
        // Two uphill doorways face a rising approach. Keep the last
        // riser out of the bank by narrowing the stair below the landing.
        const stairWidth = id === 560033595 || id === 560033597 ? 3.3 : 4.2;
        approach(c, door, 1.4, 2.65, stairWidth, c.base + 0.31, 3, "#a79b8b");
        c.support(door, 0.14, 0.96, 4.2, 0.34, 0.88, "#a79b8b");
        walks(c).landing(c, door, 0.96, 4.2, 0.88, c.base + 0.31);
      }
      // A pre-wall save may be on one of the new courtyard porches.
      c.solid(door, 0.4, 4.07, 0.6, 3.42, id === 560033664 || id === 560033665);
      if (!face.entry || door !== face.door) porch(c, door, 0);
      // The local surface arrives before the Blender facade. Keep the same
      // entrance and canopy above the steps while that model is absent.
      else if (runtimeAnnex || c.scene.userData.localSurvey) porch(c, door, variant);
      c.lot = lot;
      c.base = base;
    }
    if (contact?.face === face.index && contact.bay < bays) {
      const px = bayCentre(contact.bay, width, bays);
      if ((!entry || Math.abs(px - door) >= doorwayClearance) && hasPlanter(contact.bay + variant))
        solidPlanter(c, px);
    }
    if (!authoring && id === 560033657 && face.index === 3) {
      // The east window beside the Fengting 5 steps projects into the
      // walker's space above the grade. Leave the porch and its lane clear.
      const u = bayCentre(1, width, bays);
      const { z, y, width: sillWidth, height: sillHeight, depth } = windowSill;
      const p = c.project(u, z);
      const ground = terrainHeight(p.x, p.z);
      const top = (c.base ?? ground) + y + sillHeight / 2;
      c.solid(u, z, sillWidth, depth, top - ground, true, top);
    }
    if (!authoring && id === 156167732 && face.index === 0) {
      furongWindowContacts(c, width, bays, door, variant);
    }
    if (!detail && !solidBeds) continue;
    if (detail) {
      if (authoring && entry) porch(c, door, variant);
      if (!runtimeAnnex || face.index === 0)
        c.box(0, apron.y, apron.z, width, apron.height, apron.depth, "#998c7e");
      for (const s of [-1, 1]) {
        const u = s * (width * 0.5 - 0.37);
        c.add(post, u, height * 0.497, 0.336, 0.068, height, 0.068, "#726c63");
        for (let j = 2; j < height - 1; j += 3.62)
          c.box(u, j, 0.343, 0.191, 0.096, 0.194, "#514e48");
      }
    }
    for (let i = 0; i < bays; i++) {
      const px = bayCentre(i, width, bays);
      if (entry && Math.abs(px - door) < doorwayClearance) continue;
      const style = i + variant;
      if (solidBeds && hasPlanter(style)) solidPlanter(c, px);
      if (!detail) continue;
      const exactRim =
        runtimeAnnex &&
        chemistryMasonry.some(({ x, z }) => {
          const point = c.project(px, planterRim.z);
          return Math.hypot(x - point.x, z - point.z) < 0.02;
        });
      sideBay(c, px, height, style, exactRim);
    }
  }
  c.place();
  if (!authoring && id === 156412908) addChemistryPlinth(c);
}

function yanwuAlleyContacts(c: Campus, width: number, bays: number) {
  const base = c.base ?? terrainHeight(c.ox, c.oz);
  const part = (u: number, v: number, y: number, w: number, depth: number, height: number) => {
    const bottom = base + y - height / 2;
    c.solid(u, v, w, depth, height, true, bottom + height);
    Object.assign(c.game.obstacles.at(-1)!, {
      wall: true,
      retainingWall: true,
      wallBottom: bottom,
    });
  };
  // The graded GLB has a low continuous base and separate projecting sills.
  // The planter in the reviewed bay is under the grass grade.
  part(0, 0, 0.57, width + 0.13, 0.42, 1.165);
  const { z, y, width: sillWidth, depth, height } = windowSill;
  for (let i = 0; i < bays; i++) part(bayCentre(i, width, bays), z, y, sillWidth, depth, height);
}

function furongWindowContacts(
  c: Campus,
  width: number,
  bays: number,
  door: number | undefined,
  variant: number,
) {
  const base = c.base!;
  const contact = (u: number, v: number, w: number, d: number, bottom: number, top: number) => {
    c.solid(u, v, w, d, top - bottom, true, top);
    Object.assign(c.game.obstacles.at(-1)!, { wall: true, wallBottom: bottom });
  };
  const sill = windowSill;
  const rim = planterRim;
  for (let i = 0; i < bays; i++) {
    const u = bayCentre(i, width, bays);
    if (door !== undefined && Math.abs(u - door) < doorwayClearance) continue;
    const centre = base + sill.y;
    contact(u, sill.z, sill.width, sill.depth, centre - sill.height / 2, centre + sill.height / 2);
    const style = i + variant;
    if (!hasPlanter(style)) continue;
    // The masonry rim sinks into the slope in the reviewed bay, where
    // the hedge remains visible. Keep plant contact inside its footprint.
    contact(
      u,
      rim.z,
      rim.width,
      rim.depth,
      base + rim.y - rim.height / 2,
      base + hedgeCentre(u, style) + hedgeHeight * 0.43,
    );
    if (!c.high) plantBay(c, u, style);
  }
}

function raisedPorch(c: Campus, door: number, width: number) {
  const base = c.base!;
  const top = base + apron.y + apron.height / 2;
  const front = apron.z + apron.depth / 2;
  const surfaces = walks(c);
  const stairWidth = 4.2;
  surfaces.landing(c, 0, apron.z, width, apron.depth, top);
  approach(c, door, front, 3.2, stairWidth, top, 3, "#a79b8b");
  // The modelled stone apron is a retaining edge alongside the door stairs.
  const wing = (width - stairWidth) / 2;
  for (const side of [-1, 1])
    surfaces.wall(
      c,
      door + (side * (stairWidth + wing)) / 2,
      apron.z,
      wing,
      apron.depth,
      top - 3,
      top,
    );

  // The compact entrance reuses the central stone box in the model as its sill.
  const sillTop = base + planterRim.y + planterRim.height / 2;
  const tread = (top + sillTop) / 2;
  const run = 0.25;
  const z = planterRim.z + (planterRim.depth + run) / 2;
  const rise = tread - top;
  c.box(door, tread - base - rise / 2, z, planterRim.width, rise, run, "#a79b8b");
  surfaces.landing(c, door, z, planterRim.width, run, tread);
  surfaces.landing(c, door, planterRim.z, planterRim.width, planterRim.depth, sillTop);
  return sillTop - 0.31;
}
function solidPlanter(c: Campus, x: number) {
  const { z, y, width, height, depth } = planterRim;
  const position = c.project(x, z);
  const ground = terrainHeight(position.x, position.z);
  const top = (c.base ?? ground) + y + height / 2;
  c.solid(x, z, width, depth, top - ground, true, top);
}
function porch(c: Campus, x: number, style: number) {
  const frame = style === 1 ? "#854534" : "#b8aa96";
  c.box(x, 1.74, 0.307, 4.07, 3.48, 0.29, frame);
  c.box(x, 1.71, 0.494, 3.47, 3.21, 0.13, "#222323");
  for (const s of [-1, 1]) {
    c.box(x + s * 0.655, 1.56, 0.588, 1.26, 2.36, 0.085, "#1e3038");
    c.box(x + s * 0.139, 1.55, 0.664, 0.04, 0.67, 0.069, "#bead8d");
    c.box(x + s * 1.81, 1.72, 0.677, 0.372, 3.45, 0.468, "#d1c4af");
    c.box(x + s * 1.81, 0.449, 0.67, 0.509, 0.873, 0.561, "#897663");
    c.box(x + s * 1.829, 2.627, 0.97, 0.186, 0.339, 0.136, "#ffebc4");
  }
  c.box(x, 2.91, 0.591, 3.26, 0.33, 0.135, "#263037");
  c.box(x, 3.388, 1.041, 4.648, 0.284, 2.13, frame);
  c.box(x, 3.57, 1.16, 4.87, 0.114, 2.392, "#e6d6bd");
  if (style === 1) c.box(x, 3.78, 1.06, 4.86, 0.176, 2.54, "#a94d34", 0, 0, 0.16);
  if (c.scene.userData.recordLot) modelPorchSteps(c, x);
}
function modelPorchSteps(c: Campus, u: number) {
  const support = c.scene.userData.recordLot ? undefined : walks(c);
  const tread = (v: number, y: number, width: number, h: number, depth: number, color: string) => {
    if (support) support.landing(c, u, v, width, depth, c.base! + y + h / 2);
    else c.box(u, y, v, width, h, depth, color);
  };
  for (let k = 0; k < 3; k++)
    tread(1.343 - k * 0.306, 0.049 + k * 0.101, 4.26 - k * 0.13, 0.095, 0.94, "#aea49b");
  const { z, y, width, height, depth } = porchPath;
  tread(z, y, width, height, depth, "#b9b3a5");
}
function sideBay(c: Campus, x: number, h: number, i: number, exactRim: boolean) {
  if (i % 3 === 2) {
    for (let y = 4.46; y < h - 2; y += 7.24) {
      c.box(x + 1.28, y, 0.43, 0.793, 0.527, 0.43, "#b9b9af");
      c.box(x + 1.28, y, 0.661, 0.66, 0.397, 0.038, "#5d6866");
      for (let j = 0; j < 3; j++)
        c.box(x + 1.28, y - 0.145 + j * 0.128, 0.689, 0.685, 0.033, 0.03, "#c9c6b4");
    }
  }
  const sill = windowSill;
  c.box(x, sill.y, sill.z, sill.width, sill.height, sill.depth, "#cabfaa");
  c.box(x, 2.97, 0.26, 2.127, 0.099, 0.439, "#c6b9a4");
  if (!hasPlanter(i)) return;
  const { z, y, width, height, depth } = planterRim;
  if (!exactRim) c.box(x, y, z, width, height, depth, "#897b6b");
  plantBay(c, x, i);
}

function plantBay(c: Campus, x: number, i: number) {
  for (let j = -1; j <= 1; j++) {
    c.add(
      canopy,
      x + 1.01 * j,
      hedgeCentre(x, i),
      planterRim.z,
      2.16,
      hedgeHeight,
      1,
      i % 2 ? "#788253" : "#56693c",
      j * 0.43,
      0.124,
      0.11,
    );
  }
}
