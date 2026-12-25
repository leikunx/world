import * as T from "three";
import { paint, tiled } from "./materials";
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

// Brush silhouettes reconstructed from the overlapping views of the whole
// lintel. The running-script forms (notably the centre of 樹) differ from a
// modern typeset label. Keep the spoken and searchable name 明德树人.
const strokes: Record<string, string[]> = {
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
export function gilt(glyph: string) {
  const rnd = seeded(glyph.charCodeAt(0));
  const map = paint(320, 320, (p, w, h) => {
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
    p.translate(-1.83, 3.28);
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
  });
  const mat = new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0xae906f });
  mat.name = "decal";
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
