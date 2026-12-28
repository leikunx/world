import * as T from "three";
import { label, tiled } from "./materials";
import { seeded } from "./site";

// Flamed granite on the exposed risers. The sheen is concentrated
// along the worn nosing, while the vertical faces stay rough.
export function stairGranite() {
  const rock = tiled(
    "granite",
    0.752,
    (p, r) => {
      // Uneven veins in the slab, under the finer mineral grains.
      for (let i = 0; i < 330; i++) {
        const x = r() * 256,
          y = r() * 256;
        const size = 1.5 + r() * 12.5;
        const cloud = p.createRadialGradient(x, y, 0, x, y, size);
        cloud.addColorStop(0, r() < 0.72 ? "#4827362f" : "#8e6f6a20");
        cloud.addColorStop(1, "#5b3f4e00");
        p.fillStyle = cloud;
        p.fillRect(x - size, y - size, size * 2, size * 2);
      }
      for (let i = 0; i < 7600; i++) {
        const u = r(),
          x = r() * 256,
          y = r() * 256;
        p.fillStyle = u < 0.26 ? "#50343e3f" : u < 0.45 ? "#92817a4d" : "#fffffff2";
        p.beginPath();
        p.ellipse(x, y, r() * 1.54 + 0.47, r() * 0.78 + 0.36, 2.75 * r(), 0, Math.PI * 2);
        p.fill();
      }
    },
    32,
  );
  // The forward edge catches skylight. Attenuate it near the overhang of
  // the next tread, with a soft grazing reflection below the open arcade.
  const planar = rock.onBeforeCompile;
  rock.customProgramCacheKey = () => "shuren-granite";
  rock.onBeforeCompile = (shader, renderer) => {
    planar(shader, renderer);
    shader.vertexShader =
      "varying vec3 slab; varying vec3 stonePoint;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
      #include <project_vertex>
      slab=position;
      stonePoint=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
    `,
      );
    shader.fragmentShader =
      "varying vec3 slab; varying vec3 stonePoint;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 look=normalize(cameraPosition-stonePoint);
      float side=exp(-pow(abs(stonePoint.x-112.6)*.64,2.));
      float top=step(.495,slab.y);
      float castLight=mix(.875,1.59,smoothstep(-.46,.5,slab.y));
      float diffuse=mix(.31,.397,smoothstep(-.51,.49,-slab.z));
      float sideLight=side*.15+.004*clamp(stonePoint.x-109.,-1.,1.);
      float worn=pow(1.-clamp(abs(look.y),0.,1.),4.);
      outgoingLight*=mix(castLight,diffuse,top)+sideLight;
      // A second scale and direction break up repeats on long runs of stone.
      float grit=texture2D(map,mat2(.34,-.28,.28,.34)*vMapUv).g;
      outgoingLight*=.82+.26*grit;
      outgoingLight*=mix(vec3(.969,.99,.926),vec3(1.02,1.03,1.07),top);
      float nose=smoothstep(.19,.49,slab.y)*(1.-top);
      outgoingLight+=vec3(.008,.009,.011)*top*worn*(.63+side);
      outgoingLight+=vec3(.068,.061,.068)*nose*smoothstep(.33,.96,grit);
      #include <opaque_fragment>
    `,
      );
  };
  return rock;
}

// Brush silhouettes in the archived reconstruction.
const archivedStrokes: Record<string, string[]> = {
  人: [
    "M30 69 Q37 61 43 47 L50 31 Q52 25 54 31 Q55 34 51 39 C45 47 40 65 33 68Z",
    "M44 46 Q46 45 51 49 C64 58 72 63 83 65 Q79 69 69 68 Q65 68 61 64 Q53 55 44 46Z",
  ],
  树: [
    "M24 44 Q35 40 37 32 L40 39 Q41 43 35 45 Q26 49 24 44Z",
    "M35 30 Q36 24 38 21 Q37 28 40 35 Q40 38 37 45 L34 53 L36 73 Q34 78 32 72 Q30 58 32 47 Q35 37 35 30Z",
    "M35 39 Q40 39 36 46 L24 66 Q20 71 20 66 Q26 53 35 39Z",
    "M23 64 Q35 50 43 48 Q49 47 48 51 Q42 48 24 66Z",
    "M43 44 Q45 40 51 36 L54 32 Q57 32 57 37 L48 43 Q45 46 43 44Z",
    "M52 34 Q52 27 54 24 Q55 32 58 38 Q59 42 54 43 L51 50 L48 47 Q52 39 52 34Z",
    "M44 48 L56 42 Q59 41 59 45 L51 48 Q57 49 57 52 L54 57 Q58 58 54 61 L47 58 Q42 53 49 51 L43 51Z",
    "M42 54 Q47 57 48 61 L48 66 Q51 66 53 57 L56 59 L52 66 L60 61 Q56 69 43 71 L41 68 L46 67 Q42 63 42 54Z",
    "M54 61 Q63 54 72 49 L76 46 L77 51 Q69 54 57 62Z",
    "M61 61 Q65 59 68 61 L69 65 Q64 65 61 61Z",
    "M67 37 Q71 40 73 44 L74 71 Q74 77 69 76 L57 72 L68 73 Q71 72 70 63 Q70 42 67 37Z",
  ],
  德: [
    "M23 46 Q28 34 38 24 Q41 20 40 29 L32 42 Q30 48 23 46Z",
    "M32 33 Q34 32 37 37 Q36 47 27 60 Q20 65 23 58 Q31 44 32 33Z",
    "M29 59 Q31 55 33 58 L37 72 Q37 80 34 77 Q29 76 30 70Z",
    "M42 38 Q46 33 63 30 Q70 27 73 34 L68 36 Q65 33 58 35Z",
    "M65 19 Q70 22 66 31 L55 46 L46 51 Q53 43 59 34 Q65 23 65 19Z",
    "M46 51 Q49 46 56 44 L66 40 Q75 36 75 43 Q73 50 65 56 L61 56 Q67 50 69 44 Q63 41 48 55 L49 57 L59 55 L57 51 L56 48 L61 46 Q66 50 62 56 Q57 59 49 60 Q45 60 46 51Z",
    "M58 56 Q39 67 39 71 Q39 76 44 74 L50 68 Q55 67 58 71 Q62 72 63 67 Q65 64 69 68 L66 71 Q78 78 80 73 Q80 68 73 65 Q65 62 61 67 Q56 63 49 66 L44 69 Q47 65 60 58Z",
  ],
  明: [
    "M29 40 Q32 32 35 34 L32 61 Q30 66 29 60Z",
    "M30 37 Q43 24 48 29 Q50 31 48 42 L45 59 Q43 63 41 60 Q45 43 44 34 Q41 33 30 40Z",
    "M32 43 L39 37 L43 43 L38 51 L32 52 L36 47 L33 47Z",
    "M31 57 Q40 51 43 45 Q43 51 38 56 Q43 52 46 57 L42 61 L37 59 L33 62Z",
    "M53 25 Q57 30 55 45 Q52 62 40 73 Q51 59 52 40 L51 29Z",
    "M50 29 Q58 21 65 20 Q69 19 67 33 Q65 52 68 72 Q67 81 58 71 L64 71 Q62 60 64 26 L54 32Z",
    "M53 39 L61 36 L64 44 L61 44 L57 42 L52 45Z",
    "M52 52 L59 47 Q64 47 64 50 L59 51 L61 55 Q58 55 55 53 L50 57Z",
  ],
};
// Independently drawn brush shapes for the four plaques inside the main arch.
// The left branch of 人 rises from a narrow tip, the right hook of 樹 is fine,
// the foot of 德 breaks into three marks, and 明 has a slim 日 and a long left-falling stroke.
const porchStrokes: Record<string, string[]> = {
  人: [
    // Both b38cb0528a05 and 525d2ab6d665 show the high turn, leftward
    // sweep and the shallow raised finish at the end of the right stroke.
    "M30 70 Q32 64 36.5 56 C40 49 42.4 42 46.5 35 Q49 28 51 27.5 Q54 28 53.2 32 Q53 35 51 38 C47.5 44 45.2 49 43 55 Q40 62 34.5 68 Q32.5 70 30 70Z",
    "M45 45 Q47.5 45.5 52 50 C60 58 70 64.5 82.4 67.4 Q80.5 69.1 76.5 69.5 Q71.5 70 67.3 68.9 Q62 67.6 58 63 Q51 55.4 45 45Z",
  ],
  树: [
    "M25 43 Q29 42 34 37 L39 32 Q42 33 41 38 Q35 44 29 46Z",
    "M35 29 Q35.6 25 36.4 23.5 Q38 28 37.8 32 L39.5 41 L36 50 Q35 62 36.5 72 Q35 78 33 73 Q31 64 33 53 L34 44Z",
    "M35 40 Q39 40 37 45 Q32 55 28.5 61 Q24 69 21 70 L21.5 67 Q25 56 29.5 51Z",
    "M26 59 Q35 50 42 47 Q46 46 48 49 L44 52 Q35 52 26 62Z",
    "M44 42 Q46 37 52 33 L55 30 Q58 32 57 36 L47 44Z",
    "M50 34 Q51 29 52 25 Q55 29 55 34 L58 39 Q57 41 54 42 L50 47 L47 45Z",
    "M43 48 Q48 45 56 42 Q59 43 57 46 L52 48 Q57 49 56 53 Q54 56 51 58 L47 56 Q52 52 50 50 L44 51Z",
    "M43 54 Q47 56 47 61 L47 65 Q52 63 53 57 L56 58 L53 64 L59 62 Q55 68 43 70 L41 67 L45 66Z",
    "M54 61 Q62 56 69.6 52 L74 49 L73 52.5 Q65 55.5 56 62Z",
    "M60 61 Q64 59 67 61 L68 65 Q63 65 60 61Z",
    "M70.5 39 Q72 43 72 48 L73.3 69 Q74 74 71.2 76.5 Q67.5 77 60.5 74 L67.5 74.5 Q70.5 74.5 70.6 70 L70.4 51 Q70.3 43 70.5 39Z",
  ],
  德: [
    "M25 46 Q29 37 37.5 27.5 Q42 23 43 24 Q44 27 41 32.5 Q37 38 34 43 L30 47Z",
    "M35 34 Q39 37 36.5 44 L33 50 Q29 59 24.5 61 Q25 57 27 52Z",
    "M29 58 Q31 56 33 60 Q32 65 35 69 Q38 73 37 76 Q34 79 31 75 Q28 68 29 58Z",
    "M43 37 Q49 33 60 31 Q65 27 71 29 Q75 32 73 36 L69 37 Q61 33 45 39Z",
    "M65 20 Q69 21 67 27 Q67 33 62 38 Q56 47 51 51 L47 51 Q57 40 61 31Z",
    "M46 51 Q52 46 63 42 Q71 39 74 43 Q77 48 69 55 L64 56 Q69 50 69 46 Q66 43 56 50 L50 55 L52 57 Q57 57 61 53 L57 50 L60 48 Q65 49 64 54 Q58 60 50 60 Q45 58 46 51Z",
    "M58 55 Q61 55 61 58 Q53 63 49 68 Q48 70 50 73 Q48 76 44 73 Q41 70 44 66 Q49 61 58 55Z",
    "M56 68 Q58 65 62 66 Q65 67 66 70 L64 72 Q61 72 60 69 L57 70Z",
    "M67 65.5 Q69 63 73 64.5 Q78 66 79.5 70 Q82 74.5 78 74.5 Q73 74 69 69.5Z",
  ],
  明: [
    "M29 41 Q31 36 36 34 Q37 38 35 45 L35 58 Q34 63 31 62 Q29 56 29 41Z",
    "M31 38 Q37 31 44 28 Q47 28 48 33 Q48 45 43 55 Q41 63 38 61 Q36 58 40 54 Q44 44 43 35 Q37 36 32 42Z",
    "M33 44 L39 39 Q42 41 39 45 L36 50 L34 49 L35 45Z",
    "M33 55 Q37 52 40 48 Q42 49 39 53 L37 56 Q41 53 43 56 L40 60 L36 59 L33 62Z",
    "M52 28 Q56 30 54.5 44 Q55 57 48 67 Q43 74 39 76 Q47 65 49.5 48 L49.5 34Z",
    "M52 29 Q58 22 65.5 20.5 Q69.5 19.5 68.5 24.5 Q67.5 36 66 47 Q65 59 65.8 69 Q65.8 72 68 73.5 Q67 77 63 75.5 Q60.5 74 60.5 71.5 L64 71 Q63 61 63 52 Q63 39 64.5 28 Q61.5 27 54 33Z",
    "M53 40 Q57 37 62 36 Q65 37 65 42 L60 43 L58 41 Q55 43 52 44Z",
    "M53 54 Q58 49 62 47 Q65 47 67 50 L64 53 L62 52 Q58 52 53 56Z",
  ],
};

export function gilt(glyph: string, currentPorch = false) {
  const strokes = currentPorch ? porchStrokes : archivedStrokes;
  const rnd = seeded(glyph.charCodeAt(0));
  const mat = label(320, 320, (p, w, h) => {
    const lacquer = p.createLinearGradient(0, 0, w, h);
    lacquer.addColorStop(0, "#351612");
    lacquer.addColorStop(0.41, "#562925");
    lacquer.addColorStop(1, "#4b211d");
    p.fillStyle = lacquer;
    p.fillRect(0, 0, w, h);
    for (let i = 0; i < 200; i++) {
      p.fillStyle = rnd() < 0.5 ? "#ffbc7c06" : "#0f070706";
      p.fillRect(rnd() * w, 0, 1 + rnd(), h);
    }
    p.scale(w / 100, h / 100);
    if (!currentPorch) p.translate(-1.83, 3.28);
    const gold = p.createLinearGradient(23, 20, 64, 79);
    gold.addColorStop(0, "#f2c77f");
    gold.addColorStop(0.32, "#ffdd9b");
    gold.addColorStop(0.7, "#e9b069");
    gold.addColorStop(1, "#ffdf9e");
    for (const script of strokes[glyph]!) {
      const path = new Path2D(script);
      p.save();
      p.translate(-0.32, 0.88);
      p.fillStyle = "#35190e";
      p.fill(path);
      p.restore();
      p.fillStyle = gold;
      p.fill(path);
      p.strokeStyle = "#ffe29170";
      p.lineWidth = 0.19;
      p.stroke(path);
    }
  }) as T.MeshLambertMaterial;
  mat.emissiveMap = mat.map;
  mat.emissive.setHex(0xae906f);
  return mat;
}

// Indirect daylight decreases as the sun sets. Update the material at draw
// time so late-loaded interiors also pick up the current sky immediately.
export function daylight(mat: T.MeshLambertMaterial | T.MeshPhongMaterial, twilight: number) {
  const intensity = mat.emissiveIntensity;
  const exposure = { value: 1 };
  mat.onBeforeRender = (_renderer, scene) => {
    exposure.value = scene.userData.dusk ? twilight : 1;
    mat.emissiveIntensity = exposure.value * intensity;
  };
  return exposure;
}
