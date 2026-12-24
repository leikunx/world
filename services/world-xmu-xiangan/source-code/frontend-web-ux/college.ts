import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { studies } from "../../models/landmarks.json";
import { elevation } from "./elevation";
import sites from "./sites.json";

export type Site = (typeof sites)[number];
// The studies share a flat, unregistered Blender plane. Fit each group to
// its campus plot, preserving floor heights and leaving room for entrances.
export const colleges = {
  Xuewu: { id: 383093, width: 76, depth: 119 },
  Kunluan: { id: 383091, width: 77, depth: 119 },
  Wenxuan: { id: 384270, width: 76, depth: 128 },
  Building5: { id: 384269, width: 80, depth: 140 },
  Huang: { id: 384268, width: 143, depth: 56 },
  Zhou: { id: 383094, width: 136, depth: 82 },
  Engineering: { id: -3, width: 100, depth: 50 },
} as const;
export type College = keyof typeof colleges;

const palette: Record<string, string> = {
  stone: "e7ddcc",
  trim: "fff6e6",
  tile: "ab482f",
  ridge: "e89461",
  glass: "234657",
  brick: "934b39",
  metal: "50616a",
  water: "51baba",
  turf: "648944",
  pave: "cbb8a4",
  dark: "493733",
  gold: "cea258",
};

// [x, z, width, depth, base, height, optional upper-ring width and depth].
export function block([x, z, w, d, y, h, topW, topD]: number[]) {
  const geometry = new T.BoxGeometry(w, h, d);
  if (topW !== undefined) {
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) > 0) {
        p.setX(i, (p.getX(i) * topW) / w);
        p.setZ(i, (p.getZ(i) * topD) / d);
      }
    geometry.computeVertexNormals();
  }
  return geometry.translate(x, y + h / 2, z);
}

function extrude([z, depth, ...outline]: number[]) {
  const shape = new T.Shape();
  shape.moveTo(outline[0], outline[1]);
  for (let i = 2; i < outline.length; i += 2) shape.lineTo(outline[i], outline[i + 1]);
  shape.closePath();
  return new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, z);
}

export function batches(root: T.Group) {
  const parts = new Map<string, T.BufferGeometry[]>();
  return {
    add(material: string, g: T.BufferGeometry, visual = false) {
      const key = material + (visual ? "-detail" : "");
      if (!parts.has(key)) parts.set(key, []);
      parts.get(key)!.push(g);
    },
    finish() {
      for (const [key, pieces] of parts) {
        const [material, detail] = key.split("-");
        const name = palette[material];
        const geometry = mergeGeometries(pieces.map((g) => (g.index ? g.toNonIndexed() : g)));
        const mesh = new T.Mesh(
          geometry,
          new T.MeshStandardMaterial({
            color: "#" + name,
            name,
            roughness: material === "glass" ? 0.23 : 0.8,
          }),
        );
        mesh.name = root.name + "_" + key;
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData.visualProxy = !!detail;
        root.add(mesh);
      }
    },
  };
}

export function college(
  model: T.Group,
  name: College,
  inspect?: (site: Site, geometry: T.BufferGeometry) => void,
) {
  const { id, width, depth } = colleges[name];
  const site = sites.find((s) => s.id === id)!;
  const group = new T.Group();
  group.name = name;
  group.position.set(
    site.x,
    elevation(site.x, site.z) + (site.kind === "academic" ? 0.06 : 0),
    site.z,
  );
  group.rotation.y = site.angle ?? 0;
  group.userData.siteId = id;
  const wings = studies[name]["主体/stone"];
  const w = Math.max(...wings.map(([x, , width]) => 2 * Math.abs(x) + width));
  const d = Math.max(...wings.map(([, z, , depth]) => 2 * Math.abs(z) + depth));
  group.scale.set(width / w, 1, depth / d);
  const batch = batches(group);
  for (const [key, components] of Object.entries(studies[name])) {
    const [part, material] = key.split("/");
    const profile = ["山花", "圆窗", "拱券"].includes(part);
    // Projecting cornices and awnings do not support a walker below them.
    const visual = ["挑檐", "雨棚", "层间线脚", "柱头"].includes(part);
    for (const component of components) {
      const geometry = profile ? extrude(component) : block(component);
      batch.add(material, geometry, visual);
    }
  }
  batch.finish();
  if (name === "Engineering") {
    // Ten floors, 49.25 m per the completion survey. Scale the full assembly,
    // including its instanced windows, about the foundation plane.
    const roof = new T.Box3().setFromObject(group).max.y - group.position.y;
    group.scale.y = (49.25 - (group.position.y - elevation(site.x, site.z))) / roof;
  }
  model.add(group);
  if (inspect) {
    group.updateMatrix();
    for (const mesh of group.children as T.Mesh[])
      inspect(site, mesh.geometry.clone().applyMatrix4(group.matrix));
  }
  return group;
}
