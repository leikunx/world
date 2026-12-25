import { collegeParts } from "./college-parts";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { elevation } from "./elevation";
// Sculta V4 is the shared source for rendering, walk surfaces and map audits.

export async function library(model: T.Group, scene: T.Scene, source?: ArrayBuffer, kunSource?: ArrayBuffer) {
  const raw = (await new GLTFLoader().parseAsync(source ?? (await (await import("./resources")).modelBytes("Dewang-v4-white.glb")), "")).scene;
  raw.updateMatrixWorld(true);
  const root = new T.Group();
  root.name = "XA02_Dewang";
  root.userData.version = "Sculta V4";
  root.rotation.y = 0.075;
  root.position.set(-67 - Math.sin(root.rotation.y) * 50, elevation(-67, 89), 89);
  const batches = new Map<string, T.BufferGeometry[]>();
  raw.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    let g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    // The static shell predates the playable reading room. Keep the lintel
    // and both wall returns, but open the full width behind the sliding doors.
    if (o.name === "envelope_F2_3_1" || o.name === "slab_F2_2") {
      const bounds = new T.Box3().setFromBufferAttribute(g.getAttribute("position"));
      const { min, max } = bounds;
      const wall = (left: number, right: number, bottom: number, front = max.z) => {
        const part = new T.BoxGeometry(right - left, max.y - bottom, front - min.z);
        part.deleteAttribute("uv");
        return part.translate((left + right) / 2, (bottom + max.y) / 2, (min.z + front) / 2);
      };
      const parts = [
        wall(min.x, -7.4, min.y),
        wall(7.4, max.x, min.y),
        o.name === "slab_F2_2" ? wall(-7.4, 7.4, min.y, 35.2) : wall(-7.4, 7.4, 9.74),
      ];
      g.dispose();
      g = mergeGeometries(parts);
      for (const part of parts) part.dispose();
    }
    if (/^(entry_61|entry_63_[01]|archivolt_62|archivolt_64_[01]|mullion_39_13)$/.test(o.name)) {
      g.dispose();
      return;
    }
    // The exported central landing covered the highest four treads. Distribute
    // the same rise over the remaining run without editing the source GLB.
    if (o.name.startsWith("central_tread")) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++)
        p.setZ(i, 49.26 + ((p.getZ(i) - 47) * (61.28 - 49.26)) / (61.28 - 47));
    }
    if (o.name === "landing_350_1") g.scale(6.41 / 9.16, 1, 1);
    if (o.name === "bed_354") return;
    g.computeBoundingBox();
    const box = g.boundingBox!;
    const name = o.name;
    const overhead = box.min.y > 9 && box.max.z > 40;
    const color = /^(lantern|oculus_31)/.test(name)
      ? "9fc6df"
      : /^(radials|latitudes)/.test(name)
        ? "595552"
        : /^(tile_slope|hip_|flying_corner|ridge|sway_fascia)/.test(name)
          ? "ab482f"
          : /^(apron|south_tread|central_tread|landing|edge|berm)/.test(name)
            ? "ccc7b9"
            : o.material.name === "smoke" || /^(window|entry|feature|clerestory_lens)/.test(name)
              ? "486578"
              : o.material.name === "chalk" || /^(relief|block)_pier_/.test(name)
                ? "faf1da"
                : o.material.name === "shade"
                  ? "908c80"
                  : "c6b4a0";
    const tread = /^(central|south)_tread/.test(name);
    if (tread) {
      // Bake a contact gradient under the next riser. The compact renderer
      // has no shadow map. Store depth below the lip for grazing views.
      const { position, normal } = g.attributes;
      const tint = new T.BufferAttribute(new Float32Array(position.count * 3), 3);
      const depth = new T.BufferAttribute(new Float32Array(position.count), 1);
      for (let i = 0; i < position.count; i++) {
        const front = position.getZ(i) > (box.min.z + box.max.z) / 2;
        const shade = normal.getY(i) > .7 ? (front ? 1 : .68) : .61;
        tint.setXYZ(i, shade, shade, shade);
        depth.setX(i, box.max.y - position.getY(i));
      }
      g.setAttribute("color", tint);
      g.setAttribute("lipDepth", depth);
    }
    const key = color + (tread ? "_treads" : overhead ? "_overhead" : "");
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key)!.push(g);
  });
  // XQFG-0 south elevation. Estimate the narrow lights above each relief
  // from the adjoining window_34 bays. Keep trim out of walking surfaces.
  function trim(key: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    const part = new T.BoxGeometry(w, h, d).translate(x, y, z);
    part.deleteAttribute("uv");
    batches.get(key + "_overhead")!.push(part);
  }
  for (const x of [-12.9, 12.9]) {
    for (const offset of [-1.32, 0, 1.32]) {
      trim("486578", x + offset, 15.35, 43.19, .92, 2.56, .09);
      trim("faf1da", x + offset, 15.95, 43.26, .97, .085, .08);
    }
    for (const y of [13.88, 16.86, 17.32])
      trim("faf1da", x, y, 41.55, 5.12, .18, 3.98);
  }
  for (const side of [-1, 1]) {
    for (const x of [21.2, 28]) {
      for (const y of [13.88, 16.86, 17.32])
        trim("faf1da", side * x, y, 40.16, x === 28 ? 3.32 : 1.72, .18, 1.32);
    }
    for (const x of [27.4, 28.6]) {
      trim("486578", side * x, 15.35, 40.65, .8, 2.56, .09);
      trim("faf1da", side * x, 15.95, 40.72, .85, .085, .08);
    }
  }
  // The campus gallery shows diagonal ties converging on a small central ring.
  const ties = batches.get("595552")!;
  function strut(a: T.Vector3, b: T.Vector3) {
    const axis = b.clone().sub(a);
    const g = new T.CylinderGeometry(0.052, 0.052, axis.length(), 6);
    g.deleteAttribute("uv");
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()),
    );
    g.translate(...a.lerp(b, 0.5).toArray());
    ties.push(g);
  }
  function joint(i: number, r: number, y: number) {
    const angle = (i * Math.PI) / 16;
    return new T.Vector3(r * Math.cos(angle), y, 0.87 * r * Math.sin(angle));
  }
  for (let i = 0; i < 32; i++) {
    strut(joint(i, 1.5, 40.4), joint(i + 1, 1.5, 40.4));
    strut(joint(i, 1.5, 40.4), joint(i, 3.8, 42.04));
    strut(joint(i, 1.5, 40.4), joint(i + 3, 3.8, 42.04));
    strut(joint(i, 3.8, 42.04), joint(i - 2, 10.5, 41.3));
    strut(joint(i, 3.8, 42.04), joint(i + 1, 10.5, 41.3));
    strut(joint(i + 1, 10.5, 41.3), joint(i, 13.4, 40.56));
    strut(joint(i, 13.4, 40.56), joint(i + 1, 15.3, 39.1));
  }
  for (const [key, parts] of batches) {
    const name = key.slice(0, 6);
    const material = new T.MeshStandardMaterial({ name, color: "#" + name, side: T.DoubleSide });
    if (name === "9fc6df") {
      Object.assign(material, {
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        roughness: 0.16,
      });
    }
    const mesh = new T.Mesh(mergeGeometries(parts), material);
    mesh.name = "XA02_" + key;
    mesh.userData.visualProxy = key.endsWith("_overhead");
    mesh.castShadow = mesh.receiveShadow = !material.transparent;
    root.add(mesh);
    for (const part of parts) part.dispose();
  }
  for (const m of [...model.children])
    if (/^(XA02|XA01|XA10|Wenxuan|Kunluan|Xuewu)/.test(m.name)) model.remove(m);
  // Separate batches keep the neighbouring colleges out of the XA02 footprint.
  const kun=kunSource ?? await (await import("./resources")).modelBytes("Kunluan-white.glb");
  const shell=(await new GLTFLoader().parseAsync(kun,"")).scene;
  shell.name="Kunluan";
  shell.position.set(69,elevation(69,82),82);
  shell.rotation.y=-.105;
  shell.traverse(part=>{
    if(!(part instanceof T.Mesh))return;
    part.userData.visualProxy=part.name.includes("canopy");
    const color=part.name.includes("roof")?"ab482f":"faf1da";
    part.material=new T.MeshStandardMaterial({name:color,color:"#"+color,side:T.DoubleSide});
    part.castShadow=part.receiveShadow=true;
  });
  model.add(shell);
  for (const [name, cx, cz, rotation] of [
    ["Wenxuan", -199, 117, 0],

    ["Xuewu", 177, 91, Math.PI / 2],
  ] as const) {
    const college = new T.Group();
    college.name = name;
    college.position.set(cx, elevation(cx, cz), cz);
    college.rotation.y = rotation + (name === "Wenxuan" ? 0.36 : -0.105);
    const { parts, awning } = collegeParts(name, rotation);
    college.add(awning);
    for (const [color, geometries] of parts) {
      const mesh = new T.Mesh(
        mergeGeometries(geometries),
        new T.MeshStandardMaterial({
          color: "#" + color,
          name: color,
          side: T.DoubleSide,
        }),
      );
      mesh.name = name + "_" + color;
      mesh.castShadow = mesh.receiveShadow = true;
      college.add(mesh);
    }
    model.add(college);
  }
  model.add(root);

  model.updateMatrixWorld(true);
}
