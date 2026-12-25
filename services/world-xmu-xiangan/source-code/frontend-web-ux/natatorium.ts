import { reflectSky } from "./glazing";
﻿import * as T from "three";

const fasciaHeight = (u: number) => 20.75 - 1.16 * (u / 41) ** 2;
// YY-Z19 shows the roof turning down beyond the glazed field. The
// outer return is estimated from the source 5m camber. Keep the measured
// entrance lip and the entire skylight field on their shallow profile.
function vaultHeight(u: number, v = 0) {
  const edge = Math.max(0, (Math.abs(u) - 28.5) / 12.5);
  const fade = T.MathUtils.smoothstep(v, 55, 68);
  return fasciaHeight(u) - 3.84 * edge * edge * (2 - edge) * (1 - fade);
}
export const poolRoofRise = (u: number) => vaultHeight(u) - (19 - 5 * (u / 41) ** 2);
const adjustedFrames = new WeakSet<T.BufferGeometry>();

export function poolGlassMaterial() {
  return reflectSky(new T.MeshStandardMaterial({
    name: "PoolGlazing", vertexColors: true, roughness: .22, metalness: .08,
  }));
}

export function isPoolGlass(tint: string) {
  return tint === "273d47" || tint === "486d7a" || tint === "243740";
}

// XQFG-6 shows a cool sky reflection below a dark overhang. Estimate
// a vertical light gradient in linear space while retaining the GLB bars.
export function poolGlazing(g:T.BufferGeometry, tint:string) {
  const p=g.attributes.position;
  g.computeBoundingBox();
  const {min,max}=g.boundingBox!;
  const colors=new Float32Array(3*p.count);
  const high=tint==="273d47";
  const door = tint === "243740";
  const base=new T.Color(high ? 0x83acd5 : door ? 0x192020 : 0x192422);
  const top=new T.Color(high ? 0x1a252c : door ? 0x46504e : 0x90a9b9);
  const value=new T.Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i);
    const level=(y-min.y)/(max.y-min.y);
    const pane=Math.floor((x-min.x)/(high ? 1.1 : door ? .31 : 1.24));
    const light = high ? T.MathUtils.smoothstep(level,.39,.56)
      : T.MathUtils.smoothstep(level,.20+.035*Math.sin(pane*2.6),.54);
    value.copy(base).lerp(top,light).multiplyScalar(.95+.065*Math.sin(pane*4.3));
    value.toArray(colors,3*i);
  }
  g.setAttribute("color",new T.BufferAttribute(colors,3));
  return g;
}

// XA 383143. The two vaults share their west wall and have a recessed east joint.
export function natatorium(
  x: number,
  z: number,
  add: (g: T.BufferGeometry, color: string) => void,
) {
  function box(u: number, v: number, w: number, d: number, y: number, h: number, c: string) {
    const cols = c === "273d47" ? 8 : c === "243740" ? 4 : c === "486d7a" ? Math.ceil(w/1.24) : 1;
    const rows = c === "273d47" ? 8 : isPoolGlass(c) ? 6 : 1;
    add(new T.BoxGeometry(w, h, d, cols, rows).translate(x + u, y + h / 2, z + v), c);
  }
  const stone = "e1ded6",
    glass = "486d7a",
    brick = "ad5746";
  // XQFG-6, estimated from the central fascia with the doorway camera fixed.
  // Blend the outer metal returns into the shallow south fascia.
  const height = vaultHeight;
  // Only the last 16 m change section. Share breakpoints across the
  // deck, wall and ribs instead of tessellating the straight span.
  const bend = [55,57,59,61,63,65,67,69];
  function panel(a: number, b: number, start: number, end: number, lift: number, color: string) {
    const rows = end > 70 ? bend.length + 1 : 1;
    const g = new T.PlaneGeometry(b - a, end - start, Math.ceil((b - a) / 2), rows).rotateX(
      -Math.PI / 2,
    );
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + (a + b) / 2;
      const row = Math.floor(i / (p.count / (rows+1)));
      const v = row === 0 ? start : row === rows ? end : bend[row-1];
      p.setXYZ(i, x + u, height(u,v) + lift, z + v);
    }
    g.computeVertexNormals();
    add(g, color);
  }
  for (const [start, end, bays] of [
    [-70, -25, 3],
    [-20, 70, 6],
  ]) {
    const mid = (start + end) / 2;
    box(0, mid, 78, end - start, 0, 13.8, brick);
    for (const side of [-1, 1]) {
      roofStrip(side * 38.9, .2, 13.8, 0, "999ca4");
    }
    box(0, mid, 79, end - start + 1, 0, 0.7, stone);
    panel(-41, 41, start - 1, end + 1, 0, "a3a6ae");
    function roofStrip(u:number, width:number, bottom:number | null, lift:number, color:string) {
      const rib = bottom === null;
      const length = end - start + (rib ? 2 : 0);
      const rows = end === 70 && Math.abs(u)>28.5 ? bend.length + 1 : 1;
      const g = new T.BoxGeometry(width,1,length,1,1,rows);
      const p = g.attributes.position;
      for (let i=0;i<p.count;i++) {
        const row = Math.round((p.getZ(i)/length+.5)*rows);
        const v = row===0 ? mid-length/2 : row===rows ? mid+length/2 : bend[row-1];
        p.setZ(i,v-mid);
        const top = height(u+p.getX(i),v);
        p.setY(i,p.getY(i)>0 ? top+lift : bottom ?? top-.035);
      }
      g.computeVertexNormals();
      add(g.translate(x+u,0,z+mid),color);
    }
    for (let u = -40; u < 41; u += 2) roofStrip(u,.09,null,.11,"c3c6ca");
    for (const edge of [start, end]) {
      // Share all 41 roof spans to avoid stair-stepped gaps at the gable.
      const gable = new T.BoxGeometry(82, 1, 0.45, 41);
      const vertices = gable.attributes.position;
      for (let i = 0; i < vertices.count; i++) {
        const u = vertices.getX(i);
        vertices.setY(i, vertices.getY(i) > 0 ? height(u,edge) : 13.75);
      }
      gable.computeVertexNormals();
      // Recess the south backing behind the glazing and the original mullions.
      add(gable.translate(x, 0, z + edge - (edge === 70 ? 0.15 : 0)), "999ca4");
      box(0, edge, 78, 0.7, 13.3, 0.48, stone);
    }
    for (let j = 0; j < bays; j++) {
      const v = start + 7.5 + j * 15;
      for (const s of [-1, 1]) {
        box(s * 39, v, 0.4, 4.2, 1, 12, glass);
        for (const k of [-2, 0, 2]) box(s * 39.3, v + k, 0.35, 0.24, 0, 13.7, stone);
        for (let k = 1; k < 6; k++) box(s * 39.3, v, 0.28, 4.2, k * 2.2, 0.14, stone);
        for (let k = 0; k < 6; k++) {
          const a = 1 + k * 4.6;
          // Each Sculta frame spans three panes. Close the 24 cm cavity
          // down to the roof, including the channels between the panes.
          const curb = new T.BoxGeometry(4.39, 1, 8.7, 3);
          const p = curb.attributes.position;
          for (let n = 0; n < p.count; n++) {
            const u = p.getX(n) + s * (a + 2.125);
            p.setXYZ(n, x + u, height(u) + (p.getY(n) > 0 ? 0.225 : -0.02), z + v + p.getZ(n));
          }
          curb.computeVertexNormals();
          add(curb, "394348");
          for (let l = -1; l <= 1; l++)
            panel(
              s > 0 ? a : -a - 4.25,
              s > 0 ? a + 4.25 : -a,
              v + l * 3 - 1.32,
              v + l * 3 + 1.32,
              0.24,
              s > 0 ? "75adbc" : "96d5de",
            );
        }
      }
    }
  }
  box(-21, -22.5, 36, 5, 0, 11, glass);
  // Rolled metal fascia, following the vault instead of a flat header.
  // Sweep the rounded lip and continuous soffit all the way back to the wall.
  const profile = [
    [70.1, -2.05],
    [71.81, -2.05],
    [71.99, -1.97],
    [72.08, -1.8],
    [72.08, -0.12],
    [72, 0.06],
    [71.82, 0.14],
    [70.9, 0.14],
    [70.9, -0.1],
    [70.1, -0.1],
  ];

  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const stride = profile.length;
  for (let i = 0; i <= 82; i++) {
    const u = i - 41;
    for (let j = 0; j < stride; j++) {
      const [v, dy] = profile[j];
      // Taper the deeper roll back to its original depth at the side walls.
      const taper = j < 4 ? 0.8 * (u / 41) ** 2 : 0;
      positions.push(x + u, fasciaHeight(u) + dy + taper, z + v);
      uv.push(i / 2, j / stride);
      if (i) {
        const k = i * stride + j,
          l = i * stride + ((j + 1) % stride);
        indices.push(k - stride, k, l, k - stride, l, l - stride);
      }
    }
  }
  for (const face of T.ShapeUtils.triangulateShape(
    profile.map(([v, y], j) => new T.Vector2(v, y + (j < 4 ? 0.8 : 0))),
    [],
  )) {
    const [a, b, c] = face;
    indices.push(a, b, c, 82 * stride + c, 82 * stride + b, 82 * stride + a);
  }
  const lip = new T.BufferGeometry();
  lip.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  lip.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  lip.setIndex(indices);
  lip.computeVertexNormals();
  add(lip, "d4d6d5");
  // XQFG-6: about 20 pixels between panel joints at ~25 pixels/metre.
  // Interpolate the actual swept vertices so the narrow strips follow the
  // tapered underside and the rounded front without floating at the edges.
  const lines: number[] = [];
  function jointPoint(u: number, j: number) {
    const col = Math.floor(u + 41);
    const offset = (col * stride + j) * 3;
    const t = u + 41 - col;
    const y = T.MathUtils.lerp(positions[offset + 1], positions[offset + 1 + stride * 3], t);
    const [dz, dy] = [[0, -1], [0.2, -1], [0.7, -0.7], [1, -0.2],
      [1, 0.2], [0.7, 0.7], [0.2, 1], [0, 1]][j];
    return [x + u, y + dy * 0.006, positions[offset + 2] + dz * 0.006];
  }
  for (let i = -51; i <= 51; i++) {
    const u = i * 0.8;
    for (let j = 0; j < 7; j++) {
      const a = jointPoint(u - 0.016, j), b = jointPoint(u + 0.016, j);
      const c = jointPoint(u - 0.016, j + 1), d = jointPoint(u + 0.016, j + 1);
      lines.push(...a, ...b, ...d, ...a, ...d, ...c);
    }
  }
  const rolledJoints = new T.BufferGeometry();
  rolledJoints.setAttribute("position", new T.Float32BufferAttribute(lines, 3));
  rolledJoints.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(lines.length / 3 * 2), 2));
  rolledJoints.computeVertexNormals();
  add(rolledJoints, "777c80");
  box(0, 70.48, 20, 0.45, 10, 1.82, "8e4137");
  // South entrance clerestory, estimated from the campus gallery frontal view.
  // XQFG-6 shows the window band at rows 97–105 in the 480px reference.
  // XQFG-6 at 960px: uninterrupted brick to x690, glazed slots
  // around x710 and x835. Positions estimated against the 18m door.
  for (const u of [20,31]) {
    box(u,70.22,3.5,.12,.7,14.2,"334956");
    for (const side of [-1,1])
      box(u+side*1.76,70.31,.09,.24,.7,14.2,"29363e");
    for (const y of [13.55,14.45])
      box(u,70.32,3.5,.12,y,.07,"29363e");
  }
  for (const [left,right] of [[-39,18.25],[21.75,29.25],[32.75,39]]) {
    const mid = (left+right)/2, span = right-left;
    box(mid,70.3,span,.6,14.34,.42,stone);
    box(mid,70.36,span+.22,.72,14.76,.12,"c4c0b6");
    box(mid,70.25,span,.5,13.75,.59,"c4c0b6");
    for(let u=left+1.3;u<right-.6;u+=11)
      box(u,70.52,.54,.06,13.84,.42,"918e85");
  }
  // Two small square windows west of the entrance.
  for (const u of [-17.6,-15.6]) {
    box(u,70.08,1.28,.16,7.55,1.28,"29363e");
    box(u,70.17,1.12,.04,7.63,1.12,"87a5b8");
  }
  for (let i = -3; i <= 3; i++) {
    box(i * 11, 70.19, 8, 0.06, 14.9, 1.3, "273d47");
    // XQFG-6: thin horizontal rail behind the seven Sculta bars.
    box(i * 11, 70.28, 8, 0.05, 15.66, 0.055, "394348");
    box(i * 11, 70.31, 8.1, 0.14, 16.2, 0.09, "5b6264");
    if (i < 3) {
      const u = i * 11 + 5.5;
      box(u, 70.24, 3, 0.36, 14.76, 1.64, "c4c0b6");
      box(u, 70.44, 0.58, 0.055, 15.34, 0.52, "918e85");
    }
  }
  for (const s of [-1, 1]) {
    box(0, s * 70, 18, 0.8, 0, 10, glass);
    // South curtain-wall bars already come from pool-facade.glb.
    if (s === 1) continue;
    for (let i = -4; i <= 4; i++) box(i * 2, s * 70.45, 0.18, 0.3, 0, 10, stone);
    for (const y of [3, 6, 9.8]) box(0, s * 70.5, 18, 0.3, y, 0.2, stone);
    for (const edge of [-1, 1]) box(edge * 9.5, s * 70.5, 1, 1.5, 0, 11, stone);
  }
  // XQFG-6 shows a shallow flight. The risers are estimated from the
  // existing 0.45 m Sculta pier base and 0.15 m forecourt surface.
  const landing = 0.45;
  box(0, 71.48, 18.4, 2.16, 0, landing, "bfc0bc");
  for (let i = 0; i < 2; i++)
    box(0, 72.76 + i * 0.4, 18.4, 0.4, 0, landing - (i + 1) * 0.1, "b3b4b1");
  // XQFG-6: stone slabs span roughly two curtain-wall bays.
  // Recess colour continues down the riser without altering walkFloor.
  const joints: number[] = [];
  for (let step = 0; step < 3; step++) {
    const front = z + 72.56 + step * 0.4;
    const depth = step === 0 ? 2.16 : 0.4;
    const top = landing - step * 0.1;
    for (let i = -3; i <= 3; i++) {
      const u = x + i * 2.48;
      const edge = [
        [top + 0.002, front - depth],
        [top + 0.002, front + 0.002],
        [top - 0.1, front + 0.002],
      ];
      for (let k = 0; k < 2; k++) {
        const a = [u - 0.007, ...edge[k]],
          b = [u + 0.007, ...edge[k]];
        const c = [u - 0.007, ...edge[k + 1]],
          d = [u + 0.007, ...edge[k + 1]];
        joints.push(...a, ...c, ...b, ...b, ...c, ...d);
      }
    }
  }
  const seams = new T.BufferGeometry();
  seams.setAttribute("position", new T.Float32BufferAttribute(joints, 3));
  seams.setAttribute(
    "uv",
    new T.Float32BufferAttribute(new Float32Array((joints.length / 3) * 2), 2),
  );
  seams.computeVertexNormals();
  add(seams, "777974");
  // XQFG-6 entrance crop, 450 px across 18 m. Dimensions estimated
  // from the 126 px central opening, four leaves and paired pulls.
  // XQFG-6 shows dark panels above the nine GLB joists and a front drip edge.
  for (let i = 0; i < 8; i++)
    box((i - 3.5) * 2.125, 72, 2.125, 3.48, 9.06, 0.055, "394348");
  for (let i = -4; i <= 4; i++)
    box(i * 2.125, 72, 0.075, 3.48, 9.115, 0.045, "737a7c");
  box(0, 73.74, 17.1, 0.09, 9.015, 0.115, "5b6264");
  for (const side of [-1, 1]) {
    // XQFG-6: horizontal stone joints at roughly 20 px per 27 px/m.
    // Wrap three exposed faces of each 1.05 x 0.80 m Sculta pier.
    for (let course = 1; course <= 9; course++) {
      const y = landing + 0.85 + course * 0.74;
      box(side * 3.6, 70.86, 1.062, 0.812, y, 0.018, "858783");
    }
    box(side * 3.6, 70.88, 1.25, 0.95, landing, 0.22, "c6c8ca");
    box(side * 9.03, 70.47, 0.12, 0.16, 0, 10, "29363e");
  }
  for (let i = 0; i < 4; i++) {
    const cx = (i - 1.5) * 1.25;
    box(cx, 70.6, 1.22, 0.09, landing, 3.55, "243740");
    // XQFG-6: dark inset perimeter and shadow of the inner transom.
    for (const side of [-1,1])
      box(cx + side*.55, 70.652, .038, .012, landing+.11, 3.29, "29363e");
    for (const y of [2.14,3.36])
      box(cx, 70.652, 1.1, .012, landing+y, .055, "29363e");
  }
  for (let i = -2; i <= 2; i++) box(i * 1.25, 70.68, 0.082, 0.12, landing, 3.61, "20282e");
  for (const y of [0.05, 3.52]) box(0, 70.68, 5.08, 0.13, landing + y, 0.09, "20282e");
  for (const center of [-1.25, 1.25]) {
    for (const side of [-1, 1]) {
      const u = center + 0.092 * side;
      // Each end cap belongs to one leaf. Leave the centre seam open.
      for (const y of [1.04,1.85])
        box(center + side*.056, 70.84, .072, .04, landing+y, .03, "a3a8ab");
      box(u, 70.84, 0.034, 0.04, landing + 1.04, 0.84, "cbd1d4");
      for (const y of [1.08, 1.8]) box(u, 70.74, 0.034, 0.2, landing + y, 0.032, "a3a8ab");
    }
  }
}

// XQFG-6 shows a centered entrance. The source detail assembly uses
// a separate origin ten metres west of the shell's glass opening.
export function fitPoolFacade(part: T.Object3D) {
  // The source GLB uses the original 19 m crown. Preserve each frame's
  // clearance over the shell without mutating shared source buffers.
  for (const name of ["Pool_Skylight_ribs", "Pool_Skylight_rails"]) {
    const mesh = part.getObjectByName(name) as T.Mesh;
    if (adjustedFrames.has(mesh.geometry)) continue;
    const g = mesh.geometry.clone();
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setY(i, p.getY(i) + poolRoofRise(x));
    }
    g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    mesh.geometry = g;
    adjustedFrames.add(g);
  }
  // The continuous rolled joints now follow the full calibrated profile.
  part.getObjectByName("Pool_Eave_ribs")!.visible = false;
  for (const key of ["Mullions", "Transoms", "Piers", "Pier_caps", "Truss", "Joists"]) {
    const mesh = part.getObjectByName("Pool_" + key)!;
    mesh.position.x = 10;
  }
  for (const key of ["Fin_mullions", "Sun_shades"]) {
    const mesh = part.getObjectByName("Pool_" + key)!;
    // Keep the two eastern assemblies. The third, at x=9, would
    // cover the entrance reveal. Never edit the shared GLB geometry.
    const panel = mesh as T.Mesh;
    if (!adjustedFrames.has(panel.geometry)) {
      const g = panel.geometry.clone();
      const position = g.attributes.position;
      const index = g.index!;
      const kept: number[] = [];
      for (let i=0;i<index.count;i+=3) {
        if (position.getX(index.getX(i)) < 15) continue;
        kept.push(index.getX(i),index.getX(i+1),index.getX(i+2));
      }
      g.setIndex(kept);
      const compact = g.toNonIndexed();
      g.dispose();
      panel.geometry = compact;
      adjustedFrames.add(compact);
    }
    mesh.position.x = 0;
  }
  // Map the source 14–15.8 m bars to the photo-calibrated glass.
  const bars = part.getObjectByName("Pool_Clerestory")!;
  bars.scale.y = 1.3 / 1.8;
  bars.position.y = 14.9 - 14 * bars.scale.y;
  if (typeof document === "undefined" || part.getObjectByName("PoolSign")) return;
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.font = 'bold 96px KaiTi, "Microsoft YaHei", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#edca82";
  [..."佘明培游泳馆"].forEach((ch, i) => ctx.fillText(ch, 112 + 160 * i, 66));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const sign = new T.Mesh(
    new T.PlaneGeometry(11.5, 1.35),
    new T.MeshStandardMaterial({ map, transparent: true, depthWrite: false }),
  );
  sign.name = "PoolSign";
  sign.position.set(0, 11.14, 70.76);
  part.add(sign);
}
