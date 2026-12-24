import { Finish as F, Pieces, type Kit } from "./kit";
import * as T from "three";
import shape from "../../../data/survey/tunnel.json";
import type { Light } from "./daylight";
import {
  portalLights,
  localToBore,
  acrossCap,
  alongCap,
  bore,
  capVertex,
  capLevel,
  ceiling,
  length,
  clear,
  base,
} from "./tunnel";

// The GLB is the authoring record. Batch its solid transforms into one buffer.
// A single material interpolates reflected daylight from both portals. The
// illuminated rail is an area strip, not a chain of expensive point lights.
export function passages(uniforms: Light, kit: Kit, material: T.Material) {
  if (shape.length !== length || shape.clear !== clear || shape.base !== base)
    throw Error("Tunnel section changed, rebuild the Blender model and collision together");
  const site = new T.Group();
  site.name = "088 校区隧道";
  site.position.set(bore.x, 0, bore.z);
  site.rotation.y = bore.yaw;
  const colors: Record<string, [number, number]> = {
    vault0: [0x625d54, 1],
    tiles0: [0xdde2df, 2],
    deck0: [0x51545b, 3],
    stone0: [0xa39f9c, 4],
    edge0: [0xc2bfba, 4],
    stripe0: [0xf1edda, 5],
    frame0: [0x323531, 6],
    lamp0: [0xfff4cc, 7],
    stucco0: [0xf1eee3, 8],
    ashlar0: [0x80786b, 9],
    trim0: [0xd1cfc8, 8],
    capping0: [0xc6bfb3, 8],
  };
  const box = new T.BoxGeometry();
  const positions: number[] = [],
    tints: number[] = [],
    ids: number[] = [],
    index: number[] = [];
  const p = new T.Vector3(),
    mat = new T.Matrix4(),
    q = new T.Quaternion(),
    e = new T.Euler();
  const vertex = (x: number, y: number, z: number, color: T.Color, id: number) => {
    positions.push(x, y, z);
    tints.push(color.r, color.g, color.b);
    ids.push(id);
  };
  for (const [name, parts] of Object.entries(shape.parts)) {
    const [color, code] = colors[name]!;
    const tint = new T.Color(color);
    for (const a of parts) {
      mat.compose(
        new T.Vector3(a[0]!, a[1]!, a[2]!),
        q.setFromEuler(e.set(0, a[6]!, a[7]!, "YXZ")),
        new T.Vector3(a[3]!, a[4]!, a[5]!),
      );
      const start = positions.length / 3;
      const pos = box.getAttribute("position");
      for (let j = 0; j < pos.count; j++) {
        p.fromBufferAttribute(pos, j).applyMatrix4(mat);
        vertex(p.x, p.y, p.z, tint, code);
      }
      for (const n of box.index!.array) index.push(n + start);
    }
  }
  box.dispose();
  // Fill the spandrels down to the back of the voussoirs. The tunnel
  // opening stays empty. Both abutments run into the natural slope.
  const wall = new T.Color(0x928776);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 192; i++) {
      const start = positions.length / 3;
      for (const n of [i, i + 1]) {
        const r = -24 + n * 0.25;
        const low = Math.abs(r) < 4.65 ? ceiling(r) + 0.14 : Math.abs(r) < 5.7 ? 2.27 : 0;
        vertex(r, low, side * 74.95, wall, 9);
        vertex(r, capLevel(75 * side, r), side * 74.95, wall, 9);
      }
      const k = start;
      if (side > 0) index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      else index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
  geometry.setAttribute("partId", new T.Float32BufferAttribute(ids, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const finish = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 });
  finish.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      dusk: uniforms.dusk,
      asphalt: uniforms.asphalt,
      slate: uniforms.slate,
    });
    const vary = "varying vec3 inBore; varying float kind;\n";
    shader.vertexShader =
      vary +
      "attribute float partId;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      inBore=position;kind=partId;
    `,
      );
    shader.fragmentShader =
      vary +
      `uniform sampler2D asphalt;
      uniform sampler2D slate;uniform float dusk;
      float grout(vec2 cell){
        vec2 dx=max(fwidth(cell),vec2(.001));
        vec2 h=abs(fract(cell+.5)-.5);
        vec2 keep=smoothstep(vec2(.014)-dx*.45,vec2(.019)+dx*.45,h);
        return mix(.66,1.,mix(keep.x*keep.y,1.,smoothstep(.12,.61,max(dx.x,dx.y))));
      }
    ` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      vec3 at=inBore;
      vec2 tile=vec2(at.z,at.y);
      if(kind>8.5) {
        tile=at.xy*vec2(1.37,3.38);
        tile.x+=.5*mod(floor(tile.y),2.);
        diffuseColor.rgb*=grout(tile)*(.63+.7*texture2D(slate,at.xy*.39).r);
      }else if(kind<1.5){
        diffuseColor.rgb*=.67+.49*texture2D(slate,vec2(at.z,at.x+at.y)*.25).r;
        diffuseColor.rgb*=.92+.08*smoothstep(.0,.06,abs(fract(at.z/4.5)-.5));
      }else if(kind<2.5) diffuseColor.rgb*=grout(tile/.196);
      else if(kind<3.5){
        diffuseColor.rgb*=.36+1.31*texture2D(asphalt,at.xz*.227).r;
        diffuseColor.rgb*=1.-.29*smoothstep(2.61,3.27,abs(at.x));
      }else if(kind<4.5) diffuseColor.rgb*=grout(at.xz/vec2(.65,.93));
    `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
      if(kind<7.5){
        float distanceIn=max(0.,75.-abs(inBore.z));
        float border=exp(-.174*distanceIn);
        float sill=abs(inBore.x);
        float y=inBore.y;
        vec3 inside=mix(vec3(.11,.126,.139),vec3(.249,.104,.055),dusk);
        float lampRange=length(vec2(sill-4.19,y-4.11));
        float bounce=.28/(.24+lampRange*lampRange);
        inside+=mix(vec3(.95,1.,.89),vec3(1.,.51,.24),dusk)*bounce;
        inside*=.77+.23*smoothstep(0.,.37,y+max(0.,4.38-sill));
        vec3 warm=mix(vec3(1.32,1.47,1.32),vec3(2.,.79,.36),dusk);
        outgoingLight=kind>6.5?warm:mix(inside*diffuseColor.rgb,outgoingLight,border*.83);
      }
      #include <opaque_fragment>
    `,
        );
  };
  const body = new T.Mesh(geometry, finish);
  body.castShadow = body.receiveShadow = true;
  site.add(body);

  const surface = new T.BufferGeometry(),
    top: number[] = [],
    soil: number[] = [],
    tri: number[] = [];
  for (let j = 0; j <= alongCap; j++)
    for (let i = 0; i <= acrossCap; i++) {
      const r = (i * 48) / acrossCap - 24,
        t = (j * length) / alongCap - 75;
      top.push(r, capVertex(i, j), -t);
      const h = 0.95 + 0.08 * Math.cos(i * 0.57 + j * 0.3) + 0.12 * Math.sin(0.13 * j - 0.62 * i);
      soil.push(0.093 * h, 0.185 * h, 0.041 * h);
      if (i < acrossCap && j < alongCap) {
        const k = j * (acrossCap + 1) + i,
          n = k + acrossCap + 1;
        tri.push(k, k + 1, n, n, k + 1, n + 1);
      }
    }
  surface.setAttribute("position", new T.Float32BufferAttribute(top, 3));
  surface.setAttribute("color", new T.Float32BufferAttribute(soil, 3));
  surface.setIndex(tri);
  surface.computeVertexNormals();
  const sod = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 });
  sod.onBeforeCompile = (shader) => {
    shader.uniforms.slate = uniforms.slate;
    shader.vertexShader =
      "varying vec3 hillside;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nhillside=position;",
      );
    shader.fragmentShader =
      "varying vec3 hillside;uniform sampler2D slate;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb*=.61+.68*texture2D(slate,hillside.xz*.14).r;",
      );
  };
  const earth = new T.Mesh(surface, sod);
  earth.receiveShadow = earth.castShadow = true;
  site.add(earth);
  const lamps = new Pieces();
  for (const pole of portalLights) {
    const { r, t } = localToBore(pole.x, pole.z);
    lamps.frame({ x: r, z: -t, yaw: 0 });
    lamps.post(0, 0.29, 0, 0.336, 0.58, 0xc7c6bc);
    lamps.post(0, 3.84, 0, 0.125, 7.1, 0xe4e1d2);
    for (const sign of [-1, 1]) {
      for (const y of [2.31, 4.71])
        lamps.box(0.398 * sign, y, 0, 0.797, 0.048, 0.047, 0xdedac5, F.Steel);
      lamps.box(
        0.409 * sign,
        3.505,
        0,
        0.645,
        2.34,
        0.031,
        sign === 1 ? 0x255392 : 0x2c6eac,
        F.Paint,
      );
      lamps.box(0.409 * sign, 2.457, 0, 0.648, 0.25, 0.035, 0xddddc9, F.Paint);
    }
    const side = -pole.sign;
    lamps.box(0.753 * side, 7.41, 0, 1.61, 0.094, 0.093, 0xdddada, F.Steel, 0, 0, side * 0.18);
    lamps.box(1.62 * side, 7.546, 0, 0.96, 0.133, 0.426, 0xa09e98, F.Steel);
    lamps.box(1.62 * side, 7.462, 0, 0.88, 0.055, 0.366, 0xfff8d8, F.Lamp);
  }
  site.add(lamps.build(kit, material).root);
  return site;
}
