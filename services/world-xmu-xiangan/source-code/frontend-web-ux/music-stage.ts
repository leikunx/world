import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { modelBytes } from "./model-bytes";
import { stageModels } from "./landmark-models";
import { elevation } from "./elevation";

// XA03, lakeside stage. Three arches share feet at the vertices of an equilateral triangle.
export function musicStage(model: T.Group) {
  const old = model.getObjectByName("Square");
  old?.removeFromParent();
  const root = new T.Group();
  root.name = "MusicStage";
  root.position.set(151, elevation(151, -173), -173);
  model.add(root);
  function add(g: T.BufferGeometry, color: number, name: string, overhead = false) {
    const mesh = new T.Mesh(
      g,
      new T.MeshStandardMaterial({ color, side: T.DoubleSide, roughness: 0.68 }),
    );
    mesh.name = name;
    mesh.userData.visualProxy = overhead;
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  }
  add(new T.CylinderGeometry(23, 23, 0.22, 96).translate(0, 0.54, 0), 0xc6b9a6, "MusicApron");
  add(new T.CylinderGeometry(18, 18.1, 0.34, 96).translate(0, 0.82, 0), 0xb68353, "MusicFloor");
  add(new T.CylinderGeometry(18.5, 18.5, 0.17, 96).translate(0, 0.735, 0), 0xa4805a, "MusicStep");
  const paths: T.BufferGeometry[] = [];
  // Local d runs inland from the centre of the circular stage.
  // Heights are estimated from the student plaza photographs.
  function lawnHeight(x: number, d: number) {
    const edge =
      T.MathUtils.smoothstep(48 - Math.abs(x), 0, 23) * T.MathUtils.smoothstep(d, 15, 21);
    const rise =
      1.22 * T.MathUtils.smoothstep(Math.hypot(Math.min(15, Math.abs(x)), d), 23, 27) +
      3.5 * T.MathUtils.smoothstep(d, 28, 68) +
      1.2 * T.MathUtils.smoothstep(d, 68, 72);
    return edge * rise * (1 - T.MathUtils.smoothstep(d, 77, 99));
  }
  root.userData.lawnHeight = lawnHeight;
  function strip(x: number, d: number, width: number, depth: number, lift: number, bend = 0) {
    const g = new T.PlaneGeometry(width, depth, Math.ceil(width), Math.ceil(depth))
      .rotateX(-Math.PI / 2)
      .translate(x, 0, -d);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setZ(i, p.getZ(i) + bend * (p.getX(i) / 47) ** 2);
      p.setY(i, lawnHeight(p.getX(i), -p.getZ(i)) + lift);
    }
    g.computeVertexNormals();
    return g;
  }
  add(strip(0, 57, 96, 84, 0.015), 0x759747, "MusicLawn").material.name = "bfd593";
  const walks = [strip(0, 49, 94, 2.4, 0.075, 10), strip(0, 75, 94, 5, 0.075, 6)];
  for (const x of [-12, 12]) walks.push(strip(x, 49.5, 2.5, 51, 0.075));
  walks.push(strip(0, 47.5, 3.6, 41, 0.09));
  add(mergeGeometries(walks), 0xd7c8ac, "MusicLawnWalks");
  for (let i = 0; i < 8; i++) {
    const h = 4.8 + (i + 1) * 0.15;
    paths.push(new T.BoxGeometry(5, h, 0.5).translate(0, h / 2, -68.25 - i * 0.5));
  }
  paths.push(new T.BoxGeometry(5, 6, 0.6).translate(0, 3, -72.3));
  for (let i = 0; i < 5; i++) {
    const g = new T.RingGeometry(22.6 + i * 0.8, 23.41 + i * 0.8, 56, 1, 0.28, Math.PI - 0.56);
    g.rotateX(-Math.PI / 2).translate(0, 0.71 + i * 0.15, 0);
    paths.push(g);
    const riser = new T.CylinderGeometry(
      22.6 + i * 0.8,
      22.6 + i * 0.8,
      0.71 + i * 0.15,
      56,
      1,
      true,
      Math.PI / 2 + 0.28,
      Math.PI - 0.56,
    );
    paths.push(riser.translate(0, (0.71 + i * 0.15) / 2, 0));
  }
  paths.push(
    new T.CylinderGeometry(
      26.6,
      26.6,
      1.3,
      56,
      1,
      true,
      Math.PI / 2 + 0.28,
      Math.PI - 0.56,
    ).translate(0, 0.65, 0),
  );
  add(mergeGeometries(paths), 0xddd4be, "MusicPaths");
  const piers: T.BufferGeometry[] = [];
  for (let i = 0; i < 40; i++) {
    const a = (i * Math.PI) / 20;
    piers.push(
      new T.CylinderGeometry(0.14, 0.16, 0.65, 8).translate(
        22.7 * Math.cos(a),
        0.36,
        22.7 * Math.sin(a),
      ),
    );
  }
  add(mergeGeometries(piers), 0x62584c, "MusicPiers");
  const lights: T.BufferGeometry[] = [];
  const caps: T.BufferGeometry[] = [];
  // Keep the landward steps and both access paths clear.
  for (let i = 0; i <= 30; i++) {
    const a = (Math.PI * i) / 30;
    const x = 22.5 * Math.cos(a),
      z = 22.5 * Math.sin(a);
    lights.push(new T.CylinderGeometry(0.09, 0.11, 0.44, 8).translate(x, 0.87, z));
    caps.push(new T.CylinderGeometry(0.09, 0.09, 0.08, 8).translate(x, 1.13, z));
  }
  add(mergeGeometries(lights), 0x34383b, "MusicBollards");
  add(mergeGeometries(caps), 0xffebc5, "MusicLampCaps");
  const feet: T.BufferGeometry[] = [];
  const beams: T.BufferGeometry[] = [];
  const panels: T.BufferGeometry[] = [];
  function point(i: number, t: number) {
    const a = (i * Math.PI) / 28;
    return new T.Vector3(
      8 * Math.sqrt(3) * Math.cos(a),
      1 + Math.sin(a) * (10.7 - 4.6 * t * t),
      -8 - 7 * t * Math.sin(a),
    );
  }
  for (let k = 0; k < 3; k++) {
    const angle = (k * 2 * Math.PI) / 3;
    feet.push(
      new T.CylinderGeometry(0.46, 0.68, 0.72, 12)
        .translate(8 * Math.sqrt(3), 1.34, -8)
        .rotateY(angle),
    );
    for (const t of [0, 0.5, 1]) {
      const path = new T.CatmullRomCurve3(Array.from({ length: 29 }, (_, i) => point(i, t)));
      beams.push(new T.TubeGeometry(path, 40, 0.14, 6, false).rotateY(angle));
    }
    for (const i of [0, 25]) {
      for (let j = 1; j < 24; j++) {
        const path = new T.CatmullRomCurve3(
          Array.from({ length: 4 }, (_, n) => point(i + n, j / 24)),
        );
        beams.push(new T.TubeGeometry(path, 3, 0.063, 5, false).rotateY(angle));
      }
    }
    const vertices: number[] = [];
    for (let i = 0; i < 28; i++) {
      vertices.push(...point(i, 0).toArray(), 0, 12.15, 0, ...point(i + 1, 0).toArray());
    }
    const film = new T.BufferGeometry();
    film.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    film.computeVertexNormals();
    panels.push(film.rotateY(angle));
  }
  add(mergeGeometries(feet), 0x873b34, "MusicFeet");
  add(mergeGeometries(beams), 0x973b37, "MusicArches", true);
  add(mergeGeometries(panels), 0xfff9eb, "MusicMembrane", true);
  let loading = false;
  let retryAt = 0;
  let detail: T.Mesh | undefined;
  return (camera: T.Camera, draw: () => void, enabled = true) => {
    const near = enabled && camera.position.distanceTo(root.position) <= 260;
    if (detail) detail.visible = near;
    if (loading || !near || performance.now() < retryAt) return;
    loading = true;
    Promise.all(
      stageModels.map(async (name) => new GLTFLoader().parseAsync(await modelBytes(name), "")),
    )
      .then(([slats, braces]) => {
        const parts = [
          slats.scene.getObjectByName("xa_slats"),
          braces.scene.getObjectByName("xa_crossbars"),
        ].flatMap((mesh) =>
          [0, 1, 2].map((k) => (mesh as T.Mesh).geometry.clone().rotateY((k * 2 * Math.PI) / 3)),
        );
        detail = add(mergeGeometries(parts), 0xae4141, "MusicSlats", true);
        detail.visible = false;
        root.updateMatrixWorld(true);
        draw();
      })
      .catch((error) => {
        console.error(error);
        retryAt = performance.now() + 30000;
        loading = false;
      });
  };
}
