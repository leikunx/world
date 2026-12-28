import * as T from "three";

// Preserve skinning and materials in the cockpit while excluding the torso
// and legs from the near camera. Blender may export each surface separately.
export function cockpitGeometry(mesh: T.SkinnedMesh, fullArm = false) {
  const full = mesh.geometry;
  const index = full.index;
  const joints = full.getAttribute("skinIndex");
  const weights = full.getAttribute("skinWeight");
  const armBones = mesh.skeleton.bones.map(
    ({ name }) => /^(Forearm|Hand)_/.test(name) || (fullArm && name.startsWith("UpperArm_")),
  );
  const forearm = new Uint8Array(joints.count);
  for (let vertex = 0; vertex < joints.count; vertex++) {
    let weight = 0;
    for (let i = 0; i < joints.itemSize; i++) {
      if (armBones[joints.getComponent(vertex, i)]) weight += weights.getComponent(vertex, i);
    }
    forearm[vertex] = Number(weight >= 0.5);
  }
  const ranges = full.groups.length
    ? full.groups
    : [{ start: 0, count: index?.count ?? joints.count, materialIndex: 0 }];
  const arms = new T.BufferGeometry();
  const keep: number[] = [];
  for (const { start, count, materialIndex } of ranges) {
    const offset = keep.length;
    for (let i = start; i < start + count; i += 3) {
      const a = index ? index.getX(i) : i;
      const b = index ? index.getX(i + 1) : i + 1;
      const c = index ? index.getX(i + 2) : i + 2;
      if (forearm[a] && forearm[b] && forearm[c]) keep.push(a, b, c);
    }
    if (keep.length > offset && full.groups.length)
      arms.addGroup(offset, keep.length - offset, materialIndex);
  }
  for (const [name, attribute] of Object.entries(full.attributes))
    arms.setAttribute(name, attribute);
  arms.morphAttributes = full.morphAttributes;
  arms.morphTargetsRelative = full.morphTargetsRelative;
  return arms.setIndex(keep);
}

export function rigMesh(root: T.Group, name: string) {
  const suit = root.getObjectByName(name);
  if (!suit) throw Error("Missing character mesh " + name);
  const skins: {
    mesh: T.SkinnedMesh;
    full: T.BufferGeometry;
    visible: boolean;
    arms?: T.BufferGeometry;
    paddleArms?: T.BufferGeometry;
  }[] = [];
  suit.traverse((mesh) => {
    if (!(mesh instanceof T.SkinnedMesh)) return;
    if (!mesh.geometry.hasAttribute("skinIndex") || !mesh.geometry.hasAttribute("skinWeight"))
      throw Error("Missing skin weights for " + mesh.name);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    skins.push({ mesh, full: mesh.geometry, visible: mesh.visible });
  });
  if (!skins.length) throw Error("Missing skin weights for " + name);

  let cockpit: "arms" | "paddleArms" | undefined;
  function view(seated: boolean, paddling = false) {
    // A SUP grip rises above the shoulder. Include the upper arm so the
    // raised forearm never ends in mid-air during a first-person stroke.
    const next = seated ? (paddling ? "paddleArms" : "arms") : undefined;
    if (next === cockpit) return;
    cockpit = next;
    for (const part of skins) {
      part.mesh.geometry = part.full;
      const geometry = next ? (part[next] ??= cockpitGeometry(part.mesh, paddling)) : part.full;
      part.mesh.visible = part.visible && (!seated || !!geometry.index?.count);
      part.mesh.geometry = geometry;
    }
  }
  function releaseArms() {
    view(false);
    for (const { arms, paddleArms } of skins) {
      arms?.dispose();
      paddleArms?.dispose();
    }
  }
  return { view, releaseArms };
}

export function disposeRig(group: T.Group) {
  const geometries = new Set<T.BufferGeometry>();
  const skeletons = new Set<T.Skeleton>();
  const materials = new Set<T.Material>();
  const instances = new Set<T.InstancedMesh>();
  group.traverse((object) => {
    if (object instanceof T.InstancedMesh) instances.add(object);
    if (object instanceof T.SkinnedMesh) skeletons.add(object.skeleton);
    if (object instanceof T.Mesh || object instanceof T.Line || object instanceof T.Points) {
      geometries.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material])
        materials.add(material);
    }
    // Three shares the geometry of all sprites across the entire renderer.
    if (object instanceof T.Sprite) materials.add(object.material);
  });
  for (const object of instances) object.dispose();
  for (const geometry of geometries) geometry.dispose();
  for (const skeleton of skeletons) skeleton.dispose();
  const textures = new Set<T.Texture>();
  for (const material of materials) {
    for (const property of Object.values(material)) {
      if (property instanceof T.Texture) textures.add(property);
    }
    material.dispose();
  }
  for (const texture of textures) {
    texture.dispose();
    const image = texture.source.data;
    if (typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap) image.close();
  }
}
