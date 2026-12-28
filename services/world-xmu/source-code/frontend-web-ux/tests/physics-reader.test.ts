import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { physicsReader, type PhysicsReaderAnchor } from "../src/pages/home/physics-reader";
import { physicsSeat } from "../src/pages/home/physics-seat-plan";
import { seatedEye } from "../src/pages/home/qinye-camera";

const { pupil, floorY, player } = physicsSeat;
const anchor: PhysicsReaderAnchor = {
  x: pupil.seat.x,
  y: floorY,
  z: pupil.seat.z,
  seatY: pupil.seat.y,
  yaw: Math.PI - pupil.seat.yaw,
  book: { ...pupil.book, width: 0.27, depth: 0.205 },
};

async function readerFixture() {
  const file = Bun.file(new URL("../public/assets/lanyu.glb", import.meta.url));
  const { scene: model } = await new GLTFLoader()
    .register(() => ({ name: "unused-image", loadTexture: async () => new T.Texture() }))
    .parseAsync(await file.arrayBuffer(), "");
  const scene = new T.Scene();
  const reader = physicsReader(scene, anchor, model);
  const group = scene.getObjectByName("physics-reader")!;
  const page = scene.getObjectByName("physics-reader-page") as T.Mesh<
    T.PlaneGeometry,
    T.MeshLambertMaterial
  >;
  const vertices = page.geometry.getAttribute("position");
  const rightHand = model.getObjectByName("Hand_R")!;
  const leftHand = model.getObjectByName("Hand_L")!;
  const hips = model.getObjectByName("Pelvis")!;
  const head = model.getObjectByName("Head")!;
  function palm(hand: T.Object3D) {
    return hand.localToWorld(new T.Vector3(0, 0.057, 0));
  }
  function advance(seconds: number, active = true) {
    const steps = Math.max(1, Math.ceil(seconds * 60));
    for (let i = 0; i < steps; i++) reader.update(seconds / steps, active);
  }
  return {
    scene,
    model,
    reader,
    group,
    page,
    vertices,
    rightHand,
    leftHand,
    hips,
    head,
    palm,
    advance,
  };
}

test("the seated reader grips the page through lift, turn, landing and release", async () => {
  const { model, reader, group, page, vertices, rightHand, leftHand, hips, head, palm, advance } =
    await readerFixture();
  try {
    expect(group.visible).toBe(false);
    advance(0);
    expect(group.visible).toBe(true);
    expect(page.visible).toBe(false);
    expect(hips.getWorldPosition(new T.Vector3()).y).toBeCloseTo(anchor.seatY + 0.1, 4);
    const initialHead = head.quaternion.clone();
    const steady = palm(leftHand);
    advance(2.84);
    expect(page.visible).toBe(true);
    let grip = page.worldToLocal(palm(rightHand));
    expect(grip.x).toBeLessThan(-0.1);
    expect(grip.y).toBeGreaterThan(0);
    const startX = grip.x;
    advance(0.49);
    grip = page.worldToLocal(palm(rightHand));
    expect(grip.y).toBeGreaterThan(0.11);
    let height = 0;
    let closest = Infinity;
    for (let i = 0; i < vertices.count; i++) {
      const p = new T.Vector3().fromBufferAttribute(vertices, i);
      expect(p.y).toBeGreaterThanOrEqual(0);
      height = Math.max(height, p.y);
      closest = Math.min(closest, grip.distanceTo(p));
    }
    expect(height).toBeGreaterThan(0.11);
    expect(closest).toBeLessThan(0.03);
    const eye = new T.Vector3(player.seat.x, floorY + seatedEye, player.seat.z);
    const paper = page.localToWorld(new T.Vector3().fromBufferAttribute(vertices, 21));
    const sight = paper.sub(eye);
    group.updateWorldMatrix(true, true);
    const ray = new T.Raycaster(eye, sight.clone().normalize(), 0.01, sight.length() + 0.01);
    expect(ray.intersectObject(group, true)[0]?.object).toBe(page);
    expect(palm(leftHand).distanceTo(steady)).toBeLessThan(0.003);
    advance(0.51);
    grip = page.worldToLocal(palm(rightHand));
    expect(grip.x).toBeGreaterThan(0.1);
    expect(grip.x - startX).toBeGreaterThan(0.22);
    expect(grip.y).toBeLessThan(0.025);
    expect(palm(leftHand).distanceTo(palm(rightHand))).toBeGreaterThan(0.07);
    advance(0.49);
    expect(page.visible).toBe(false);
    expect(page.worldToLocal(palm(rightHand)).x).toBeLessThan(-0.15);
    advance(1.88);
    expect(head.quaternion.angleTo(initialHead)).toBeGreaterThan(0.2);
    expect(model.position.toArray()).toEqual([anchor.x, anchor.y, anchor.z]);
    expect(hips.getWorldPosition(new T.Vector3()).y).toBeCloseTo(anchor.seatY + 0.1, 4);
  } finally {
    reader.dispose();
  }
});

test("the reader looks down at the book and rests both palms against the paper", async () => {
  const { scene, model, reader, page, leftHand, rightHand, head, advance } = await readerFixture();
  const basis = model.getWorldQuaternion(new T.Quaternion());
  const rotation = new T.Quaternion();
  const faceForward = new T.Vector3(0, 0, 1)
    .applyQuaternion(basis)
    .applyQuaternion(head.getWorldQuaternion(rotation).invert());
  const palms = [
    { hand: leftHand, normal: new T.Vector3(-0.98, 0, 0.15) },
    { hand: rightHand, normal: new T.Vector3(0.98, 0, 0.2) },
  ];
  for (const { hand, normal } of palms)
    normal
      .normalize()
      .applyQuaternion(basis)
      .applyQuaternion(hand.getWorldQuaternion(rotation).invert());
  const bookPlane = new T.Plane(new T.Vector3(0, 1, 0), -anchor.book.y);
  const vertex = new T.Vector3();
  const meshes: T.SkinnedMesh[] = [];
  model.traverse((child) => {
    if (child instanceof T.SkinnedMesh) meshes.push(child);
  });

  function expectReadingPose(resting: boolean) {
    scene.updateMatrixWorld(true);
    const eye = new T.Vector3();
    let count = 0;
    for (const mesh of meshes) {
      if (Array.isArray(mesh.material) || mesh.material.name !== "Iris") continue;
      const positions = mesh.geometry.getAttribute("position");
      for (let i = 0; i < positions.count; i++)
        eye.add(mesh.localToWorld(mesh.getVertexPosition(i, vertex)));
      count += positions.count;
    }
    expect(count).toBeGreaterThan(0);
    eye.divideScalar(count);
    const forward = faceForward.clone().applyQuaternion(head.getWorldQuaternion(rotation));
    const hit = new T.Ray(eye, forward).intersectPlane(bookPlane, vertex);
    expect(hit).not.toBeNull();
    const { x, z } = page.worldToLocal(hit!);
    expect(Math.abs(x)).toBeLessThan(anchor.book.width / 2);
    expect(Math.abs(z)).toBeLessThan(anchor.book.depth / 2);

    for (const { hand, normal } of palms) {
      expect(normal.clone().applyQuaternion(hand.getWorldQuaternion(rotation)).y).toBeLessThan(
        -0.85,
      );
      if (!resting) continue;
      let lowest = Infinity;
      for (const mesh of meshes) {
        const joint = mesh.skeleton.bones.findIndex((bone) => bone === hand);
        if (joint < 0) continue;
        const joints = mesh.geometry.getAttribute("skinIndex");
        const weights = mesh.geometry.getAttribute("skinWeight");
        for (let i = 0; i < joints.count; i++) {
          let weight = 0;
          for (let influence = 0; influence < 4; influence++)
            if (joints.getComponent(i, influence) === joint)
              weight += weights.getComponent(i, influence);
          if (weight < 0.95) continue;
          mesh.localToWorld(mesh.getVertexPosition(i, vertex));
          const height = vertex.y - anchor.book.y;
          page.worldToLocal(vertex);
          if (
            Math.abs(vertex.x) < anchor.book.width / 2 &&
            Math.abs(vertex.z) < anchor.book.depth / 2
          )
            lowest = Math.min(lowest, height);
        }
      }
      expect(lowest).toBeGreaterThanOrEqual(-0.002);
      expect(lowest).toBeLessThan(0.006);
    }
  }

  try {
    advance(0);
    expectReadingPose(true);
    advance(3.33);
    expectReadingPose(false);
    advance(1.12);
    expectReadingPose(true);
  } finally {
    reader.dispose();
  }
});

test("far frames hide and pause the reader, and disposing releases its own page", async () => {
  const { scene, reader, group, page, vertices, rightHand, palm, advance } = await readerFixture();
  advance(3.22);
  const pressed = palm(rightHand);
  const raised = vertices.array.slice();
  advance(25, false);
  expect(group.visible).toBe(false);
  expect(vertices.array).toEqual(raised);
  expect(palm(rightHand).distanceTo(pressed)).toBeLessThan(0.00001);
  advance(0);
  expect(group.visible).toBe(true);
  expect(page.visible).toBe(true);
  expect(vertices.array).toEqual(raised);
  advance(0.4);
  expect(palm(rightHand).distanceTo(pressed)).toBeGreaterThan(0.04);
  let released = 0;
  page.geometry.addEventListener("dispose", () => released++);
  page.material.map!.addEventListener("dispose", () => released++);
  reader.dispose();
  reader.dispose();
  reader.update(0.1, true);
  expect(released).toBe(2);
  expect(scene.children).toHaveLength(0);
});
