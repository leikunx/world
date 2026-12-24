import { dewangSquare } from "./dewang-square";
import { buildBanks, bridgeModel, crossings } from "./waterways";
import { hillPaths } from "./hill";
import { southAxis } from "./south-axis";
import * as T from "three";
import { TessellateModifier } from "three/addons/modifiers/TessellateModifier.js";
import { elevation } from "./elevation";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { collegeRoads, streets, vergeHeight } from "./streets";
export { collegeRoads };
// Project each estimated doorway axis onto its adjoining road centreline.
const approaches = [
  { x: -67, z: 147, angle: 0, width: 32, path: 0, segment: 3 },
  { x: -262.51, z: 231.67, angle: 0.43, width: 12, path: 0, segment: 0 },
  { x: -174.69, z: 181.58, angle: 0.36, width: 12, path: 0, segment: 1, steps: true },
  { x: 27.23, z: 77.6, angle: -Math.PI / 2 - 0.105, width: 10, path: 1, segment: 0 },
  { x: 132.25, z: 86.28, angle: -Math.PI / 2 - 0.105, width: 9, path: 2, segment: 0 },
  { x: 62.29, z: 145.65, angle: -0.105, width: 11, path: 0, segment: 4 },
  { x: 170.29, z: 154.65, angle: -0.105, width: 11, path: 0, segment: 5 },
].map((a) => {
  const [p, q] = collegeRoads[a.path].slice(a.segment, a.segment + 2);
  const yaw = Math.atan2(q[0] - p[0], q[1] - p[1]);
  const road =
    ((p[0] - a.x) * Math.cos(yaw) - (p[1] - a.z) * Math.sin(yaw)) / Math.sin(a.angle - yaw);
  return { ...a, yaw, road };
});

export function nearCollegeRoad(x: number, z: number) {
  if (x < -407 || x > 272 || z < -21 || z > 295) return false;
  // The relocated western classrooms occupy part of the old plaza grove.
  const westX = x + 294,
    westZ = z - 163;
  if (
    Math.abs(westX * Math.cos(0.43) - westZ * Math.sin(0.43)) < 47 &&
    Math.abs(westX * Math.sin(0.43) + westZ * Math.cos(0.43)) < 79
  )
    return true;
  for (const a of approaches) {
    const dx = x - a.x,
      dz = z - a.z;
    const along = dx * Math.sin(a.angle) + dz * Math.cos(a.angle);
    if (
      along >= -3 &&
      along <= a.road &&
      Math.abs(dx * Math.cos(a.angle) - dz * Math.sin(a.angle)) < a.width / 2 + 2
    )
      return true;
  }
  return collegeRoads.some((path) =>
    path.slice(1).some(([u, v], i) => {
      const [a, b] = path[i],
        dx = u - a,
        dz = v - b;
      const t = Math.min(1, Math.max(0, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - a - t * dx, z - b - t * dz) < 11;
    }),
  );
}

function collegePaving(model: T.Group) {
  const stone: T.BufferGeometry[] = [];
  const paint: T.BufferGeometry[] = [];
  for (const a of approaches) {
    const { yaw } = a;
    const dx = Math.sin(a.angle),
      dz = Math.cos(a.angle);
    const length = a.road - 5.1;
    const slab = new T.BoxGeometry(a.width, 0.48, length, 8, 1, Math.ceil(length))
      .rotateY(a.angle)
      .translate(a.x + (dx * length) / 2, 0.14, a.z + (dz * length) / 2);
    stone.push(drape(slab));
    // The Wenxuan foundation sits about a metre above the sloping verge.
    if (a.steps) {
      const top = elevation(-199, 117);
      for (let i = 0; i < 5; i++) {
        const t = 0.3 + 0.6 * i;
        stone.push(
          new T.BoxGeometry(9, 1.5, 0.6)
            .rotateY(a.angle)
            .translate(a.x + dx * t, top - 0.75 - i * 0.14, a.z + dz * t),
        );
      }
    }
    const x = a.x + dx * a.road,
      z = a.z + dz * a.road;
    for (let i = -5; i <= 5; i++) {
      const t = i * 0.84;
      paint.push(
        drape(
          new T.BoxGeometry(0.43, 0.025, 4, 1, 1, 4)
            .rotateY(yaw)
            .translate(x + t * Math.cos(yaw), 0.57, z - t * Math.sin(yaw)),
        ),
      );
    }
  }
  for (const [name, parts, color] of [
    ["CollegeFootways", stone, 0xd4cfbf],
    ["CollegeCrossings", paint, 0xf7f4e7],
  ] as const) {
    const mesh = new T.Mesh(mergeGeometries(parts), new T.MeshStandardMaterial({ color }));
    mesh.name = name;
    mesh.userData.visualProxy = name === "CollegeCrossings";
    mesh.receiveShadow = true;
    model.add(mesh);
  }
}
function routeCollegeRoads(mesh: T.Mesh) {
  if (
    /^Roads/.test(mesh.name) &&
    !Array.isArray(mesh.material) &&
    ["73583e", "679751", "407b63", "91b55b", "347361"].includes(mesh.material.name)
  ) {
    const g = mesh.geometry,
      p = g.attributes.position;
    const keep: number[] = [];
    for (let i = 0; i < g.index!.count; i += 3) {
      const face = [0, 1, 2].map((j) => g.index!.getX(i + j));
      if (face.some((j) => nearCollegeRoad(p.getX(j), p.getZ(j)))) continue;
      keep.push(...face);
    }
    g.setIndex(keep);
  }
}

export function drape(g: T.BufferGeometry) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + elevation(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}
export function gradeCampus(model: T.Group) {
  model.userData.elevation = elevation;
  const plaza = new TessellateModifier(2, 16);
  const subdivide = new TessellateModifier(9, 13);
  for (const mesh of [...model.children] as T.Mesh[]) {
    if (!mesh.isMesh) continue;
    if (mesh.name.startsWith("BridgeRail")) {
      model.remove(mesh);
      continue;
    }
    if (/^(Roads|XA05_East_roads|XA15_South_One)(001|002)?$/.test(mesh.name)) {
      model.remove(mesh);
      continue;
    }
    if (mesh.name === "XA15_South_One004") mesh.userData.visualProxy = true;
    routeCollegeRoads(mesh);
    if (mesh.name.startsWith("XA06_Lin_Jican_")) {
      mesh.position.y += elevation(358, -311);
      continue;
    }
    if (mesh.name.startsWith("Terrain")) {
      model.remove(mesh);
      continue;
    }
    if (mesh.name.startsWith("XA03") || mesh.name.startsWith("BridgeRail")) {
      mesh.position.y += elevation(-100, -95);
      continue;
    }
    const g = mesh.geometry;
    g.computeBoundingBox();
    const bounds = g.boundingBox!,
      c = bounds.getCenter(new T.Vector3());
    if (
      bounds.max.y < 2 &&
      Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z) > 32
    ) {
      mesh.geometry = drape(
        (["Roads003", "Roads005"].includes(mesh.name) ? plaza : subdivide).modify(g),
      );
      g.dispose();
    } else if (/^(Roads|XA05|XA16)/.test(mesh.name) && bounds.max.x - bounds.min.x > 200) {
      drape(g);
    } else {
      mesh.position.y += elevation(c.x, c.z);
    }
  }
  const square = model.getObjectByName("Roads005") as T.Mesh;
  if (square) {
    const p = square.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const weight = T.MathUtils.clamp((Math.abs(p.getZ(i) + 198.5) - 7) / 3, 0, 1);
      p.setY(i, p.getY(i) - 0.55 * (1 - weight));
    }
    square.geometry.computeVertexNormals();
  }
  southAxis(model);
  streets(
    model,
    false,
    approaches.map((a) => [a.x + a.road * Math.sin(a.angle), a.z + a.road * Math.cos(a.angle)]),
  );
  collegePaving(model);
  hillPaths(model);
  const geometry = new T.PlaneGeometry(2070, 1820, 414, 364)
    .rotateX(-Math.PI / 2)
    .translate(-210, -0.08, -385);
  drape(geometry);
  const land = geometry.attributes.position;
  for (let i = 0; i < land.count; i++)
    land.setY(i, vergeHeight(land.getX(i), land.getZ(i), land.getY(i)));
  geometry.computeVertexNormals();
  buildBanks(model, geometry);
  dewangSquare(model);
  for (const b of crossings.slice(0, 2)) bridgeModel(model, b);
  const terrain = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({ color: 0xbfd593, roughness: 1 }),
  );
  terrain.name = "CampusTerrain";
  terrain.receiveShadow = true;
  model.add(terrain);
  const contourMaterial = new T.ShaderMaterial({
    vertexShader: `
      varying float height;
      void main(){
        height=position.y+0.08;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader: `
      varying float height;
      void main(){
        float band=height/5.0;
        float width=fwidth(band);
        float delta=abs(fract(band+0.5)-0.5);
        float line=width<0.0001?0.0:1.0-smoothstep(0.0,width*1.2,delta);
        vec3 meadow=mix(vec3(.14,.42,.31),vec3(.74,.72,.28),smoothstep(5.,32.,height));
        vec3 tint=mix(meadow,vec3(.56,.20,.08),smoothstep(32.,70.,height));
        gl_FragColor=vec4(mix(tint,vec3(.04,.095,.05),line*.78),1.);
        #include <colorspace_fragment>
      }`,
  });
  const natural = terrain.material;
  return (enabled: boolean) => {
    (terrain as T.Mesh).material = enabled ? contourMaterial : natural;
  };
}
