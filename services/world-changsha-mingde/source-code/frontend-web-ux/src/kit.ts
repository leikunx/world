import { originalPlan } from "./edition";
import * as T from "three";
import { scultaSolids } from "./sculta-solids";
import { type Pack, downloads } from "./download";
import architecture from "./assets/architecture.glb?url&kit";
import sports from "./assets/sports.glb?url&kit";
import lakeside from "./assets/lakeside.glb?url&kit";
import type { Zone } from "./site";
import { surfaces, type Finish } from "./materials";
export type KitName =
  | "castPanel"
  | "lionFacet"
  | "mottoRock"
  | "historyRock"
  | "virtueRock"
  | "curl"
  | "rosette"
  | "parcel"
  | "fieldBase"
  | "sprig"
  | "folio"
  | "bead"
  | "brushTip"
  | "shore"
  | "panel"
  | "plinth"
  | "oval"
  | "quarterLanding"
  | "forecourtBed"
  | "block"
  | "pillar"
  | "coping"
  | "column"
  | "branch"
  | "hip"
  | "gable"
  | "gableSlope"
  | "arch"
  | "archband"
  | "cantilever"
  | "rail"
  | "roofRidge"
  | "pagoda"
  | "lotus"
  | "pier"
  | "stone"
  | "lotusLeaf"
  | "apronFill"
  | "hardCourt"
  | "upperYard"
  | "stepLip"
  | "stepDeck"
  | "exercisePad"
  | "exerciseStrip"
  | "southYard"
  | "hoop"
  | "oculus"
  | "oculusPane"
  | "jamb"
  | "canopy"
  | "truss";
export const pi = Math.PI;
const packs: Record<"base" | Zone, Pack> = { base: architecture, west: sports, north: lakeside };
export function normalizedSolid(solid: T.BufferGeometry) {
  // Each normalized face needs independent coordinates and UVs even if Sculta
  // maps multiple names to one shared set of buffer views.
  const geo = solid.clone();
  geo.center();
  geo.computeBoundingBox();
  const dim = geo.boundingBox!.getSize(new T.Vector3());
  geo.scale(1 / dim.x, 1 / dim.y, 1 / dim.z);
  return geo;
}

export class Library {
  constructor(readonly indexFeatures = false) {}
  readonly geometry = new Map<string, T.BufferGeometry>();
  readonly materials = surfaces();
  private readonly downloads = downloads();
  private jobs = new Map<string, Promise<void>>();
  plan(zone: Zone) {
    this.downloads.plan(packs[zone]);
  }
  load(id: "base" | Zone) {
    let job = this.jobs.get(id);
    if (job) return job;
    job = this.downloads
      .get(packs[id])
      .then((buffer) => {
        for (const [name, solid] of scultaSolids(buffer)) {
          const geo = normalizedSolid(solid);
          const p = geo.getAttribute("position");
          const uv = new Float32Array(p.count * 2);
          for (let i = 0; i < p.count; i++) {
            uv[i * 2] = p.getX(i) + 0.5;
            uv[i * 2 + 1] = ["panel", "oval"].includes(name) ? 0.5 - p.getZ(i) : p.getY(i) + 0.5;
          }
          // The pages face +Z. Map the reverse and edge faces into
          // the unlettered margin to avoid mirror writing on the back.
          if (name === "folio") {
            const normals = geo.getAttribute("normal");
            for (let i = 0; i < p.count; i++)
              if (normals.getZ(i) < 0.25) {
                uv[i * 2] = 0;
                uv[i * 2 + 1] = 0;
              }
          }
          if (name === "mottoRock" || name === "historyRock" || name === "virtueRock") {
            // Only the last flat loft ring is cut with letters. Map the
            // remaining facets onto the plain top band of the stone.
            const normals = geo.getAttribute("normal");
            for (let i = 0; i < p.count; i++) {
              if (normals.getZ(i) > 0.9999 && p.getZ(i) > 0.4999) continue;
              const horizontal = Math.abs(normals.getY(i)) > 0.65;
              uv[2 * i] =
                horizontal || Math.abs(normals.getZ(i)) > 0.5 ? p.getX(i) + 0.5 : p.getZ(i) + 0.5;
              uv[2 * i + 1] = 0.91 + 0.085 * ((horizontal ? p.getZ(i) : p.getY(i)) + 0.5);
            }
          }
          geo.setAttribute("uv", new T.BufferAttribute(uv, 2));
          this.geometry.set(name, geo);
          if (name === "panel") {
            // Use the positive face of the Sculta panel for foliage. Round the normals
            // across the crown. The card is two-sided, so do not draw a second box.
            const corners: number[] = [],
              coords: number[] = [],
              normals: number[] = [];
            for (let i = 0; i < (geo.index?.count ?? p.count); i += 3) {
              const face = [i, i + 1, i + 2].map((j) => (geo.index ? geo.index.getX(j) : j));
              if (!face.every((j) => p.getZ(j) > 0.49)) continue;
              // Bend the tip of each spray with a shallow central fold.
              // The four exposed edges give four triangles. The diagonal
              // shared by both source triangles must not create more faces.
              const outer = (x: number, y: number) => {
                corners.push(x, y, 0);
                coords.push(x + 0.5, y + 0.5);
                normals.push(x, Math.max(y, 0.18), 0.52);
              };
              if (originalPlan) {
                for (const j of face) outer(p.getX(j), p.getY(j));
                continue;
              }
              for (let k = 0; k < 3; k++) {
                const a = face[k]!,
                  c = face[(k + 1) % 3]!;
                if (p.getX(a) !== p.getX(c) && p.getY(a) !== p.getY(c)) continue;
                outer(p.getX(a), p.getY(a));
                outer(p.getX(c), p.getY(c));
                corners.push(0, 0, 0.91);
                coords.push(0.5, 0.5);
                normals.push(0, 0.46, 0.68);
              }
            }
            const leaf = new T.BufferGeometry();
            leaf.setAttribute("position", new T.Float32BufferAttribute(corners, 3));
            leaf.setAttribute("uv", new T.Float32BufferAttribute(coords, 2));
            leaf.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
            this.geometry.set("sprig", leaf);
          }
        }
      })
      .catch((e) => {
        this.jobs.delete(id);
        throw e;
      });
    this.jobs.set(id, job);
    return job;
  }
}
export type FeatureRange = [name: string, start: number, end: number];
type PartSet = {
  shape: KitName;
  mat: T.Material;
  matrices: T.Matrix4[];
  colors: T.Color[];
  ranges?: FeatureRange[];
};
const done = () => {};
const up = new T.Vector3(0, 1, 0);
export type Tint = number | string | T.Color;
export type Material = Finish | T.Material;
export class Builder {
  readonly root = new T.Group();
  readonly items = new Map<string, PartSet>();
  private t = new T.Object3D();
  private shift = 0;
  // The sandbox shares draw calls between neighbouring structures. Retain
  // only their ranges in those batches, without splitting the meshes or
  // keeping an extra identifier for each instance in the pedestrian game.
  beginFeature(name: string) {
    if (!this.lib.indexFeatures) return done;
    const start = new Map<PartSet, number>();
    for (const set of this.items.values()) start.set(set, set.matrices.length);
    return () => {
      for (const set of this.items.values()) {
        const i = start.get(set) ?? 0,
          end = set.matrices.length;
        if (end > i) (set.ranges ??= []).push([name, i, end]);
      }
    };
  }
  atLevel(y: number, build: (b: Builder) => void) {
    this.shift += y;
    try {
      build(this);
    } finally {
      this.shift -= y;
    }
  }
  constructor(
    public lib: Library,
    public low: boolean,
  ) {}
  // Positions specify the bottom of each element. UVs are made at the kit's metre scale.
  add(
    shape: KitName,
    color: Tint,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
    finish: Material = "plain",
    tilt = 0,
    roll = 0,
  ) {
    this.t.position.set(x, y + h / 2, z);
    this.t.rotation.set(tilt, angle, roll, "YXZ");
    this.t.scale.set(w, h, d);
    this.emit(shape, color, finish);
  }
  box(
    color: Tint,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
    finish: Material = "plain",
  ) {
    this.add("block", color, x, y, z, w, h, d, angle, finish);
  }
  beam(
    shape: KitName,
    color: Tint,
    a: number[],
    b: number[],
    width: number,
    depth = width,
    finish: Material = "plain",
  ) {
    const start = new T.Vector3().fromArray(a),
      end = new T.Vector3().fromArray(b);
    const axis = end.clone().sub(start);
    this.t.scale.set(width, axis.length(), depth);
    this.t.quaternion.setFromUnitVectors(up, axis.normalize());
    this.t.position.copy(start).lerp(end, 0.5);
    this.emit(shape, color, finish);
  }
  path(
    color: Tint,
    a: readonly number[],
    b: readonly number[],
    width: number,
    top = 0.08,
    h = 0.1,
    finish: Material = "plain",
  ) {
    const x = a[0]!,
      z = a[1]!,
      dx = b[0]! - x,
      dz = b[1]! - z;
    this.box(
      color,
      x + dx / 2,
      top - h,
      z + dz / 2,
      Math.hypot(dx, dz) + 0.04,
      h,
      width,
      -Math.atan2(dz, dx),
      finish,
    );
  }
  private emit(shape: KitName, tint: Tint, finish: Material) {
    const mat = typeof finish === "string" ? this.lib.materials[finish] : finish;
    const key = shape + ":" + mat.id;
    let bucket = this.items.get(key);
    if (!bucket) {
      bucket = { shape, mat, matrices: [], colors: [] };
      this.items.set(key, bucket);
    }
    this.t.updateMatrix();
    const m = this.t.matrix.clone();
    m.elements[13] += this.shift;
    bucket.matrices.push(m);
    bucket.colors.push(new T.Color(tint));
  }
  build(name: string) {
    this.root.name = name;
    for (const { mat, shape, matrices, colors, ranges } of this.items.values()) {
      const geometry = this.lib.geometry.get(shape);
      if (!geometry) throw Error("未载入构件 " + shape);
      const mesh = new T.InstancedMesh(geometry, mat, matrices.length);
      if (ranges) mesh.userData.ranges = ranges;
      mesh.name = name + " · " + shape + " · " + mat.name;
      for (let i = 0; i < matrices.length; i++) {
        mesh.setMatrixAt(i, matrices[i]!);
        mesh.setColorAt(i, colors[i]!);
      }
      mesh.castShadow = !["glass", "decal", "water", "mark", "shadow"].includes(mat.name);
      mesh.receiveShadow = mat.name !== "shadow";
      mesh.computeBoundingSphere();
      this.root.add(mesh);
    }
    this.items.clear();
    return this.root;
  }
}
// A facade's positive local Z faces the viewer. Local X runs from left to right.
export function facade(b: Builder, cx: number, cz: number, yaw: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return (
    shape: KitName,
    color: Tint,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    finish: Material = "plain",
    rot = 0,
  ) => b.add(shape, color, cx + c * x + s * z, y, cz - s * x + c * z, w, h, d, yaw + rot, finish);
}
export type Facade = ReturnType<typeof facade>;
