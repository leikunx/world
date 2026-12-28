import { MeshPhongMaterial, Vector2 } from "three";
import type { Material } from "./kit";
import { label } from "./materials";
import { hallX, northLobby } from "./shuren-plan";

export const northLobbyPlaque = {
  width: 0.86,
  faceWidth: 0.816,
  faceHeight: 0.81,
  paintedWidth: 0.777,
  paintedHeight: 0.75,
};

// Hand-drawn outlines in the 160-square rectified face of a2eee93d029c.
const brushwork = {
  四: [
    "M21 65 Q28 65 31 79 C35 94 37 106 43 109 Q50 113 63 108 L76 106 L76 113 Q61 118 49 120 Q35 121 30 99Z",
    "M39 69 Q50 63 69 62 L110 57 Q125 56 131 69 C124 80 119 93 116 102 Q110 121 103 126 L100 123 Q98 116 95 112 L99 108 Q102 110 104 114 Q107 113 110 105 C111 96 118 81 120 73 Q120 65 110 65 Q79 65 58 73 Q48 78 39 69Z",
    "M53 71 L63 69 C62 82 66 90 70 99 Q73 105 72 111 L65 113 Q63 105 60 97 Q54 88 53 71Z",
    "M79 68 L89 66 C89 72 95 78 93 86 Q90 91 90 97 Q88 104 84 110 L76 110 Q80 103 82 93 Q86 81 79 68Z",
    "M47 112 Q59 109 70 106 L87 103 Q95 101 100 107 L104 115 L100 118 Q96 110 88 111 Q74 111 59 117 Q50 119 44 117Z",
  ],
  箴: [
    "M44 22 Q50 21 54 28 L65 30 Q70 31 65 36 Q60 38 56 43 L54 47 Q60 55 59 59 Q54 60 51 52 L50 47 Q39 54 32 50 Q33 44 38 37 Q42 30 44 22Z",
    "M83 16 Q89 17 89 25 Q92 26 94 29 L97 29 Q99 31 95 33 Q85 33 83 38 Q87 42 86 46 L89 54 Q87 60 82 53 L78 44 Q74 47 67 45 Q72 38 75 31 Q77 25 78 20 Q80 17 83 16Z",
    "M106 49 Q111 47 116 54 Q119 60 116 65 L113 69 Q108 67 105 61 Q101 54 106 49Z",
    "M43 72 Q51 78 65 73 L86 69 Q96 66 102 68 Q107 70 99 74 Q85 73 71 78 Q57 81 47 82Z",
    "M43 76 Q49 76 50 83 Q47 98 44 111 C41 123 35 132 23 137 L29 130 L26 130 Q34 124 38 114 Q41 101 43 76Z",
    "M47 99 Q51 91 60 89 Q68 87 73 92 Q75 95 71 98 Q66 95 58 99 L49 106Z",
    "M47 107 Q52 103 58 105 Q62 104 68 109 Q72 113 68 121 Q65 133 58 140 Q53 145 48 137 Q43 130 45 124 L39 131 L38 125 Q45 116 47 107Z M52 114 Q48 120 50 130 Q52 138 56 133 Q61 126 62 117 Q60 112 52 114Z",
    "M71 58 Q76 58 79 67 Q81 77 88 91 Q93 105 104 117 Q114 130 130 145 Q135 148 131 137 L129 127 Q136 134 138 144 Q143 150 142 153 Q136 153 130 149 Q113 137 102 124 Q87 110 82 94 Q76 79 71 58Z",
    "M104 90 Q110 87 111 93 C110 102 106 107 100 116 Q91 132 82 136 Q72 141 64 136 L66 130 Q72 132 79 126 Q89 117 94 107 Q101 96 104 90Z",
  ],
  堂: [
    "M51 40 Q54 38 57 44 L63 50 L57 54 Q55 50 50 45Z M66 16 Q71 13 75 19 Q77 25 73 36 L67 52 L59 52 Q60 46 62 39 Q66 29 66 16Z M74 47 Q82 38 89 29 Q93 28 96 32 Q98 36 92 43 L84 50Z",
    "M36 51 Q41 50 40 57 Q36 64 36 72 Q34 79 29 81 Q25 78 26 70 Q28 59 36 51Z M33 60 Q49 51 66 49 Q89 47 104 49 Q109 49 113 53 L120 60 Q122 62 119 64 Q115 68 108 71 L106 70 Q111 64 113 59 Q110 55 106 55 Q92 54 75 58 Q49 63 33 68Z",
    "M53 72 Q62 67 77 67 Q86 67 94 70 Q93 77 87 84 L84 86 Q86 88 91 90 L88 92 Q84 94 81 94 L77 94 L70 98 L65 97 Q57 92 55 83 L51 77Z M60 75 Q60 81 64 86 Q70 90 77 86 Q84 83 85 75 Q73 72 60 75Z",
    // The tip below 口 leaves a sliver of visible wood above the lower stroke.
    "M75 101 Q78 101 81 107 L89 110 Q88 114 82 116 L78 119 Q77 125 76 131 L69 132 Q70 124 69 119 Q63 119 60 116 L65 112 Q72 110 75 101Z",
    "M33 135 L38 136 Q43 133 51 133 Q62 133 74 130 L94 129 Q102 126 107 128 Q113 130 116 137 L115 142 Q110 137 104 137 L96 138 Q82 136 71 138 Q57 140 44 143 L39 143 Q34 141 33 135Z",
  ],
} as const;

type Glyph = keyof typeof brushwork;

export function northLobbyGlyph(glyph: Glyph): Material {
  if (typeof document === "undefined") return "plain";
  return label(256, 256, (p, w, h) => {
    const wood = p.createLinearGradient(0, 0, w, h);
    wood.addColorStop(0, "#302620");
    wood.addColorStop(0.42, "#48382f");
    wood.addColorStop(1, "#302622");
    p.fillStyle = wood;
    p.fillRect(0, 0, w, h);

    const grain = p.createLinearGradient(0, 0, 0, h);
    grain.addColorStop(0, "#a4866600");
    grain.addColorStop(0.38, "#a4866631");
    grain.addColorStop(1, "#1d151030");
    p.fillStyle = grain;
    for (let i = 0; i < 76; i++) {
      const x = ((i * 43) % 76) * (w / 76);
      p.fillRect(x, (i % 5) * 5, 0.45 + (i % 7) * 0.27, h);
    }

    p.save();
    p.scale(w / 100, h / 100);
    const green = p.createLinearGradient(0, 12, 49, 95);
    green.addColorStop(0, "#479f91");
    green.addColorStop(0.55, "#327b71");
    green.addColorStop(1, "#459e91");
    const faceWidth = (100 * northLobbyPlaque.faceWidth) / northLobbyPlaque.paintedWidth;
    const faceHeight = (100 * northLobbyPlaque.faceHeight) / northLobbyPlaque.paintedHeight;
    p.save();
    p.translate((100 - faceWidth) / 2, (100 - faceHeight) / 2);
    p.scale(faceWidth / 160, faceHeight / 160);
    const strokes = brushwork[glyph].map((stroke) => new Path2D(stroke));
    p.strokeStyle = "#304037";
    p.lineWidth = 1.35;
    for (const stroke of strokes) p.stroke(stroke);
    p.fillStyle = green;
    for (const stroke of strokes) p.fill(stroke);
    p.restore();
    if (glyph === "堂") {
      // Only the pale vertical gestures and small square seal are resolved.
      p.fillStyle = "#a9a39a";
      p.fill(
        new Path2D(
          "M84 34 L95 31 L93 34 L87 37 L88 44 L84 42Z M88 49 L90 54 L94 59 L91 60 L86 56Z M87 60 L93 63 L91 69 L95 72 L89 74 L87 70 L90 67Z",
        ),
      );
      p.fillRect(86, 76, 7.3, 7.5);
      p.fillStyle = "#6b5950";
      p.fillRect(87.8, 77.6, 1.2, 4.4);
      p.fillRect(90.5, 79.5, 1.1, 2.6);
    }
    p.restore();
  });
}

const worldPosition = "varying vec3 vNorthLobbyWorld;\n";
const reflectionRay = `
  vec3 lobbyView = isOrthographic ? vec3(0., 0., 1.) : normalize(vViewPosition);
  vec3 lobbyRay = transformDirectionByInverseViewMatrix(reflect(-lobbyView, normal), viewMatrix);
`;

function reflectiveFinish(
  material: MeshPhongMaterial,
  fragmentFunctions: string,
  reflection: string,
) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.northLobbyOrigin = { value: new Vector2(hallX, northLobby.transom) };
    shader.vertexShader =
      worldPosition +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
        #include <project_vertex>
        vec4 lobbyPoint = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          lobbyPoint = instanceMatrix * lobbyPoint;
        #endif
        vNorthLobbyWorld = (modelMatrix * lobbyPoint).xyz;
        `,
      );
    shader.fragmentShader =
      worldPosition +
      "uniform vec2 northLobbyOrigin;\n" +
      fragmentFunctions +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        reflectionRay + reflection + "\n#include <opaque_fragment>",
      );
  };
  return material;
}

const glassFinishes = new WeakMap<MeshPhongMaterial, MeshPhongMaterial>();

export function northLobbyGlass(base: MeshPhongMaterial) {
  const existing = glassFinishes.get(base);
  if (existing) return existing;
  const glass = reflectiveFinish(
    new MeshPhongMaterial({ name: "glass", shininess: 74, specular: 0x687a81 }),
    `
    vec3 lobbyTower(vec3 scene, vec2 p, vec2 size, vec3 masonry) {
      float edge = min(min(p.x, size.x-p.x), min(p.y, size.y-p.y));
      float mask = smoothstep(-.10, .06, edge);
      vec2 bay = fract(p * vec2(1.12, 1.46));
      float balcony = smoothstep(.15,.21,bay.y) * (1.-smoothstep(.75,.83,bay.y));
      float dividers = smoothstep(.14,.24,bay.x) * (1.-smoothstep(.72,.79,bay.x));
      float stairCore = step(.68, fract(p.x / 3.9));
      vec3 elevation = mix(masonry, vec3(.058,.083,.10), balcony*dividers*(1.-stairCore));
      elevation += vec3(.18,.20,.2)*smoothstep(.81,.96,bay.y)*(1.-stairCore);
      return mix(scene, elevation, mask);
    }
    `,
    `
    // Reflect a small procedural skyline at a common distance so one
    // building crosses multiple panes and moves with the player's viewpoint.
    vec2 p = vec2(vNorthLobbyWorld.x - northLobbyOrigin.x, vNorthLobbyWorld.y)
      + lobbyRay.xy * (10.5 / max(-lobbyRay.z, .28));
    vec3 scene = mix(vec3(.36,.50,.63),vec3(.19,.35,.56),smoothstep(0.,12.,p.y));
    scene = lobbyTower(scene, p-vec2(-20.0,.1), vec2(7.0,10.3), vec3(.39,.29,.23));
    scene = lobbyTower(scene, p-vec2(-12.9,-.2), vec2(9.9,11.9), vec3(.31,.28,.26));
    scene = lobbyTower(scene, p-vec2(-1.8,-.4), vec2(5.6,9.2), vec3(.25,.27,.26));
    scene = lobbyTower(scene, p-vec2(5.7,-.2), vec2(11.4,12.2), vec3(.40,.31,.25));
    float leaves = .92 + .25*sin(1.9*p.x) + .13*cos(4.9*p.x) + .07*sin(8.2*p.x);
    vec3 hedge = mix(vec3(.04,.079,.042),vec3(.12,.17,.076),.5+.5*sin(p.x*2.6));
    scene = mix(scene,hedge,1.-smoothstep(leaves-.11,leaves+.09,p.y));
    float fascia = 1.-smoothstep(.43,1.54,vNorthLobbyWorld.y - northLobbyOrigin.y);
    float outdoor = smoothstep(.02,.23,-lobbyRay.z);
    float grazing = 1.-clamp(dot(lobbyView,normal),0.,1.);
    float dusk = smoothstep(.001,.024,emissive.r);
    float reflectivity = (.40+.40*grazing)*mix(.07,1.,fascia)*outdoor;
    vec3 smoked = outgoingLight * .25 + vec3(.009,.014,.018);
    outgoingLight = mix(smoked, scene*(1.-.79*dusk), reflectivity);
    `,
  );
  glass.emissive = base.emissive;
  glass.customProgramCacheKey = () => "mingde-north-lobby-glass";
  glassFinishes.set(base, glass);
  return glass;
}

let polishedMetal: MeshPhongMaterial | undefined;

export function northLobbyMetal() {
  if (polishedMetal) return polishedMetal;
  polishedMetal = reflectiveFinish(
    new MeshPhongMaterial({
      name: "north lobby polished metal",
      shininess: 112,
      specular: 0xddd8cc,
    }),
    "",
    `
    float slant = lobbyRay.x * .8 + lobbyRay.y * .56 + vNorthLobbyWorld.y * .33;
    float facet = .5 + .5*sin(16.*slant + .34*sin(27.*slant));
    float sheen = smoothstep(.41,.94,facet);
    vec3 low = mix(vec3(.15,.17,.15),vec3(.45,.52,.53),smoothstep(-.12,.32,lobbyRay.y));
    float rim = pow(1.-clamp(dot(lobbyView,normal),0.,1.),3.);
    vec3 reflectedTint = mix(low,vec3(1.,.99,.91),sheen*.85 + rim*.15);
    outgoingLight = outgoingLight * .49 + reflectedTint * diffuseColor.rgb * .95;
    `,
  );
  polishedMetal.customProgramCacheKey = () => "mingde-north-lobby-metal";
  return polishedMetal;
}
