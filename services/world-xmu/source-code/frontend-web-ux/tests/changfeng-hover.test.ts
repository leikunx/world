import { expect, test } from "bun:test";
import { AnimationMixer, Bone, SkinnedMesh, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

test("Changfeng's hovering legs hang together with staggered, separated boots", async () => {
  const source = await Bun.file(
    new URL("../public/assets/changfeng.glb", import.meta.url),
  ).arrayBuffer();
  const { scene, animations } = await new GLTFLoader().parseAsync(source, "");
  const hover = animations.find((clip) => clip.name === "Hover");
  if (!hover) throw new Error("Missing Hover animation");

  const joint = (name: string) => {
    const object = scene.getObjectByName(name);
    if (!(object instanceof Bone)) throw new Error(`Missing bone ${name}`);
    return object;
  };
  const hips = [joint("Thigh_L"), joint("Thigh_R")];
  const ankles = [joint("Boot_L"), joint("Boot_R")];
  const boots: [Array<[SkinnedMesh, number]>, Array<[SkinnedMesh, number]>] = [[], []];
  scene.traverse((mesh) => {
    if (!(mesh instanceof SkinnedMesh)) return;
    const indices = mesh.geometry.getAttribute("skinIndex");
    for (let i = 0; i < indices.count; i++) {
      const bone = mesh.skeleton.bones[indices.getX(i)];
      if (bone === ankles[0]) boots[0].push([mesh, i]);
      if (bone === ankles[1]) boots[1].push([mesh, i]);
    }
  });
  expect(boots.every((vertices) => vertices.length > 0)).toBe(true);

  const mixer = new AnimationMixer(scene);
  mixer.clipAction(hover).play();
  const left = new Vector3(),
    right = new Vector3(),
    point = new Vector3();
  // Sample between baked frames too. Measurements are in world metres.
  for (let step = 0; step < 60; step++) {
    mixer.setTime((hover.duration * step) / 60);
    scene.updateMatrixWorld(true);
    ankles[0]!.getWorldPosition(left);
    ankles[1]!.getWorldPosition(right);
    const stance = left.x - right.x;
    const stagger = Math.abs(left.z - right.z);
    expect(stance).toBeGreaterThan(0.2);
    expect(stance).toBeLessThan(0.3);
    expect(stagger).toBeGreaterThan(0.065);
    expect(stagger).toBeLessThan(0.15);
    expect(Math.abs(left.y - right.y)).toBeLessThan(0.04);
    expect(hips[0]!.getWorldPosition(point).y - left.y).toBeGreaterThan(0.79);
    expect(hips[1]!.getWorldPosition(point).y - right.y).toBeGreaterThan(0.79);

    let innerLeft = Infinity;
    let innerRight = -Infinity;
    for (const [mesh, index] of boots[0]) {
      innerLeft = Math.min(innerLeft, mesh.localToWorld(mesh.getVertexPosition(index, point)).x);
    }
    for (const [mesh, index] of boots[1]) {
      innerRight = Math.max(innerRight, mesh.localToWorld(mesh.getVertexPosition(index, point)).x);
    }
    expect(innerLeft - innerRight).toBeGreaterThan(0.03);
  }
});
