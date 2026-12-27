import { prepareModules, whenWarm } from "../../shared/warm";
import * as T from "three";

export const daylight = {
  skyPhoto: { value: null as T.Texture | null },
  daylightMix: { value: 0 },
  sunsetSky: { value: false },
};

// Latitude/longitude of the bright spot in the CC0 sky, aligned with the key light.
export const surroundings = `
uniform sampler2D skyPhoto;
uniform float daylightMix;
uniform bool sunsetSky;
vec3 skyColor(vec3 ray,vec3 fallback) {
 if(daylightMix==0.) return fallback;
 float azimuth=atan(ray.z,ray.x)*.15915494;
 float altitude=asin(clamp(ray.y,0.,1.))*.63661977;
 if(sunsetSky) {
   // The source solar peak is at (2476,1000) in the 4096-wide
   // upper hemisphere. Match the winter light at 244°, 3.3° up.
   vec2 uv=vec2(fract(1.0323-azimuth),altitude*(.62+.38*altitude));
   vec3 raw=textureLod(skyPhoto,uv,0.).rgb;
   float luminance=dot(raw,vec3(.213,.715,.072));
   float edge=smoothstep(.08,.53,luminance);
   float band=1.-smoothstep(.03,.49,altitude);
   float west=smoothstep(-.38,.86,dot(ray.xz,vec2(-.899,.438)));
   float lit=band*west;
   vec3 cool=raw*vec3(.68,.79,1.11)+vec3(.014,.021,.034);
   vec3 warm=raw*vec3(1.38,.65,.48)+vec3(.118,.033,.041);
   warm+=vec3(.78,.168,.033)*edge;
   vec3 cloud=mix(cool,warm,lit*(.42+.58*smoothstep(.072,.32,luminance)));
   return mix(fallback,cloud,daylightMix*smoothstep(-.06,.034,ray.y));
 }
 vec3 source=textureLod(skyPhoto,vec2(fract(azimuth+.389),min(1.,altitude*1.19)),0.).rgb;
 source*=vec3(1.06,1.42,1.72);
 // Add blue skylight to the lower hemisphere without bleaching the clouds.
 source+=vec3(.012,.085,.163)*(1.-smoothstep(.3,.82,source.g))*(1.-.48*altitude);
 source=mix(vec3(.77,.831,.87),source,smoothstep(-.04,.16,ray.y));
 return mix(fallback,source,daylightMix);
}
`;

// Let the architectural model use the critical download path before optional atlases.
const pending: (() => void)[] = [];
let active = false;
export function streamFinishes() {
  active = true;
  for (const start of pending.splice(0)) start();
}
export function afterPlayable(start: () => void) {
  if (active) start();
  else pending.push(start);
}
export function streamTexture(name: string, apply: (texture: T.Texture) => void) {
  // A gate material can be retired before a metered connection improves
  // or while the district is sharing its image download.
  let paint: typeof apply | undefined = apply;
  let cancel: ReturnType<typeof whenWarm>;
  afterPlayable(() => {
    if (!paint) return;
    // The selected sunset fills both the sky and the water. Load its one
    // tile after play starts, independently of speculative material maps.
    const priority = name === "sunset" ? "auto" : "low";
    cancel = whenWarm(() => {
      prepareModules("images", priority);
      void import("../../shared/images")
        .then(({ textureImage }) =>
          textureImage("/assets/materials/" + name + "-v1.webp", priority),
        )
        .then((image) => {
          if (!paint) return;
          const map = new T.Texture(image);
          map.colorSpace = T.SRGBColorSpace;
          map.needsUpdate = true;
          paint(map);
          document.getElementById("world")?.dispatchEvent(new Event("textureloaded"));
          paint = undefined;
        })
        // The procedural sky and foliage remain usable on a failed download.
        .catch((error) => console.warn("材质载入失败", error));
    }, priority);
  });
  return () => {
    paint = undefined;
    cancel?.();
  };
}
// One sky sampler is shared by the dome and reflective materials. Only
// request the current lighting preset, after the first playable frame.
let cancelSky: (() => void) | undefined;
export function streamSky(sunset: boolean) {
  if (cancelSky && daylight.sunsetSky.value === sunset) return;
  cancelSky?.();
  daylight.sunsetSky.value = sunset;
  daylight.daylightMix.value = 0;
  let frame = 0;
  const cancel = streamTexture(sunset ? "sunset" : "sky", (map) => {
    daylight.skyPhoto.value = map;
    const start = performance.now();
    const step = (time: number) => {
      daylight.daylightMix.value = T.MathUtils.clamp((time - start) / 610, 0, 1);
      if (daylight.daylightMix.value < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  });
  cancelSky = () => {
    cancel();
    cancelAnimationFrame(frame);
    daylight.skyPhoto.value?.dispose();
    daylight.skyPhoto.value = null;
  };
}
