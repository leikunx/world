import * as T from "three";
import { Mesh, Object3D, InstancedMesh, Color } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Piece } from "./workshop";
import { fixtureDresser } from "@libraries/city-runtime/fixtures";
import { tea, transform } from "./geography";

const loader = new GLTFLoader();
const decode = async (bytes: ArrayBuffer) => (await loader.parseAsync(bytes, "")).scene;
const material = new T.MeshLambertMaterial();
const lamp = new T.MeshLambertMaterial({ emissive: 0xb5290e, emissiveIntensity: 0.58 });
// Narrow silk ribs and a warm centre are tied to the Sculta profile.
lamp.onBeforeCompile = (shader) => {
  shader.vertexShader =
    "varying vec3 localSilk;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n localSilk=position;",
    );
  shader.fragmentShader =
    "varying vec3 localSilk;\n" +
    shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `
   float rib=cos(atan(localSilk.z,localSilk.x)*24.);
   float band=cos(localSilk.y*294.);
   float f=1.-smoothstep(.1,.316,abs(localSilk.y-.3));
   diffuseColor.rgb*=.974+.064*rib+.053*band;
   totalEmissiveRadiance=mix(vec3(.112,.004,.003),vec3(.67,.088,.014),f)*(.945+.063*band+.037*rib);
 `,
    );
};
export async function carver(bytes: ArrayBuffer) {
  const kit = await decode(bytes);
  return fixtureDresser<Piece>({ Mesh, Object3D, InstancedMesh, Color }, kit, (part) =>
    part === "silk" ? lamp : material,
  );
}

export async function furnish(buffers: ArrayBuffer[]) {
  const objects = await Promise.all(buffers.map(decode));
  const group = new T.Group();
  group.name = "琴茶馆 · 茶席";
  function add(i: number, u: number, v: number, angle: number, scale = 1) {
    const obj = objects[i]!.clone();
    const [x, z] = transform(tea.x, tea.z, tea.angle, u, v);
    obj.position.set(x, 0.139, z);
    obj.rotation.y = -tea.angle + angle;
    obj.scale.setScalar(scale);
    obj.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    group.add(obj);
  }
  const ware = objects[3]!;
  const glaze = new T.MeshStandardMaterial({ color: 0xcbd3ba, roughness: 0.27 });
  const clay = new T.MeshStandardMaterial({ color: 0xa1472a, roughness: 0.61 });
  const teaColor = new T.MeshStandardMaterial({ color: 0x916e22, roughness: 0.18 });
  const teaSurface = new T.CylinderGeometry(0.043, 0.043, 0.003, 22);
  function set(name: string, u: number, v: number, dy = 0) {
    const part =
      name === "brew" ? new T.Mesh(teaSurface, teaColor) : ware.getObjectByName(name)?.clone();
    if (!(part instanceof T.Mesh)) throw Error("Tea service part missing " + name);
    const [x, z] = transform(tea.x, tea.z, tea.angle, u, v);
    part.position.set(x, 0.139 + 0.49864104 * 1.18 + dy, z);
    if (name !== "brew") part.material = name === "cup" || name === "saucer" ? glaze : clay;
    part.rotation.y = -tea.angle;
    part.castShadow = true;
    part.receiveShadow = true;
    group.add(part);
  }
  for (const u of [-3.13, 0, 3.13]) {
    for (const v of [-0.084, 0.444]) {
      set("saucer", u, v);
      set("cup", u, v, 0.006);
      set("brew", u, v, 0.041);
    }
    set("pot", u - 0.059, 0.18);
    set("lid", u - 0.059, 0.18, 0.113);
    set("ear", u - 0.151, 0.18, 0.067);
    set("spout", u + 0.007, 0.18, 0.044);
    add(1, u, 0.18, 0, 1.18);
    add(2, u, -0.64, Math.PI, 0.76);
    add(2, u, 1, 0, 0.76);
  }
  for (const u of [-3.8, -2.54, -1.27, 0, 1.27, 2.54, 3.8]) add(0, u, -1.65, 0);
  return group;
}
