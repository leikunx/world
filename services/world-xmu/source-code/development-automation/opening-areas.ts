import { Box3, CanvasTexture, Object3D, Scene, type BufferGeometry } from "three";
import { bounds } from "../backend-service/landmarks";
import { Game } from "../frontend-web-ux/src/pages/home/game";
import { Campus, cube, post } from "../frontend-web-ux/src/pages/home/campus";
import { worldSections } from "../frontend-web-ux/src/pages/home/scenery";
import { inPassage, terrainHeight } from "../frontend-web-ux/src/pages/home/relief";
import { grid, gridHeights } from "../frontend-web-ux/src/pages/home/heightmap";
import { map, span, type Outline } from "../frontend-web-ux/src/pages/home/geography";
import { segments } from "../frontend-web-ux/src/pages/home/terrain";
import { bank } from "../frontend-web-ux/src/pages/home/kindergarten-bank";
import { lawBank } from "../frontend-web-ux/src/pages/home/law-bank";
import { libraryFrame, needsLibrary } from "../frontend-web-ux/src/pages/home/library-frame";
import { libraryPlacement } from "../frontend-web-ux/src/pages/home/library-facade";
import { library, libraryId } from "../frontend-web-ux/src/pages/home/library-steps";
import { needsDeck } from "../frontend-web-ux/src/pages/home/training-dock";
import { canopy, leaf } from "../frontend-web-ux/src/pages/home/plants";
import {
  areaKey,
  areaWidth,
  areaMargin,
  cellWidth,
  cells,
  type AreaIndex,
} from "../frontend-web-ux/src/pages/home/opening-area";
import type { AreaShape, Region, SceneryItem } from "../frontend-web-ux/src/pages/home/area-frame";
import { shapes } from "../frontend-web-ux/src/pages/home/vicinity";
import type { ResourceParts } from "../frontend-web-ux/src/shared/parts";

type ItemBounds = { x: number; z: number; w: number; d: number };
type CustomShape = { data: AreaShape; instances: { item: SceneryItem; bounds: ItemBounds }[] };

// This synchronous build pass needs the drawing transforms and collision
// registrations but no lettering, image uploads or browser. Nothing reads
// pixels for geometry. Keep the canvas adapter local to the export.
function survey(game: Game) {
  const items: SceneryItem[] = [];
  const crowns: { x: number; z: number; tree: Region["crowns"][number] }[] = [];
  const lots = new Map<SceneryItem, string>();
  const customShapes = new Map<BufferGeometry, CustomShape>();
  const transform = new Object3D();
  const bounds = new Box3();
  const scene = new Scene();
  scene.userData.localSurvey = true;
  const c = Campus.forWorld(scene, game, false);
  c.sign = () => {};
  // One transform reproduces all 24 leaf cards and branches of a tree.
  c.crown = (x, z, scale, h) => {
    const p = c.project(x, z);
    crowns.push({
      ...p,
      tree: [c.ox, c.oz, c.axis, c.base ?? terrainHeight(p.x, p.z), x, z, scale, h],
    });
  };
  const cm = (n: number) => Math.round(n * 100);
  const angle = (n: number) => Math.round(n * 1000);
  c.add = (shape, x, y, z, w, h, d, color, yaw = 0, roll = 0, pitch = 0) => {
    const index = shapes.indexOf(shape);
    const custom = index < 0 && shape.userData.openingArea === true;
    if (index < 0 && !custom) return;
    const p = c.project(x, z);
    // Keep structural masses, wall panels and tree trunks. The full district
    // supplies individual panes, lettering, ornament and fine planting.
    if (
      !custom &&
      shape !== canopy &&
      shape !== leaf &&
      !(shape === post && h >= 1.5) &&
      Math.max(w * h, h * d, d * w) < 3 &&
      !(shape === cube && w * d > 0.1 && (h < 0.6 || !c.lot) && game.walks?.nearby(p.x, p.z))
    )
      return;
    let heading = yaw + c.axis;
    // The regional survey reads the source lot directly, bypassing GLB
    // grading. Fit these instances before centimetre quantisation. The
    // south windows and the new forecourt have their own world positions.
    if (c.lot === "OSM " + libraryId) {
      const entrance = libraryPlacement(p.x, p.z);
      if (entrance) {
        p.x = entrance.x;
        p.z = entrance.z;
        // Side windows face across the facade. Only their depth shrinks.
        const { scale } = libraryFrame;
        if (Math.abs(Math.sin(heading)) > 0.5) d *= scale;
        else {
          w *= Math.hypot(Math.cos(roll) * scale, Math.sin(roll));
          roll = Math.atan2(Math.sin(roll), Math.cos(roll) * scale);
        }
        heading += libraryFrame.yaw;
        if (shape === cube && y === h / 2) {
          // Keep the top fixed, including the tallest of the upper treads.
          const extra = h > library.upper.count * library.upper.rise ? 1.6 : 0.2;
          h += extra;
          y -= extra / 2;
        }
      }
    }
    const height = y + (c.base ?? terrainHeight(p.x, p.z));
    const item: SceneryItem = [
      index,
      cm(p.x),
      cm(height),
      cm(p.z),
      cm(w),
      cm(h),
      cm(d),
      color,
      angle(heading),
      angle(roll),
      angle(pitch),
    ];
    if (!custom) {
      items.push(item);
      if (c.lot.startsWith("OSM ")) lots.set(item, c.lot);
      return;
    }

    // Keep one copy of each opted-in mesh. Its full world bounds determine
    // which survey squares contain it, including geometry outside an edge.
    let entry = customShapes.get(shape);
    if (!entry) {
      const data: AreaShape = { positions: Array.from(shape.getAttribute("position").array) };
      if (shape.index) data.indices = Array.from(shape.index.array);
      customShapes.set(shape, (entry = { data, instances: [] }));
    }
    if (!shape.boundingBox) shape.computeBoundingBox();
    transform.position.set(p.x, height, p.z);
    transform.rotation.set(pitch, heading, roll, "YXZ");
    transform.scale.set(w, h, d);
    transform.updateMatrix();
    bounds.copy(shape.boundingBox!).applyMatrix4(transform.matrix);
    entry.instances.push({
      item,
      bounds: {
        x: (bounds.min.x + bounds.max.x) / 2,
        z: (bounds.min.z + bounds.max.z) / 2,
        w: bounds.max.x - bounds.min.x,
        d: bounds.max.z - bounds.min.z,
      },
    });
  };
  // The Blender export extrudes ordinary mapped lots. Use wall segments at
  // the same elevations here, leaving fitted doorways and courtyards open.
  scene.userData.recordFootprint = (
    name: string,
    outline: Outline,
    base: number,
    h: number,
    color: string,
  ) => {
    if (!game.obstacles.some((o) => o.outline === outline)) return;
    segments([...outline, outline[0]!], (x, z, width, yaw) => {
      items.push([
        shapes.indexOf(cube),
        cm(x),
        cm(base + h / 2),
        cm(z),
        cm(width),
        cm(h),
        20,
        color,
        angle(yaw),
        0,
        0,
      ]);
      lots.set(items.at(-1)!, name);
    });
  };
  const noop = () => {};
  const bitmap = (width: number, height: number) => ({
    width,
    height,
    data: new Uint8ClampedArray(width * height * 4),
  });
  class Canvas {
    getContext() {
      return {
        fillRect: noop,
        putImageData: noop,
        scale: noop,
        save: noop,
        fillText: noop,
        restore: noop,
        translate: noop,
        beginPath: noop,
        moveTo: noop,
        lineTo: noop,
        stroke: noop,
        ellipse: noop,
        fill: noop,
        createImageData: bitmap,
        getImageData: (_x: number, _y: number, w: number, h: number) => bitmap(w, h),
        createLinearGradient: () => ({ addColorStop: noop }),
        createRadialGradient: () => ({ addColorStop: noop }),
      };
    }
  }
  if (typeof document !== "undefined" || typeof HTMLCanvasElement !== "undefined")
    throw Error("Run the terrain export with Bun");
  try {
    Object.assign(globalThis, {
      document: { createElement: () => new Canvas() },
      HTMLCanvasElement: Canvas,
    });
    const paint = new CanvasTexture({} as HTMLCanvasElement);
    for (const _ of worldSections(scene, game, false, paint, undefined, c)) {
      /* collect every area */
    }
  } finally {
    Reflect.deleteProperty(globalThis, "document");
    Reflect.deleteProperty(globalThis, "HTMLCanvasElement");
  }
  return { items, crowns, lots, customShapes };
}

// Reserve areas with additional surfaces for their full scene. The same
// bounds hold the player on surveyed ground during a slow transfer.
function restricted(game: Game, x: number, z: number) {
  const pad = cellWidth;
  return (
    inPassage(x, z, pad) ||
    needsDeck(x, z, 24) ||
    game.footbridge?.project(x, z) ||
    game.bridges?.nearby(x, z) ||
    needsLibrary(x, z, pad) ||
    [bank, lawBank].some(
      (b) => x >= b.west - pad && x <= b.east + pad && z >= b.north - pad && z <= b.south + pad,
    )
  );
}

function pack(region: Region) {
  const { i, j, dx, dz } = region.tile;
  const json = new TextEncoder().encode(JSON.stringify(region));
  const end = 4 + 4 * (dx + 1) * (dz + 1);
  const frame = new Uint8Array(end + json.length);
  new DataView(frame.buffer).setUint32(0, end, true);
  const heights = new Float32Array(frame.buffer, 4, (end - 4) / 4);
  for (let row = 0; row <= dz; row++) {
    const start = (j + row) * (grid.cols + 1) + i;
    heights.set(gridHeights.subarray(start, start + dx + 1), row * (dx + 1));
  }
  frame.set(json, end);
  return frame;
}

export function openingAreas(parts: (name: string, data: Uint8Array) => ResourceParts) {
  const game = new Game();
  const { items, crowns, lots, customShapes } = survey(game);
  const index: AreaIndex = {};
  const water = new Set(map.water.map(([, ring]) => ring));
  const obstacles = game.obstacles.filter((o) => !o.outline || !water.has(o.outline));
  for (let x = Math.floor(bounds.west / areaWidth) * areaWidth; x <= bounds.east; x += areaWidth)
    for (
      let z = Math.floor(bounds.north / areaWidth) * areaWidth;
      z <= bounds.south;
      z += areaWidth
    ) {
      const key = areaKey({ x, z });
      const i = Math.max(0, (x - areaMargin - grid.x) / grid.step);
      const j = Math.max(0, (z - areaMargin - grid.z) / grid.step);
      const dx = Math.min(grid.cols, (x + areaWidth + areaMargin - grid.x) / grid.step) - i;
      const dz = Math.min(grid.rows, (z + areaWidth + areaMargin - grid.z) / grid.step) - j;
      const inRange = (px: number, pz: number, w = 0, d = w) =>
        Math.abs(px - x - areaWidth / 2) <= areaWidth / 2 + areaMargin + w &&
        Math.abs(pz - z - areaWidth / 2) <= areaWidth / 2 + areaMargin + d;
      const intersects = (b: { x: number; z: number; w: number; d: number }) =>
        inRange(b.x, b.z, b.w / 2, b.d / 2);
      // Keep an entire building when its roof or facade crosses an edge.
      const visible = new Set(
        map.buildings
          .filter(([, height, p]) => {
            const b = span(p);
            return inRange(b.x, b.z, b.w / 2 + height, b.d / 2 + height);
          })
          .map(([id]) => "OSM " + id),
      );
      const region: Region = {
        key,
        tile: { i, j, dx, dz },
        obstacles: obstacles.filter(intersects),
        walls: game.walls.filter((p) => intersects(span(p))),
        areas: game.areas.filter((a) => intersects(span(a.outline))),
        walks: game.walks!.region(x - areaMargin, z - areaMargin, areaWidth + areaMargin * 2),
        crowns: crowns.filter((p) => inRange(p.x, p.z)).map((p) => p.tree),
        items: items.filter((item) => {
          const lot = lots.get(item);
          if (lot) return visible.has(lot);
          const [, u, , v, w, , d] = item;
          return inRange(u / 100, v / 100, Math.max(w, d) / 200);
        }),
      };
      for (const { data, instances } of customShapes.values()) {
        const local = instances.filter(({ bounds }) => intersects(bounds));
        if (!local.length) continue;
        const list = (region.customShapes ??= []);
        const id = shapes.length + list.length;
        list.push(data);
        for (const { item } of local) {
          const instance: SceneryItem = [...item];
          instance[0] = id;
          region.items.push(instance);
        }
      }
      const mask = new Uint8Array(Math.ceil((cells * cells) / 8));
      for (let bit = 0; bit < cells * cells; bit++) {
        const u = x + ((bit % cells) + 0.5) * cellWidth;
        const v = z + (Math.floor(bit / cells) + 0.5) * cellWidth;
        if (restricted(game, u, v)) mask[bit >> 3]! |= 1 << (bit & 7);
      }
      index[key] = parts("area", pack(region));
      if (mask.some(Boolean)) index[key].restricted = Buffer.from(mask).toString("base64");
    }
  return index;
}
