import { MeshBasicMaterial, MeshPhongMaterial, Vector2, Vector4 } from "three";
import { diningFloor, diningCeiling, diningRooms, counterFront } from "./dining-plan";
import type { Facade } from "./kit";

const lamp = { bottom: diningCeiling - 0.17, width: 1.56, depth: 0.36 };
const feather = 0.37;
const room = diningRooms[0];
const [cx, cz] = room.frame;

// Intersect the ray to the virtual image of each luminaire with the tile.
// One instanced batch, no second camera, render target or per-frame JS.
export function studentLights(f: Facade) {
  const reflection = new MeshBasicMaterial({
    color: 0xfff9e7,
    opacity: 0.32,
    transparent: true,
    depthWrite: false,
  });
  reflection.name = "mark";
  reflection.customProgramCacheKey = () => "dining-light-reflections";
  reflection.onBeforeCompile = (shader) => {
    const varying = "varying vec2 vTile; varying vec2 vDistance;\n";
    shader.uniforms.floorLimits = {
      value: new Vector4(cx - room.half + 0.4, cz, cx + room.half - 0.4, cz - counterFront(room)),
    };
    shader.uniforms.halfLight = { value: new Vector2(lamp.width / 2, lamp.depth / 2) };
    shader.uniforms.edgeWidth = { value: feather };
    shader.uniforms.lightHeight = { value: lamp.bottom - diningFloor };
    const size = "uniform vec2 halfLight; uniform float edgeWidth;\n";
    shader.vertexShader =
      varying +
      size +
      "uniform float lightHeight;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
        vec4 tile = modelMatrix * instanceMatrix * vec4(transformed,1.);
        float eye = max(0.,cameraPosition.y - tile.y);
        float ratio = eye / (eye + lightHeight);
        tile.xz = mix(cameraPosition.xz, tile.xz, ratio);
        vTile = tile.xz;
        vDistance = position.xz * 2. * (halfLight + edgeWidth);
        vec4 mvPosition = viewMatrix * tile;
        gl_Position = projectionMatrix * mvPosition;
        `,
      );
    shader.fragmentShader =
      varying +
      size +
      "uniform vec4 floorLimits;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      if (any(lessThan(vTile, floorLimits.xy)) || any(greaterThan(vTile, floorLimits.zw))) discard;
      vec2 gap = abs(vDistance) - halfLight;
      float border = length(max(gap,vec2(0.))) + min(max(gap.x,gap.y),0.);
      diffuseColor.a *= 1. - smoothstep(-.19,edgeWidth,border);
      #include <opaque_fragment>
      `,
      );
  };
  return (x: number, z: number) => {
    f("block", 0xb6b3aa, x, diningCeiling - 0.16, z, 1.65, 0.16, 0.43);
    f("block", 0xfff9db, x, lamp.bottom, z, lamp.width, 0.023, lamp.depth, "lantern");
    f(
      "panel",
      0xffffff,
      x,
      diningFloor + 0.001,
      z,
      lamp.width + feather * 2,
      0.002,
      lamp.depth + feather * 2,
      reflection,
    );
  };
}

export function counterSteel() {
  const metal = new MeshPhongMaterial({ specular: 0xcddadd, shininess: 41 });
  metal.name = "brushed steel";
  metal.customProgramCacheKey = () => "dining-steel";
  metal.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      vec3 eye = normalize(vViewPosition);
      vec3 ray = inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      float rim = pow(1.-clamp(dot(eye,normal),0.,1.),3.);
      float band = smoothstep(.01,.18,abs(ray.y)) * (1.-smoothstep(.18,.38,abs(ray.y)));
      outgoingLight += vec3(.86,.93,.99) * (.14*rim + .12*band);
      #include <opaque_fragment>
      `,
    );
  };
  return metal;
}

// View the ceiling in the serving glass. The two sets of four
// distances describe all 32 fixtures, including the wider centre aisle.
export function servingGlass() {
  const glass = new MeshPhongMaterial({
    specular: 0x9cafb3,
    shininess: 78,
    transparent: true,
    depthWrite: false,
    opacity: 0.19,
  });
  glass.name = "glass";
  glass.customProgramCacheKey = () => "serving-glass";
  glass.onBeforeCompile = (shader) => {
    shader.uniforms.lightColumns = { value: new Vector4(...room.columns) };
    shader.uniforms.lightRows = { value: new Vector4(...room.rows) };
    shader.uniforms.lightOrigin = { value: new Vector4(cx, cz, lamp.bottom, 0) };
    shader.uniforms.halfPanel = { value: new Vector2(lamp.width / 2, lamp.depth / 2) };
    shader.fragmentShader =
      `
      uniform vec4 lightColumns,lightRows,lightOrigin;
      uniform vec2 halfPanel;
      float closestLight(float p, vec4 centers) {
        vec4 d = abs(centers-p);
        return min(min(d.x,d.y),min(d.z,d.w));
      }
    ` +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 eye = normalize(vViewPosition);
      vec3 windowPoint = cameraPosition - inverseTransformDirection(eye,viewMatrix)*length(vViewPosition);
      vec3 ray = inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      float travel = (lightOrigin.z - windowPoint.y)/max(ray.y,0.001);
      vec2 relative = windowPoint.xz + ray.xz * travel - lightOrigin.xy;
      vec2 delta = vec2(closestLight(abs(relative.x),lightColumns),closestLight(-relative.y,lightRows))-halfPanel;
      float gap = max(delta.x,delta.y);
      float softness = min(.35,.06 + .5*fwidth(gap));
      float glint = (1.-smoothstep(-softness,softness,gap))*step(.01,ray.y);
      float rim = pow(1.-clamp(dot(eye,normal),0.,1.),4.);
      outgoingLight = mix(outgoingLight,vec3(.55,.65,.72),.23 + .46*rim);
      outgoingLight = mix(outgoingLight,vec3(1.,.99,.89),glint);
      diffuseColor.a += .41*rim + .43*glint;
      #include <opaque_fragment>
      `,
      );
  };
  return glass;
}
