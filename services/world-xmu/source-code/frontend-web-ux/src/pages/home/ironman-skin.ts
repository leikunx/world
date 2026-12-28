import * as T from "three";

// A 44 mm square of numerical material data. RG encodes pore slopes,
// B is mottling and A is the coverage of individual short beard hairs.
// One mipmapped tile is shared by the studio, previews and local actors.
let tile: T.DataTexture | undefined;
let users = 0;
export function makeFollicles() {
  const n = 256;
  const mask = n - 1;
  const index = (x: number, y: number) => (x & mask) + (y & mask) * n;
  let seed = 0x42a33;
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const data = new Uint8Array(n * n * 4);
  const field = new Float32Array(n * n);
  for (let i = 0; i < field.length; i++) {
    field[i] = rand() * 0.38;
    data[4 * i + 2] = 95 + 65 * rand();
  }
  for (let j = 0; j < 4900; j++) {
    const x = rand() * n,
      y = rand() * n;
    const r = 0.34 + rand() * 0.89;
    for (let a = Math.floor(y) - 1; a <= y + 2; a++)
      for (let b = Math.floor(x) - 1; b <= x + 2; b++) {
        const k = index(b, a);
        const d = ((x - b) ** 2 + (y - a) ** 2) / (r * r);
        const value = Math.max(0, 1 - d);
        field[k] = field[k]! - value;
        data[4 * k + 2] = Math.max(0, data[4 * k + 2]! - value * 65);
      }
  }
  for (let j = 0; j < 1550; j++) {
    const x = rand() * n,
      y = rand() * n;
    const dx = (rand() - 0.5) * 1.6;
    const length = 1 + rand() * 3.6;
    const depth = 120 + rand() * 130;
    for (let i = 0; i < 6; i++) {
      const a = x + (dx * i) / 5,
        b = y - (length * i) / 5;
      for (let u = Math.floor(a); u <= a + 1; u++)
        for (let v = Math.floor(b); v <= b + 1; v++) {
          const k = index(u, v) * 4 + 3;
          const pigment = (1 - Math.abs(a - u)) * (1 - Math.abs(b - v));
          data[k] = Math.max(data[k]!, depth * pigment * (1 - 0.036 * i));
        }
    }
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = 4 * index(i, j);
      data[k] = 128 + 86 * (field[index(i - 1, j)]! - field[index(i + 1, j)]!);
      data[k + 1] = 128 + 86 * (field[index(i, j - 1)]! - field[index(i, j + 1)]!);
    }
  const t = new T.DataTexture(data, n, n);
  t.name = "IronMan · skin relief";
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function skinDetail(material: T.MeshStandardMaterial) {
  const pores = (tile ??= makeFollicles());
  users++;
  function release() {
    material.removeEventListener("dispose", release);
    if (--users === 0) {
      pores.dispose();
      tile = undefined;
    }
  }
  material.addEventListener("dispose", release);
  material.customProgramCacheKey = () => "iron-dermis-1";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.follicles = { value: pores };
    shader.vertexShader =
      "varying vec3 skinRest;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nskinRest = position;",
      );
    shader.fragmentShader =
      "uniform sampler2D follicles; varying vec3 skinRest;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
        #include <color_fragment>
        // Rest-space coordinates do not slide under the skin when animated.
        vec3 mm = skinRest*1000.;
        float cheekX = abs(mm.x);
        float forward = smoothstep(16.,64.,mm.z);
        float head = smoothstep(1526.,1548.,mm.y)*(1.-smoothstep(82.,93.,cheekX));
        float face = head * forward;
        float ear = smoothstep(71.,84.,cheekX) * head * (1.-smoothstep(15.,34.,abs(mm.z)));
        float arc = 105.*atan(mm.x,mm.z+26.);
        vec2 uvSkin = vec2(arc,mm.y+0.09*abs(arc))/44.;
        vec4 grain = texture2D(follicles,uvSkin);
        float mottle = texture2D(follicles,uvSkin*.24).b-.46;
        float warm = texture2D(follicles,uvSkin*.064).b-.46;
        float shade = grain.b-.46;
        float lipY = mm.y-1582.+.002*cheekX*cheekX;
        float mouth = (1.-smoothstep(19.,27.,cheekX))*(1.-smoothstep(4.,9.,abs(lipY)));
        float jaw = 1.-smoothstep(1571.,1597.,mm.y-.005*cheekX*cheekX);
        float muzzle = (1.-smoothstep(3.,9.,abs(lipY-11.+.010*cheekX*cheekX)))*
          (1.-smoothstep(22.,31.,cheekX));
        float chin = (1.-smoothstep(7.,18.,abs(lipY+25.)))*(1.-smoothstep(19.,37.,cheekX));
        float beard = clamp(max(.65*jaw,.95*muzzle)+.43*chin,0.,1.)*(1.-mouth)*head*
          smoothstep(4.,42.,mm.z)*(1.-smoothstep(65.,75.,cheekX));
        float hair = texture2D(follicles,uvSkin*vec2(.91,.85)+vec2(.1,.38)).a;
        float oil = (1.-smoothstep(12.,30.,cheekX))*smoothstep(1599.,1614.,mm.y)*face;
        diffuseColor.rgb *= 1.+head*(.24*shade+.23*mottle+warm*vec3(.22,.04,.035));
        diffuseColor.rgb *= mix(vec3(1.),vec3(.58,.67,.78),beard);
        diffuseColor.rgb *= max(.09,1.-beard*(grain.a+hair*.74)*1.05);
      `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor+.1*shade+.095*mottle+.05*beard-.13*oil-.085*mouth*face,.33,.76);
      `,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
        #include <normal_fragment_maps>
        // The surface-gradient basis follows the deformed face. Mip levels
        // progressively remove the tiny slopes before they can sparkle.
        vec3 dp1=dFdx(-vViewPosition), dp2=dFdy(-vViewPosition);
        vec2 du=dFdx(uvSkin), dv=dFdy(uvSkin);
        vec3 h1=cross(dp2,normal), h2=cross(normal,dp1);
        vec3 tx = h1*du.x+h2*dv.x, ty=h1*du.y+h2*dv.y;
        float scaleUV=inversesqrt(max(1e-15,max(dot(tx,tx),dot(ty,ty))));
        vec2 pores=(grain.rg-vec2(.502))*(.34+.22*oil+.12*beard);
        normal=normalize(normal+head*scaleUV*(pores.x*tx+pores.y*ty));
      `,
        )
        .replace(
          "#include <lights_fragment_end>",
          `
        #include <lights_fragment_end>
        // Low-cost red-channel wrap for grazing light on thin tissue.
        #if NUM_DIR_LIGHTS > 0
          vec3 wrap=vec3(0.);
          for(int s=0;s<NUM_DIR_LIGHTS;s++){
            float ln=dot(normal,directionalLights[s].direction);
            float back=clamp(dot(normalize(vViewPosition),-directionalLights[s].direction),0.,1.);
            wrap+=directionalLights[s].color*((.035*max(0.,1.-abs(ln)*1.72))*
              (.45*head+face*.55)+(.24*ear+.048*oil)*back*back);
          }
          reflectedLight.indirectDiffuse+=wrap*diffuseColor.rgb*vec3(.94,.29,.14);
        #endif
      `,
        );
  };
}
