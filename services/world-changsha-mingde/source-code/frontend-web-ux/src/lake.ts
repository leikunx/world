import { bank } from "./bank";
import { lakeGarden, lakeTrees } from "./lake-willows";
import { crossing } from "./lake-bridge";
import { pavilion } from "./lake-pavilion";
import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { edition } from "./edition";
import { Builder, pi } from "./kit";
import { pond, inside } from "./site";

export const waterLevel = 0.052;

// The bridge photo shows an olive-green body beneath distinct reflections.
// Keep the original palette for the comparison editions. Values are linear RGB.
const waterAppearance = edition
  ? {
      absorption: ".92,.48,.68",
      dayBed: ".115,.35,.194",
      duskBed: ".038,.098,.071",
      body: ".022,.129,.101",
      reflectance: ".12+.73*fresnel",
    }
  : {
      absorption: ".92,.48,1.16",
      dayBed: ".076,.114,.028",
      duskBed: ".024,.043,.012",
      body: ".033,.068,.014",
      reflectance: ".025+.83*fresnel",
    };

// The mirror uses linear output, so the programs compiled for the screen
// cannot render it. Bind the real target only while submitting work. During
// the wait the same materials are drawn to the screen and their current
// program changes, so track the submitted programs, not the materials.
function prepareMirror(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  view: T.Camera,
  pool: Reflector,
  ready: () => void,
) {
  const gl = renderer.getContext();
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const target = renderer.getRenderTarget();
  const existing = new Set(renderer.info.programs);
  const surfaces = new T.Group();
  const materials = new Set<T.Material>();
  scene.traverseVisible((mesh) => {
    if (!(mesh instanceof T.Mesh) || mesh === pool || materials.has(mesh.material)) return;
    materials.add(mesh.material);
    // Only borrow a reference for compile(). add() would reparent the mesh.
    surfaces.children.push(mesh);
  });
  try {
    renderer.setRenderTarget(pool.getRenderTarget());
    renderer.compile(surfaces, view, scene);
  } finally {
    renderer.setRenderTarget(target);
  }
  const jobs = new Set(renderer.info.programs?.filter((program) => !existing.has(program)));
  function check() {
    if (gl.isContextLost()) return;
    // Prepare linked uniform tables within a small frame budget while
    // unfinished links continue in parallel.
    const deadline = performance.now() + 2;
    for (const job of jobs) {
      if (
        job.program &&
        parallel &&
        !gl.getProgramParameter(job.program as WebGLProgram, parallel.COMPLETION_STATUS_KHR)
      )
        continue;
      if (job.program) job.getUniforms();
      jobs.delete(job);
      if (performance.now() >= deadline) break;
    }
    if (jobs.size) requestAnimationFrame(check);
    else ready();
  }
  requestAnimationFrame(check);
}
function water(b: Builder, renderer: T.WebGLRenderer, scene: T.Scene, refresh: () => void) {
  // Reuse the surveyed Sculta rim. Keep only its top cap in the mirror's XY plane.
  const x = pond.map((p) => p[0]),
    z = pond.map((p) => p[1]);
  const w = Math.max(...x) - Math.min(...x),
    d = Math.max(...z) - Math.min(...z);
  const cap = b.lib.geometry.get("shore")!;
  const p = cap.getAttribute("position"),
    index = cap.index;
  const surface: number[] = [];
  for (let i = 0; i < (index?.count ?? p.count); i += 3) {
    const face = [i, i + 1, i + 2].map((j) => (index ? index.getX(j) : j));
    if (face.every((j) => p.getY(j) > 0.49))
      for (const j of face) surface.push(p.getX(j) * w, -p.getZ(j) * d, 0);
  }
  if (!surface.length) throw Error("屈子湖水面缺失");
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(surface, 3));
  const size = b.low ? 256 : 512;
  const pool = new Reflector(geo, {
    textureWidth: size,
    textureHeight: size,
    clipBias: 0.001,
    multisample: 0,
    shader: {
      name: "屈子湖 · 水纹",
      uniforms: {
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        color: { value: null },
        time: { value: 0 },
        dusk: { value: 0 },
        mirror: { value: 0 },
      },
      vertexShader: `
   varying vec3 at;
   varying vec4 projected;
   uniform mat4 textureMatrix;
   void main(){
    projected=textureMatrix*vec4(position,1.);
    at=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
      fragmentShader: `
   uniform sampler2D tDiffuse;
   uniform float time,dusk,mirror;
   varying vec3 at;
   varying vec4 projected;
   vec2 slopes(vec2 d,float k,float amp,float px){
     d=normalize(d);
     return d*(cos(k*dot(d,at.xz)-sqrt(9.81*k)*time)*amp*k)*(1.-smoothstep(.7,3.1,k*px));
   }
   void main(){
    float px=max(length(dFdx(at.xz)), length(dFdy(at.xz)));
    vec2 slope=slopes(vec2(.42,.9),4.5,.005,px)+slopes(vec2(-.2,1.),11.,.003,px)
      + slopes(vec2(-1.,.75),22.,.0009,px)+slopes(vec2(.15,.97),38.,.00042,px);
    vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
    vec3 V=normalize(cameraPosition-at);
    float cosine=clamp(dot(N,V),0.,1.);
    float fresnel=.0204+.9796*pow(1.-cosine,5.);
    vec3 sky=mix(vec3(.47,.7,.82),vec3(.83,.362,.155),dusk);
    // Body colour with estimated 1.2 m depth. There is no underwater camera.
    vec3 trans=exp(-vec3(${waterAppearance.absorption})*1.2/max(.68,cosine));
    vec3 bed=mix(vec3(${waterAppearance.dayBed}),vec3(${waterAppearance.duskBed}),dusk);
    vec3 body=mix(vec3(${waterAppearance.body})*(1.-.56*dusk),bed,trans);
    vec3 reflection=sky;
    if(mirror>.0){
      vec2 uv=projected.xy/projected.w;
      vec2 distortion=slope*vec2(.12,.39);
      vec2 edge=min(uv,1.-uv);
      uv+=distortion*smoothstep(.0,.16,min(edge.x,edge.y));
      reflection=mix(sky,texture2D(tDiffuse,clamp(uv,.002,.998)).rgb,mirror);
    }
    vec3 sun=normalize(mix(vec3(224.,259.,235.),vec3(-285.,134.,210.),dusk));
    float glint=pow(max(dot(sun,reflect(-V,N)),0.),320.);
    gl_FragColor=vec4(mix(body,reflection,${waterAppearance.reflectance})+vec3(1.,.79,.49)*glint,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
    },
  });
  pool.name = "屈子湖";
  if (
    !renderer.extensions.has("EXT_color_buffer_float") &&
    !renderer.extensions.has("EXT_color_buffer_half_float")
  ) {
    pool.getRenderTarget().texture.type = T.UnsignedByteType;
  }
  pool.rotation.x = -pi / 2;
  pool.position.set(Math.min(...x) + w / 2, waterLevel, Math.min(...z) + d / 2);
  const uniforms = (pool.material as T.ShaderMaterial).uniforms;
  const render = pool.onBeforeRender.bind(pool);
  const last = new T.Matrix4();
  const projection = new T.Matrix4();
  let prevDusk = -1,
    phase: "cold" | "compiling" | "ready" = "cold";
  renderer.domElement.addEventListener("webglcontextrestored", () => {
    phase = "cold";
    prevDusk = -1;
  });
  pool.onBeforeRender = (...args) => {
    const cam = args[2];
    const distance = pool.position.distanceTo(cam.position);
    const mirrored =
      phase === "ready"
        ? 1 - T.MathUtils.smoothstep(distance, b.low ? 32 : 51, b.low ? 49 : 77)
        : 0;
    uniforms.mirror!.value = mirrored;
    if (
      mirrored === 0 ||
      (last.equals(cam.matrixWorld) &&
        projection.equals(cam.projectionMatrix) &&
        prevDusk === uniforms.dusk!.value)
    )
      return;
    last.copy(cam.matrixWorld);
    projection.copy(cam.projectionMatrix);
    prevDusk = uniforms.dusk!.value;
    render(...args);
  };
  return {
    pool,
    tick: (seconds: number, dusk: boolean, view: T.Camera) => {
      uniforms.time!.value = seconds;
      uniforms.dusk!.value = Number(dusk);
      if (phase === "cold" && pool.position.distanceTo(view.position) < (b.low ? 58 : 86)) {
        phase = "compiling";
        prepareMirror(renderer, scene, view, pool, () => {
          phase = "ready";
          refresh();
        });
      }
    },
  };
}

function shore(b: Builder) {
  const r = bank(b);
  for (const [cx, cz] of [
    [119.3, -117.4],
    [135.9, -122],
    [136.5, -111.6],
    [140.1, -87.3],
    [122.3, -106.2],
  ] as const) {
    for (let i = 0; i < 46; i++) {
      const x = cx + r() * 5 - 2.5,
        z = cz + r() * 5 - 2.5;
      if (!inside(x, z, pond)) continue;
      const size = 0.32 + r() * 0.49;
      b.add(
        "lotusLeaf",
        r() > 0.5 ? 0x7a9b4c : 0x58874b,
        x,
        0.061 + r() * 0.04,
        z,
        size,
        0.018,
        size * 0.92,
        r() * pi,
        "plain",
        0.13 * (r() - 0.5),
      );
      if (i % 8 === 0) {
        b.add("column", 0x879349, x, 0.05, z, 0.027, 0.38, 0.027);
        b.add("lotus", 0xf2a2aa, x, 0.32, z, 0.28, 0.29, 0.28);
        for (let n = 0; n < 6; n++)
          b.add(
            "lotusLeaf",
            0xffced1,
            x + 0.106 * Math.sin(n * 1.05),
            0.426,
            z + 0.106 * Math.cos(n * 1.05),
            0.135,
            0.05,
            0.216,
            n * 1.05,
            "plain",
            -0.54,
          );
      }
    }
  }
}
export function lakeside(b: Builder) {
  crossing(b);
  const pavilionEnd = b.beginFeature("chuci");
  pavilion(b);
  pavilionEnd();
  shore(b);
  lakeGarden(b);
}

export function buildLake(
  b: Builder,
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  refresh: () => void,
) {
  lakeside(b);
  const { pool, tick } = water(b, renderer, scene, refresh);
  const root = b.build("屈子湖与太白桥");
  const grove = new Builder(b.lib, b.low);
  lakeTrees(grove);
  const trees = grove.build("湖岸垂柳");
  root.add(trees);
  root.add(pool);
  return { root, tick, trees };
}
