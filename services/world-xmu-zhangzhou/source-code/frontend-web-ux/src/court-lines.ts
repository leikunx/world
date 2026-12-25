import * as T from "three";
import { pickle } from "./sports-sites";
import type { Light } from "./daylight";

export type Stamp = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  yaw?: number;
  pitch?: number;
};

export type Linework =
  | "start"
  | "tennis"
  | "blue-tennis"
  | "hall-tennis"
  | "pickleball"
  | "south"
  | "cement"
  | "trackside"
  | "basket"
  | "volley"
  | "futsal"
  | "rope"
  | "net"
  | "backboard"
  | "mesh";
const sides = [-1, 1] as const;
// Coordinates are in court metres. The texture includes the narrow out-of-play margin.
function draw(ctx: CanvasRenderingContext2D, kind: Linework, w: number, h: number) {
  if (kind === "backboard") {
    // 084. The shooter's square and the pale edge are opaque, but
    // the trees and sky remain visible through the rest of the plate.
    ctx.scale(w / 1.8, h / 1.08);
    const pane = ctx.createLinearGradient(0, 0, 0.72, 1.08);
    pane.addColorStop(0, "rgba(209,239,242,.34)");
    pane.addColorStop(1, "rgba(117,181,182,.17)");
    ctx.fillStyle = pane;
    ctx.fillRect(0, 0, 1.8, 1.08);
    ctx.lineWidth = 0.044;
    ctx.strokeStyle = "#f9f9ed";
    ctx.strokeRect(0.026, 0.026, 1.748, 1.028);
    ctx.strokeRect(0.605, 0.494, 0.59, 0.45);
    return;
  }
  if (kind === "start") {
    ctx.font = "900 79px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f9f6ea";
    for (let i = 0; i < 6; i++) ctx.fillText(String(i + 1), ((i + 0.5) * w) / 6, h / 2, w / 9);
    return;
  }
  const line = (x: number, z: number, a: number, b: number) => {
    ctx.beginPath();
    ctx.moveTo(x, z);
    ctx.lineTo(a, b);
    ctx.stroke();
  };
  const arc = (x: number, z: number, r: number, a = 0, b = Math.PI * 2) => {
    ctx.beginPath();
    ctx.arc(x, z, r, a, b);
    ctx.stroke();
  };
  const fill = (x: number, z: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, z, w, h);
  };
  if (kind === "net" || kind === "mesh" || kind === "rope") {
    const wire = kind === "mesh";
    ctx.lineWidth = wire ? 2.05 : 2.5;
    ctx.strokeStyle = wire ? "#256254" : kind === "rope" ? "#486151" : "#fbfbea";
    if (wire) {
      for (let u = -h; u < w; u += 16) {
        line(u, 0, u + h, h);
        line(u, h, u + h, 0);
      }
    } else {
      for (let i = 0; i <= w; i += kind === "rope" ? 5 : 10) line(i, 0, i, h);
      for (let i = 0; i <= h; i += kind === "rope" ? 18 : 14) line(0, i, w, i);
    }
    return;
  }
  ctx.translate(w / 2, h / 2);
  if (kind === "pickleball") {
    // 44 x 20 feet, with a seven-foot non-volley zone either side.
    // These are nominal rules dimensions, not surveyed lengths.
    ctx.scale(w / pickle.length, h / pickle.width);
    const end = 6.7056,
      side = 3.048,
      kitchen = 2.1336;
    fill(-11, -5, 22, 10, "#36ade6");
    fill(-end, -side, 2 * end, 2 * side, "#145399");
    fill(-kitchen, -side, 2 * kitchen, 2 * side, "#65c3e4");
    ctx.strokeStyle = "#e2f5f6";
    ctx.lineWidth = 0.056;
    ctx.strokeRect(-end, -side, 2 * end, 2 * side);
    for (const s of sides) {
      line(s * kitchen, -side, s * kitchen, side);
      line(s * kitchen, 0, s * end, 0);
    }
    return;
  }
  const tennis = kind === "tennis" || kind === "blue-tennis" || kind === "hall-tennis",
    volley = kind === "volley",
    futsal = kind === "futsal",
    south = kind === "south",
    hard = kind === "cement",
    coloured = south || kind === "basket" || kind === "trackside";
  const length = tennis ? 11.885 : volley ? 9 : futsal ? 12.5 : 14;
  const width = tennis ? 5.485 : volley ? 4.5 : futsal ? 8.5 : 7.5;
  ctx.scale(
    w / (tennis ? 33 : volley ? 22 : futsal ? 29 : 30.6),
    h / (tennis ? 16.8 : volley ? 13 : futsal ? 21 : 15.7),
  );
  ctx.strokeStyle = "#f7f4e6";
  ctx.lineWidth = 0.078;
  const apron = kind === "hall-tennis" ? "#21487d" : kind === "blue-tennis" ? "#39a9db" : "#76ae80";
  fill(-32, -16, 64, 32, tennis ? apron : futsal ? "#679b39" : hard ? "#867264" : "#b44c45");
  fill(
    -length,
    -width,
    2 * length,
    2 * width,
    tennis
      ? kind === "hall-tennis"
        ? "#398bbd"
        : kind === "blue-tennis"
          ? "#244e8d"
          : "#4074b2"
      : volley
        ? "#31887d"
        : futsal
          ? "#70a33c"
          : south
            ? "#479874"
            : hard
              ? "#89796a"
              : kind === "trackside"
                ? "#489476"
                : "#358371",
  );
  // EW49-06: the sixteen courts beyond the central footpath are
  // jointed grey slabs. Only the eight beside the small pitches
  // have the red apron and blue free-throw lanes (EW49-07, EW75-24).
  if (hard) {
    ctx.save();
    ctx.strokeStyle = "rgba(76,72,61,.36)";
    ctx.lineWidth = 0.044;
    for (let i = -3; i <= 3; i++) line(i * 4, -8.3, i * 4, 8.3);
    for (let i = -1; i <= 1; i++) line(-15.4, i * 4, 15.4, i * 4);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 4; j++) {
        fill(
          -16 + i * 4,
          -8 + j * 4,
          4,
          4,
          (i * 17 + j * 19) % 7 < 3 ? "rgba(240,222,177,.061)" : "rgba(96,87,75,.041)",
        );
      }
    ctx.restore();
  }
  const disk = (x: number, y: number, r: number, col: string) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
  };
  if (tennis) {
    ctx.strokeRect(-length, -4.115, 2 * length, 8.23);
    ctx.strokeRect(-6.4, -4.115, 12.8, 8.23);
    line(-6.4, 0, 6.4, 0);
  } else if (volley) {
    for (const s of sides) line(3 * s, -width, 3 * s, width);
  } else if (futsal) {
    for (let i = -4; i < 4; i += 2)
      fill(i * 3.125, -width, 3.125, 2 * width, "rgba(176,199,100,.08)");
    for (const s of sides) {
      line(s * 6.5, -1.5, s * 6.5, 1.5);
      for (const k of sides) {
        ctx.save();
        ctx.scale(s, k);
        arc(length, 1.5, 6, Math.PI / 2, Math.PI);
        arc(length, width, 0.25, Math.PI, 1.5 * Math.PI);
        ctx.restore();
      }
      arc(6.5 * s, 0, 0.09);
      arc(2.5 * s, 0, 0.09);
    }
    arc(0, 0, 3);
  } else {
    for (const s of sides) {
      if (coloured) {
        disk(s * (length - 5.8), 0, 1.8, "#b24c41");
        fill(
          s * length,
          -2.45,
          -s * 5.8,
          4.9,
          south || kind === "trackside" ? "#75a6c1" : "#2854a0",
        );
      }
      ctx.strokeRect(s * length, -2.45, -s * 5.8, 4.9);
      arc(s * (length - 5.8), 0, 1.8);
      const x = length - 1.575,
        a = Math.asin(6.6 / 6.75);
      ctx.save();
      ctx.scale(s, 1);
      arc(x, 0, 6.75, Math.PI - a, Math.PI + a);
      arc(x, 0, 1.25, Math.PI / 2, Math.PI * 1.5);
      for (const k of sides) line(length, 6.6 * k, x - Math.cos(a) * 6.75, 6.6 * k);
      ctx.restore();
    }
    if (coloured) disk(0, 0, 1.8, "#b24c41");
    arc(0, 0, 1.8);
  }
  ctx.strokeRect(-length, -width, 2 * length, 2 * width);
  line(0, -width, 0, width);
}

export function paintSurface(root: T.Group, items: Stamp[], kind: Linework, light?: Light) {
  if (!items.length) return;
  const wire = kind === "mesh";
  const ground = kind !== "backboard" && kind !== "rope" && kind !== "net" && !wire;
  const canvas = document.createElement("canvas");
  const w = (canvas.width = kind === "start" || kind === "pickleball" ? 512 : ground ? 1024 : 512),
    h = (canvas.height = kind === "start" ? 128 : w / 2);
  draw(canvas.getContext("2d")!, kind, w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new T.MeshLambertMaterial({
    map,
    side: ground ? T.FrontSide : T.DoubleSide,
    transparent: !ground,
    depthWrite: ground,
    alphaTest: kind === "start" ? 0.35 : ground ? 0 : 0.075,
    polygonOffset: ground,
    polygonOffsetFactor: ground ? -1 : 0,
    polygonOffsetUnits: ground ? -1 : 0,
  });
  if (light && ground) {
    // The court markings are full opaque surfaces just above the raster.
    // They must receive the same falloff as the adjacent paths.
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { lamps: light.lamps, night: light.night });
      s.vertexShader =
        "varying vec2 courtUV;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `
       #include <begin_vertex>
       courtUV=((instanceMatrix*vec4(position,1.)).xz+vec2(1536.,1152.))/vec2(3072.,1536.);
      `,
        );
      s.fragmentShader =
        "varying vec2 courtUV;uniform sampler2D lamps;uniform float night;\n" +
        s.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
        if(night>0.)outgoingLight+=diffuseColor.rgb*night*texture2D(lamps,courtUV).r*vec3(.93,.538,.228);
        #include <opaque_fragment>
      `,
        );
    };
  }
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(), material, items.length);
  const t = new T.Object3D();
  items.forEach((s, i) => {
    t.position.set(s.x, s.y, s.z);
    t.scale.set(s.w, s.h, 1);
    t.rotation.set(s.pitch ?? 0, s.yaw ?? 0, 0, "YXZ");
    t.updateMatrix();
    mesh.setMatrixAt(i, t.matrix);
  });
  // Draw the pane after the masked wire net behind it.
  if (kind === "backboard") {
    material.forceSinglePass = true;
    mesh.renderOrder = 1;
  }
  mesh.name = kind;
  mesh.receiveShadow = true;
  root.add(mesh);
}
