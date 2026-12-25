import { reflectSky } from "./glazing";
import * as T from "three";
export { studyWindows } from "./study-windows";
const types = [
  ["xa_granite", 1.6, "ccc7b9 eae4d6 bcb4a6 c6b4a0"],
  ["leafy_grass", 5, "bfd593"],
  ["granite_tile", 4, "cbb8a4 e9dabc fbebbf d1c4aa d9d1bc"],
  ["clay_roof_tiles", 3, "ab482f bc5030 b35033 b45031 90432f 993d28 d06043 c45438"],
  [
    "white_plaster_02",
    5,
    "e7ddcc d4c6aa faf1da efe1c2 fff3db fff7e8 f2e4c7 e2d2b5 fbf2df f3e6c8 f8e8cb f9e6c1 f6e4be",
  ],
  ["aerial_asphalt_01", 9, "97a4a2 899b9e 839294 737978"],
  ["rectangular_paving", 5, "eee5ce d8d3c7"],
  ["bark_brown_02", 2, "73583e"],
] as const;
export async function finish(
  model: T.Group,
  loader: { loadAsync(path: string): Promise<T.Texture | null> } = new T.TextureLoader(),
) {
  await Promise.all(
    types.map(async ([name, size, colors]) => {
      const [map, normalMap] = await Promise.all(
        ["diff", "nor_gl"].map(async (k) => {
          if (name === "xa_granite" && k === "nor_gl") return null;
          const t = await loader.loadAsync("/materials/" + name + "_" + k + "_1k.jpg");
          if (!t) return null;
          t.name = name;
          t.wrapS = t.wrapT = T.RepeatWrapping;
          t.anisotropy = 4;
          if (k === "diff") t.colorSpace = T.SRGBColorSpace;
          return t;
        }),
      );
      const material = new T.MeshStandardMaterial({
        map,
        normalMap,
        roughness: 0.85,
        normalScale: new T.Vector2(0.65, 0.65),
      });
      material.name = name;
      if (name === "granite_tile") material.color.setScalar(3.15);
      if (name === "white_plaster_02") material.color.setScalar(1.55);
      if (name === "clay_roof_tiles") material.color.setHex(0xffded1);
      if (name === "leafy_grass") material.color.setHex(0x55bd62);
      if (name === "clay_roof_tiles") material.color.multiplyScalar(1.65);
      model.traverse((o: T.Mesh) => {
        if (!o.isMesh || !(o.material instanceof T.MeshStandardMaterial)) return;
        if (name === "xa_granite" && !o.name.startsWith("XA02_")) return;
        if (o.name.startsWith("XA01") && name === "bark_brown_02") return;
        if (o.name !== "CampusTerrain" && !colors.split(" ").includes(o.material.name)) return;
        if (o.name === "CampusTerrain" && name !== "leafy_grass") return;
        const boxueRoof = name === "clay_roof_tiles" &&
          (o.material.name === "d06043" || o.material.name === "c45438");
        const crossGable = boxueRoof && o.material.name === "c45438";
        const g = o.geometry,
          p = g.attributes.position,
          n = g.attributes.normal;
        const uv = new T.BufferAttribute(new Float32Array(p.count * 2), 2);
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            y = p.getY(i),
            z = p.getZ(i);
          const up = Math.abs(n.getY(i)) > 0.55;
          if (boxueRoof && up) {
            // Follow the fall of each roof and preserve tile length on the slope.
            const along = crossGable ? z : x;
            const across = crossGable ? x : z;
            const side = Math.sign(crossGable ? n.getX(i) : n.getZ(i)) || 1;
            uv.setXY(i, side * along / size, -side * across / (size * Math.abs(n.getY(i))));
          } else uv.setXY(i, (up || Math.abs(n.getZ(i)) > 0.65 ? x : z) / size, (up ? -z : y) / size);
        }
        g.setAttribute("uv", uv);
        if (o.name === "CampusTerrain")
          Object.assign(o.material, {
            map,
            normalMap,
            color: material.color,
            normalScale: material.normalScale,
          });
        else if (boxueRoof) {
          const tile = material.clone();
          tile.color.multiply(new T.Color(1.68,1.46,1.82));
          o.material = tile;
        }
        else if (o.name === "XA02_ccc7b9_treads") {
          const granite = material.clone();
          granite.vertexColors = true;
          granite.onBeforeCompile = (shader) => {
            shader.vertexShader = "attribute float lipDepth; varying float vLipDepth;\n" +
              shader.vertexShader.replace("#include <begin_vertex>",
                "#include <begin_vertex>\n vLipDepth = lipDepth;");
            shader.fragmentShader = "varying float vLipDepth;\n" +
              shader.fragmentShader.replace("#include <map_fragment>",
                `#include <map_fragment>
                 float footprint = max(fwidth(vLipDepth), .001);
                 float lip = 1. - smoothstep(.018 - footprint, .018 + footprint, vLipDepth);
                 float contact = smoothstep(.085, .155, vLipDepth);
                 diffuseColor.rgb *= 1. + smoothstep(.001,.006,footprint)
                   * (.62 * lip - .28 * contact) * (1. - smoothstep(.08,.18,footprint));`);
          };
          o.material = granite;
        }
        else if (o.name.startsWith("XA02_c6b4a0")) {
          const facing = material.clone();
          facing.color.setHex(0xead5bc);
          o.material = facing;
        }
        else if (o.name.startsWith("XA02_ab482f") || o.name.startsWith("XA02_faf1da")) {
          // XA02 has bright fired clay and pale masonry in both the z19
          // illustration and XQFG-0. Keep other halls on the shared finish.
          const facade = material.clone();
          if (name === "clay_roof_tiles") facade.color.multiply(new T.Color(2.05,1.83,2.6));
          else {
            facade.color.multiply(new T.Color(1.23,1.38,1.61));
            facade.normalScale.setScalar(0.28);
            facade.onBeforeCompile = (shader) => {
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <map_fragment>",
                `#include <map_fragment>
                 diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.83,.76,.65), .38);`,
              );
            };
          }
          o.material = facade;
        }
        else o.material = material;
      });
    }),
  );
  model.traverse((o: T.Mesh) => {
    if (!o.isMesh || !(o.material instanceof T.MeshStandardMaterial)) return;
    if (o.material.name === "51baba") {
      if (o.name === "SouthAxisPlaza_water")
        o.material.defines = { ...o.material.defines, PLAZA_BASIN: 1 };
      o.material.color.setHex(0x338c9e);
      o.material.roughness = 0.19;
      o.material.metalness = 0.12;
      o.material.onBeforeCompile = (shader) => {
        shader.vertexShader =
          "varying vec3 waterPoint;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n waterPoint=position;",
          );
        shader.fragmentShader =
          "varying vec3 waterPoint;\n" +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
 vec2 p=waterPoint.xz;
 float wave=sin(p.x*4.2+p.y*7.1+sin(p.y*3.5))+sin(p.x*1.75-p.y*13.7)+sin(p.y*26.+p.x*8.7);
 // Parallel rays have a constant viewing direction across a planar lake.
 vec3 surfaceView=isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
 float f=pow(1.-clamp(dot(surfaceView,normal),0.,1.),3.);
 float footprint=max(length(dFdx(p)),length(dFdy(p)));
 wave*=1.-smoothstep(.04,.28,footprint);
 float shallows=.5+.25*sin(p.x*.043+p.y*.038)+.25*cos(p.y*.051-p.x*.02);
 vec3 lakeTint=mix(vec3(.003,.107,.176),vec3(.018,.369,.605),shallows);
 #ifdef PLAZA_BASIN
 vec2 tile=abs(fract(p*1.8)-.5);
 float joints=smoothstep(.44,.49,max(tile.x,tile.y));
 float caustic=sin(11.*p.x+wave)*sin(7.*p.y-wave);
 lakeTint=mix(vec3(.036,.29,.32),vec3(.12,.56,.65),shallows)
   * (1.+(.08*caustic-.12*joints)*(1.-smoothstep(.02,.14,footprint)));
 #endif
 #ifdef PLAZA_BASIN
 const float absorption=.73;
 #else
 const float absorption=.89;
 #endif
 outgoingLight=mix(mix(outgoingLight,lakeTint,absorption)*(1.+wave*.045),vec3(.46,.69,.79),clamp(f+wave*.025,0.,.88));
 #include <opaque_fragment>`,
          );
      };
    }
    if (o.material.name === "486578") {
      o.material.color.setHex(0x375365);
      o.material.roughness = 0.25;
      reflectSky(o.material);
    }
  });
}
