import * as T from "three";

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
  | "tennis"
  | "south"
  | "basket"
  | "volley"
  | "futsal"
  | "rope"
  | "net"
  | "mesh";
const sides = [-1, 1] as const;
// Coordinates are in court metres. The texture includes the narrow out-of-play margin.
function draw(ctx: CanvasRenderingContext2D, kind: Linework, w: number, h: number) {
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
  const tennis = kind === "tennis",
    volley = kind === "volley",
    futsal = kind === "futsal",
    south = kind === "south";
  const length = tennis ? 11.885 : volley ? 9 : futsal ? 12.5 : 14;
  const width = tennis ? 5.485 : volley ? 4.5 : futsal ? 8.5 : 7.5;
  ctx.scale(
    w / (tennis ? 33 : volley ? 22 : futsal ? 29 : 30.6),
    h / (tennis ? 16.8 : volley ? 13 : futsal ? 21 : 15.7),
  );
  ctx.strokeStyle = "#f7f4e6";
  ctx.lineWidth = 0.078;
  fill(
    -32,
    -16,
    64,
    32,
    tennis ? "#347969" : futsal ? "#679b39" : south || volley ? "#a4403b" : "#416d72",
  );
  fill(
    -length,
    -width,
    2 * length,
    2 * width,
    tennis ? "#457e9e" : volley ? "#31887d" : futsal ? "#70a33c" : south ? "#525592" : "#39779b",
  );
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
      fill(s * length, -2.45, -s * 5.8, 4.9, south ? "#494f88" : "#338888");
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
    arc(0, 0, 1.8);
  }
  ctx.strokeRect(-length, -width, 2 * length, 2 * width);
  line(0, -width, 0, width);
}

export function paintSurface(root: T.Group, items: Stamp[], kind: Linework) {
  if (!items.length) return;
  const wire = kind === "mesh";
  const ground = kind !== "rope" && kind !== "net" && !wire;
  const canvas = document.createElement("canvas");
  const w = (canvas.width = ground ? 1024 : 512),
    h = (canvas.height = w / 2);
  draw(canvas.getContext("2d")!, kind, w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new T.MeshLambertMaterial({
    map,
    side: ground ? T.FrontSide : T.DoubleSide,
    transparent: !ground,
    depthWrite: ground,
    alphaTest: ground ? 0 : 0.075,
    polygonOffset: ground,
    polygonOffsetFactor: ground ? -1 : 0,
    polygonOffsetUnits: ground ? -1 : 0,
  });
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(), material, items.length);
  const t = new T.Object3D();
  items.forEach((s, i) => {
    t.position.set(s.x, s.y, s.z);
    t.scale.set(s.w, s.h, 1);
    t.rotation.set(s.pitch ?? 0, s.yaw ?? 0, 0, "YXZ");
    t.updateMatrix();
    mesh.setMatrixAt(i, t.matrix);
  });
  mesh.name = kind;
  mesh.receiveShadow = true;
  root.add(mesh);
}
