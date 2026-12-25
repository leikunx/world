import type { MeshStandardMaterial } from "three";
export function reflectSky(material: MeshStandardMaterial) {
  // V4 glazing. Use the live hemisphere so dusk and the white model
  // need no reflection texture or additional scene render.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `#if NUM_HEMI_LIGHTS > 0
        vec3 eyeDir = isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
        vec3 ray = reflect(-eyeDir, normal);
        float altitude = dot(ray, hemisphereLights[0].direction);
        vec3 sky = hemisphereLights[0].skyColor *
          mix(vec3(.60,.77,.88), vec3(.14,.39,.73), smoothstep(.0,.72,altitude));
        vec3 ground = hemisphereLights[0].groundColor * vec3(.055,.085,.07);
        vec3 environmentLight = mix(ground,sky,smoothstep(-.055,.105,altitude));
        float facing = clamp(dot(normal,eyeDir),.0,1.);
        float reflectance = .17 + .72 * pow(1.-facing,5.);
        #ifdef USE_COLOR
          // Reduce open-sky reflection under the eave and behind low foliage.
          reflectance *= smoothstep(.015,.24,vColor.b);
        #endif
        outgoingLight = mix(outgoingLight,environmentLight,reflectance);
      #endif
      #include <opaque_fragment>`,
    );
  };
  material.needsUpdate = true;
  return material;
}
