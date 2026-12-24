import { collegeParts } from "./college";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { elevation } from "./elevation";
// Sculta V4 is the shared source for rendering, walk surfaces and map audits.
declare const KUNLUAN_BASE:string[];
declare const DEWANG_V4: string[];
import { download } from "./model-parts";
export async function library(model: T.Group, scene: T.Scene, source?: ArrayBuffer) {
  const raw = (await new GLTFLoader().parseAsync(source ?? (await download(DEWANG_V4)), "")).scene;
  raw.updateMatrixWorld(true);
  const root = new T.Group();
  root.name = "XA02_Dewang";
  root.userData.version = "Sculta V4";
  root.rotation.y = 0.075;
  root.position.set(-67 - Math.sin(root.rotation.y) * 50, elevation(-67, 89), 89);
  const batches = new Map<string, T.BufferGeometry[]>();
  raw.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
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
              : o.material.name === "chalk"
                ? "faf1da"
                : o.material.name === "shade"
                  ? "908c80"
                  : "c6b4a0";
    const key = color + (overhead ? "_overhead" : "");
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key)!.push(g);
  });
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
    if (/^(XA02|XA01|Wenxuan|Kunluan|Xuewu)/.test(m.name)) model.remove(m);
  // Separate batches keep the neighbouring colleges out of the XA02 footprint.
  const kun=typeof KUNLUAN_BASE==="undefined"
    ? await Bun.file(new URL("../../models/Kunluan-white.glb",import.meta.url)).arrayBuffer()
    : await download(KUNLUAN_BASE);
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
