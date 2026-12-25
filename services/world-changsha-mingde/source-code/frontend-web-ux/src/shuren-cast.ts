// The casting is part of the walkable exhibition, loaded along with the
// display cases. Neither the initial plan nor the overview uses this pack.
import * as T from "three";
import { downloads } from "./download";
import { scultaSolids } from "./sculta-solids";
import { memorial, hallLevel } from "./shuren-plan";
import pack from "./assets/gallery-cast.glb?url&kit";

export async function installCast(root: T.Group) {
  const queue = downloads();
  const buffer = await queue.get(pack);
  try {
    const geometry = scultaSolids(buffer).get("gallery-cast");
    if (!geometry?.hasAttribute("color")) throw Error("木刻展廊坐像缺少铜色");
    const surface = new T.MeshPhongMaterial({
      vertexColors: true,
      specular: 0x9b8068,
      shininess: 32,
    });
    surface.name = "bronze";
    // The blue side window and warm light well are the two large sources
    // in this room. Their reflections move across the folds as the viewer
    // moves. The baked vertex colours include self-shadowing in the seams.
    const daylight = { value: 1 };
    surface.onBeforeRender = (_renderer, scene) => {
      daylight.value = scene.userData.dusk ? 0.25 : 1;
    };
    surface.onBeforeCompile = (shader) => {
      shader.uniforms.galleryLight = daylight;
      shader.fragmentShader =
        "uniform float galleryLight;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
          vec3 viewDir = normalize(vViewPosition);
          vec3 r=inverseTransformDirection(reflect(-viewDir,normal),viewMatrix);
          vec3 n=inverseTransformDirection(normal,viewMatrix);
          float east=pow(max(0.,dot(r,normalize(vec3(.84,.32,-.55)))),21.);
          float west=pow(max(0.,dot(r,normalize(vec3(-.72,.38,-.53)))),17.);
          float top=pow(max(0.,n.y),3.);
          float rim=pow(1.-max(0.,dot(normal,viewDir)),3.);
          vec3 sheen=vec3(.54,.37,.235)*east + vec3(.34,.36,.39)*west;
          float polished=smoothstep(.04,.195,diffuseColor.r);
          vec3 edge=vec3(.26,.206,.164)*(rim+.49*top);
          outgoingLight*=.63+.49*max(0.,n.x);
          outgoingLight+=galleryLight*polished*(sheen+edge);
          #include <opaque_fragment>
        `,
        );
    };
    const cast = new T.Mesh(geometry, surface);
    cast.name = "四箴堂 · 展廊坐像";
    cast.position.set(memorial.x, hallLevel, memorial.z);
    cast.rotation.y = Math.PI;
    cast.castShadow = cast.receiveShadow = true;
    root.add(cast);
  } catch (error) {
    queue.discard(pack);
    throw error;
  }
}
