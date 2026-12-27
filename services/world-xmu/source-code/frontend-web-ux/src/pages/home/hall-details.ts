import { detailDistances, detailHysteresis } from "./siming-range";
import * as T from "three";
import { auditorium, studentCentre } from "./hall-shell";
import { ziqinEntranceFinish } from "./ziqin-entrance-finish";

type Seat = { x: number; z: number; y: number; number: number };
export function seatingPlan() {
  const groups = new Map<string, Seat[]>();
  for (const bank of auditorium.banks) {
    const [centre, d, y, count, spacing, upper] = bank as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    for (let i = 0; i < count; i++) {
      const x = centre + (i - (count - 1) / 2) * spacing;
      const outer = Math.abs(x) > 9;
      // The 2014 stalls plan numbers seats from the central aisle outwards,
      // odd to the west, even to the east. Never close up a column gap.
      const offset = outer
        ? 16 + Math.round((Math.abs(x) - 9.88) / spacing)
        : Math.round((Math.abs(x) - 1.285) / spacing);
      const number = upper ? 0 : 2 * (offset + 1) - (x < 0 ? 1 : 0);
      const key = [upper, Math.floor((x + 20) / 13.5), Math.floor(d / 10)].join("/");
      let seats = groups.get(key);
      if (!seats) {
        seats = [];
        groups.set(key, seats);
      }
      seats.push({ x, y, z: -d, number });
    }
  }
  return groups;
}

function numerals() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext("2d")!;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillStyle = "#fff";
  for (let n = 1; n <= 68; n++)
    ctx.fillText(String(n), (((n - 1) % 8) + 0.5) * 64, (Math.floor((n - 1) / 8) + 0.5) * 32);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map, color: 0xfff6e7, alphaTest: 0.35 });
}

function numbers(seats: Seat[], paint: T.Material, origin: T.Vector3) {
  const vertices: number[] = [],
    uv: number[] = [],
    triangles: number[] = [];
  for (const p of seats) {
    if (!p.number) continue;
    const x = p.x - origin.x,
      y = p.y - origin.y + 0.868,
      z = p.z - origin.z + 0.256;
    const base = vertices.length / 3,
      u = ((p.number - 1) % 8) / 8,
      v = 1 - Math.floor((p.number - 1) / 8) / 9;
    vertices.push(
      x - 0.071,
      y - 0.035,
      z,
      x + 0.071,
      y - 0.035,
      z,
      x + 0.071,
      y + 0.035,
      z,
      x - 0.071,
      y + 0.035,
      z,
    );
    uv.push(u, v - 1 / 9, u + 1 / 8, v - 1 / 9, u + 1 / 8, v, u, v);
    triangles.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geometry = new T.BufferGeometry();
  geometry.setIndex(triangles);
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const mesh = new T.Mesh(geometry, paint);
  mesh.name = "Stall numbers";
  return mesh;
}

function furnish(source: T.Mesh, parent: T.Group) {
  const chair = source.geometry;
  const finish = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: 25,
    specular: 0x534431,
    emissive: 0x231008,
  });
  const wood = new T.MeshLambertMaterial({ color: 0x743c2b, emissive: 0x1f0e07 });
  // Thin backs leave the gap under each row visible from the gallery.
  const proxy = new T.BoxGeometry(0.405, 0.45, 0.064);
  const paint = typeof document === "undefined" ? undefined : numerals();
  const transform = new T.Matrix4();
  for (const [section, seats] of seatingPlan()) {
    // Upper places share long benches built in Blender. Only the numbered
    // stalls have separate arms, vertical spindles and seat backs.
    if (!seats[0]!.number) continue;
    const lod = new T.LOD(),
      near = new T.Group();
    const full = new T.InstancedMesh(chair, finish, seats.length);
    const distant = new T.InstancedMesh(proxy, wood, seats.length);
    const mid = lod.position;
    for (const p of seats) {
      mid.x += p.x;
      mid.y += p.y;
      mid.z += p.z;
    }
    mid.multiplyScalar(1 / seats.length);
    for (const [i, p] of seats.entries()) {
      transform.makeTranslation(p.x - mid.x, p.y - mid.y, p.z - mid.z);
      full.setMatrixAt(i, transform);
      transform.setPosition(p.x - mid.x, p.y + 0.648 - mid.y, p.z + 0.201 - mid.z);
      distant.setMatrixAt(i, transform);
    }
    full.name = "Walnut " + section;
    full.receiveShadow = distant.receiveShadow = true;
    near.add(full);
    if (paint) near.add(numbers(seats, paint, mid));
    lod.addLevel(near, 0);
    lod.addLevel(distant, 19.7, 0.09);
    lod.addLevel(new T.Group(), 61, 0.07);
    parent.add(lod);
  }
}

// Local GLBs carry only the finish. Mesh topology and all physical passages
// are present even when a transfer fails or optional downloads are paused.
export function hallDetails(model: T.Group, name: string) {
  const isHall = name === "jiannan-hall";
  const plan = isHall ? auditorium : studentCentre;
  const [x, z, yaw, y] = plan.frame as [number, number, number, number];
  const root = new T.Group(),
    detail = new T.Group();
  root.name = name;
  root.position.set(x, y, z);
  root.rotation.y = yaw;
  const paint = new T.MeshLambertMaterial({ vertexColors: true });
  const warm = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x504a43 });
  const light = new T.MeshBasicMaterial({ vertexColors: true });
  const glass = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x9cadc0, shininess: 42 });
  const boards = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x462d1f });
  const lacquer = new T.MeshPhongMaterial({
    vertexColors: true,
    specular: 0x74503c,
    shininess: 24,
    emissive: 0x220e05,
  });
  const stage = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x070305 });
  for (const obj of [...model.children]) {
    if (!(obj instanceof T.Mesh) || !obj.geometry.hasAttribute("color"))
      throw Error("Invalid architectural mesh " + obj.name);
    const key = obj.name.replaceAll("_", " ");
    if (key === "Walnut") {
      furnish(obj, detail);
      continue;
    }
    const finish =
      key === "Gallery benches"
        ? lacquer
        : key === "Maple boards"
          ? boards
          : key === "House lights"
            ? light
            : /Acoustic panels|Ivory gallery|Proscenium finish/.test(key)
              ? warm
              : /Velvet|Spot housings|Stage blackout/.test(key)
                ? stage
                : /Glass drum|Ziqin lettering|Street ribbons|Entry/.test(key)
                  ? glass
                  : paint;
    obj.material = (isHall ? undefined : ziqinEntranceFinish(obj, key)) ?? finish;
    obj.receiveShadow = true;
    obj.castShadow = /Ionic|South cornices|Canopy joints|Carved lanterns/.test(key);
    detail.add(obj);
  }
  const lod = new T.LOD(),
    offset = isHall ? -27 : 0;
  lod.position.z = offset;
  detail.position.z = -offset;
  lod.addLevel(detail, 0);
  lod.addLevel(
    new T.Group(),
    detailDistances[isHall ? "jiannan-hall" : "ziqin-centre"],
    detailHysteresis,
  );
  root.add(lod);
  return root;
}
