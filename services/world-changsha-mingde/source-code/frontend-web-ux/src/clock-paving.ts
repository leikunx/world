import { MeshPhongMaterial, Vector3, Vector4 } from "three";
import { clockCase } from "./clock-case-plan";
import { clockGallery as g, galleryLevel } from "./clock-gallery-plan";

const { supports, leg, foot, lid } = clockCase;
const legFace = new Vector3(leg.x + leg.depth / 2, leg.height / 2, leg.width / 2);
const footFace = new Vector3(foot.x + foot.depth / 2, foot.height / 2, foot.width / 2);
const lowerRim = new Vector4(
  lid.x - (Math.sin(lid.tilt) * lid.height) / 2,
  lid.y - (Math.cos(lid.tilt) * lid.height) / 2,
  (-Math.sin(lid.tilt) * lid.depth) / 2,
  lid.width / 2,
);
const supportCenters = new Vector4(...supports).negate();

// c039feb9c93c and 415fd2f5f3ec show a fine seam between successive dark
// bands. Locate the pattern on the deck in metres, with a square of pale
// stone at each crossing. Pitch and width are estimated from the photos.
// Offsets from wallX and axis, tile pitch, inlay half width.
const pavingLayout = new Vector4(3.36, 0, 0.73, 0.055);
const pavingPattern = `
  uniform vec4 clockPavingLayout;

  vec2 pavingLine(vec2 distanceToCenter, float halfWidth, vec2 footprint) {
    vec2 nearEdge=clamp((distanceToCenter+halfWidth)/footprint+.5,0.,1.);
    vec2 farEdge=clamp((distanceToCenter-halfWidth)/footprint+.5,0.,1.);
    return nearEdge-farEdge;
  }
`;

const cabinetProjection = `
  uniform vec3 cabinetLeg, cabinetFoot;
  uniform vec4 cabinetRim, cabinetSupports;
  uniform float cabinetDaylight;

  float cabinetMask(vec2 offset, vec2 halfSize, float blur) {
    vec2 edge=abs(offset)-halfSize;
    return 1.-smoothstep(-blur,blur,max(edge.x,edge.y));
  }

  vec2 cabinetHit(vec3 point, vec3 ray, float front) {
    return point.yz+ray.yz*((front-point.x)/ray.x);
  }

  float cabinetSupport(vec3 point, vec3 ray, vec3 face, float blur) {
    vec2 hit=cabinetHit(point,ray,face.x);
    vec4 distances=abs(hit.y-cabinetSupports);
    float lateral=min(min(distances.x,distances.y),min(distances.z,distances.w));
    return step(face.x,point.x)*cabinetMask(vec2(hit.x-face.y,lateral),face.yz,blur);
  }
`;

// A small planar approximation for the polished floor. Reflect the view
// ray into the openings and the display case, with a broad falloff, using
// their real scene positions. It needs neither an extra camera nor a texture.
export function polishedPaving() {
  const floor = new MeshPhongMaterial({ specular: 0x806b51, shininess: 45 });
  floor.name = "clock-floor";
  floor.customProgramCacheKey = () => "clock-floor";
  const cabinetDaylight = { value: 1 };
  floor.onBeforeRender = (_renderer, scene) => {
    cabinetDaylight.value = scene.userData.dusk ? 0.3 : 1;
  };
  floor.onBeforeCompile = (shader) => {
    shader.uniforms.clockPavingLayout = { value: pavingLayout };
    shader.uniforms.cabinetDaylight = cabinetDaylight;
    shader.uniforms.cabinetLeg = { value: legFace };
    shader.uniforms.cabinetFoot = { value: footFace };
    shader.uniforms.cabinetRim = { value: lowerRim };
    shader.uniforms.cabinetSupports = { value: supportCenters };
    shader.vertexShader =
      "varying vec3 vGallery;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `vec4 floorPosition=vec4(transformed,1.);
       #ifdef USE_INSTANCING
         floorPosition=instanceMatrix*floorPosition;
       #endif
       vGallery=(modelMatrix*floorPosition).xyz;
       #include <project_vertex>`,
      );
    shader.fragmentShader =
      "varying vec3 vGallery;\n" +
      pavingPattern +
      cabinetProjection +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `vec3 point=vGallery-vec3(${g.wallX},${galleryLevel},${g.axis}.0);
       vec3 ray=isOrthographic
         ? transformDirectionByInverseViewMatrix(vec3(0.,0.,-1.),viewMatrix)
         : normalize(vGallery-cameraPosition);
       ray.y=-ray.y;
       vec2 tile=(point.xz-clockPavingLayout.xy)/clockPavingLayout.z;
       vec2 footprint=max(fwidth(point.xz),vec2(.001));
       vec2 jointDistance=abs(fract(tile+.5)-.5)*clockPavingLayout.z;
       vec2 bandDistance=abs(fract(tile*.5+.5)-.5)*(2.*clockPavingLayout.z);
       vec2 joints=pavingLine(jointDistance,.004,footprint);
       vec2 bands=pavingLine(bandDistance,clockPavingLayout.w,footprint);
       float slab=1.-step(.002,abs(point.y));
       float inlay=slab*step(.14,point.x);
       float grout=slab*max(joints.x,joints.y);
       float square=inlay*bands.x*bands.y;
       float stripe=inlay*(bands.x+bands.y)-square;
       vec3 polished=mix(outgoingLight,vec3(.145,.092,.064),.25*grout);
       polished=mix(polished,outgoingLight*vec3(.20,.49,.52),stripe);
       polished=mix(polished,vec3(.54,.454,.38),square*.8);

       // Positive Z faces the bright open arcade. On the other side the
       // dark window frames break up the cooler reflection.
       float edge=(3.43-sign(ray.z)*point.z)/max(.001,abs(ray.z));
       vec2 windowPoint=point.xy+ray.xy*edge;
       float glow=smoothstep(.63,1.12,windowPoint.y)*(1.-smoothstep(2.7,3.3,windowPoint.y))*
         smoothstep(.2,.58,windowPoint.x)*(1.-smoothstep(4.15,4.78,windowPoint.x));
       float frame=smoothstep(.02,.13,abs(fract(windowPoint.x/.92+.5)-.5));
       vec3 daylight=mix(vec3(.33,.43,.48)*(.42+.58*frame),vec3(.84,.77,.64),step(0.,ray.z));
       float sheen=.11+.32*pow(1.-clamp(ray.y,0.,1.),2.);
       vec3 castLight=glow*daylight*sheen;
       outgoingLight=polished+castLight*(1.-.76*smoothstep(.003,.023,emissive.r));

       // The light wall shows between the wooden supports. The low edge of
       // the tilted case and its dark feet cover it in the reflected view.
       if (ray.x<-.015 && ray.y>0. && point.x>.14 && abs(point.y)<.002) {
         vec3 casePoint=point+vec3(0.,0.,${g.axis - g.wallZ});
         float travel=max(0.,(casePoint.x-cabinetLeg.x)/-ray.x);
         float blur=min(.16,.028+.035*travel);
         vec2 backing=cabinetHit(casePoint,ray,.14)-vec2(cabinetLeg.y,0.);
         float plaster=cabinetMask(backing,vec2(cabinetLeg.y,${g.wallWidth / 2}),blur);
         float wood=cabinetSupport(casePoint,ray,cabinetLeg,blur);
         float foot=cabinetSupport(casePoint,ray,cabinetFoot,blur);
         vec2 rimHit=cabinetHit(casePoint,ray,cabinetRim.x)-vec2(cabinetRim.y,0.);
         float rim=step(cabinetRim.x,casePoint.x)*cabinetMask(rimHit,cabinetRim.zw,blur);
         vec4 cabinet=vec4(.221,.185,.152,1.)*plaster;
         cabinet=mix(cabinet,vec4(.217,.074,.035,1.),wood);
         cabinet=mix(cabinet,vec4(.132,.041,.021,1.),rim);
         cabinet=mix(cabinet,vec4(.021,.013,.009,1.),foot);
         float polish=(.17+sheen)*cabinetDaylight;
         outgoingLight=outgoingLight*(1.-polish*cabinet.a)+polish*cabinet.rgb;
       }
       #include <opaque_fragment>`,
      );
  };
  return floor;
}
