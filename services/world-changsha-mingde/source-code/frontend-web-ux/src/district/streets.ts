import { xinlian } from "./xinlian";
import { boxJunction, gateZ, zebraZ } from "../box-junction";
import { eastGateHatching, eastStreetPosts } from "../east-street";
import { aroundField } from "../field-plan";
import * as T from "three";
import { seeded, type Footprint, type Point } from "../site";
import { paint } from "../materials";
import { exterior } from "./facade";
import { addMarket } from "./market";
import { addNeighbourhoodSigns } from "./signs";
import { laterBend, originalPlan, revisedGround } from "../edition";
import { alongAvenue, streetCrown } from "./street-canopy";
import { lots, blocks, plants, spans, left, top, right, bottom, streetMap } from "./plan";

// Planar cutouts use the measured rings. Repeated solid pieces (kerbs,
// parapets, setbacks, planting, bridge decks) reuse the active Sculta kit.
export async function streets(
  slab: T.BufferGeometry,
  white: boolean,
  low: boolean,
  walk = false,
  sprout?: T.BufferGeometry,
  plaza?: T.Material,
  foliage?: { sprig: T.BufferGeometry; leaves: T.Material; bark: T.Material; shadow: T.Material },
  interleave?: () => Promise<number>,
) {
  // A turn at the east gate can be the first view of the street. Give
  // the current scene a frame between heavy batches and attach the
  // complete district and its collision map together. Initial routes
  // that already depend on the district build without these pauses.
  if (interleave) await interleave();
  const root = new T.Group(),
    vegetation = new T.Group();
  root.name = "明德周边 · 城市街区";
  vegetation.name = "街区植被";
  root.add(vegetation);
  const random = seeded(584);
  const tone = (warm: number, chalk: number) => (white ? chalk : warm);
  const finish = new T.MeshLambertMaterial();
  const transform = new T.Object3D();
  type Batch = {
    geometry: T.BufferGeometry;
    material: T.Material;
    parent: T.Group;
    colors: T.Color[];
    matrices: T.Matrix4[];
    shade: boolean;
  };
  const parts = new Map<string, Batch>();
  const unit = slab.clone();
  unit.center();
  unit.computeBoundingBox();
  const size = unit.boundingBox!.getSize(new T.Vector3());
  unit.scale(1 / size.x, 1 / size.y, 1 / size.z);
  addMarket(root, unit, white, walk, low, sprout);
  const leaf = new T.IcosahedronGeometry(0.51, 0);
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    a: number,
    tint: number,
    geo = unit,
    group = root,
    shade = false,
    material: T.Material = finish,
    tilt = 0,
  ) {
    const key = geo.uuid + group.id + Number(shade) + ":" + material.id;
    let batch = parts.get(key);
    if (!batch) {
      batch = { geometry: geo, material, parent: group, colors: [], matrices: [], shade };
      parts.set(key, batch);
    }
    transform.position.set(x, y + h * 0.5, z);
    transform.rotation.set(tilt, a, 0, "YXZ");
    transform.scale.set(w, h, d);
    transform.updateMatrix();
    batch.colors.push(new T.Color(tint));
    batch.matrices.push(transform.matrix.clone());
  }
  const planar = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const facades = white ? [planar] : [exterior(7), exterior(15), exterior(24)];
  for (const m of facades) {
    m.vertexColors = true;
    m.side = T.DoubleSide;
    if (m.map) {
      m.map.wrapS = m.map.wrapT = T.RepeatWrapping;
    }
  }
  type Faces = { pos: number[]; colors: number[]; uv: number[] };
  const surfaces = new Map<T.Material, Faces>();
  function face(material: T.Material, points: number[][], color: number, uv?: number[]) {
    if (!surfaces.has(material)) surfaces.set(material, { pos: [], colors: [], uv: [] });
    const f = surfaces.get(material)!,
      c = new T.Color(color);
    for (const i of points.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
      f.pos.push(...points[i]!);
      f.colors.push(c.r, c.g, c.b);
      f.uv.push(uv?.[i * 2] ?? 0, uv?.[i * 2 + 1] ?? 0);
    }
  }
  function cap(p: Footprint, y: number, color: number) {
    const points = p.map(([x, z]) => new T.Vector2(x, z));
    for (const ids of T.ShapeUtils.triangulateShape(points, [])) {
      face(
        planar,
        ids.map((i) => [p[i]![0], y, p[i]![1]]),
        color,
      );
    }
  }
  const width = right - left,
    depth = bottom - top;
  aroundField(left, top, right, bottom, (x, z, w, d) =>
    box(x, -6, z, w, 5.94, d, 0, tone(0xa7b68a, 0xd1dace)),
  );
  box(
    (left + right) / 2,
    -7,
    (top + bottom) / 2,
    width + 3,
    1.3,
    depth + 3,
    0,
    tone(0x9a8b76, 0xf0eae1),
  );
  // Layer the surveyed green and water areas after their surrounding parcels.
  for (const type of [false, true])
    for (const lot of lots) {
      const park = lot.kind === "park",
        water = lot.kind === "water";
      if (lot.kind === "building" || type !== (park || water)) continue;
      cap(
        lot.p,
        water ? -0.015 : park ? -0.028 : -0.046,
        water
          ? 0x74a7b2
          : park
            ? tone(0x839e63, 0xafc4b7)
            : lot.kind === "residential"
              ? tone(0xc0bba8, 0xe0dfd4)
              : tone(0xd1c4ad, 0xe4e3de),
      );
    }
  // Contact shadows for the outer districts are independent of the close-up
  // 3D shadow camera and never consume the resolution of the school.
  const shade = new T.MeshBasicMaterial({
    color: 0x465452,
    transparent: true,
    opacity: white ? 0.12 : 0.17,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const roofs = [0xbca896, 0xa1abae, 0xb39d8b, 0xb3b4a9, 0x939eaa];
  const palettes = [0xf4e7d7, 0xf0eee8, 0xd4d9df, 0xf3dfcf, 0xe8ddc6];
  if (interleave) await interleave();
  for (const b of blocks) {
    const { ring, h, x, z, w, d, angle } = b;
    const tint = tone(palettes[Math.floor(random() * palettes.length)]!, 0xedece6);
    const roof = tone(roofs[Math.floor(random() * roofs.length)]!, 0xfffdf6);
    const row = h > 57 ? 2 : h > 30 ? 1 : 0,
      floors = [7, 15, 24][row]!;
    const wall = facades[white ? 0 : row]!;
    cap(ring, h, roof);
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i]!,
        [bx, bz] = ring[(i + 1) % ring.length]!;
      const len = Math.hypot(bx - ax, bz - az);
      const u = Math.max(0.12, Math.round(len / 4.5) / 8),
        v = Math.round(h / 3.1) / floors;
      face(
        wall,
        [
          [ax, -0.06, az],
          [bx, -0.06, bz],
          [bx, h, bz],
          [ax, h, az],
        ],
        tint,
        [0, 0, u, 0, u, v, 0, v],
      );
      const dx = (white ? 0.38 : -0.4) * h,
        dz = -0.32 * h;
      if ((bx - ax) * dz - (bz - az) * dx < 0)
        face(
          shade,
          [
            [ax, 0.007, az],
            [bx, 0.007, bz],
            [bx + dx, 0.007, bz + dz],
            [ax + dx, 0.007, az + dz],
          ],
          0xffffff,
        );
      if (len > 4)
        box(
          (ax + bx) / 2,
          h - 0.46,
          (az + bz) / 2,
          len + 0.22,
          0.82,
          0.56,
          -Math.atan2(bz - az, bx - ax),
          tone(0xe2d9cb, 0xf9f8f1),
        );
    }
    if (w > 7 && d > 7 && !b.mapped) {
      box(x, h, z, w * 0.46, 1.38, d * 0.56, angle, tone(0xc3beb5, 0xefede7));
      box(x, h + 1.38, z, w * 0.49, 0.43, d * 0.6, angle, tone(0xe6dfcf, 0xf8f6ec));
      box(x, h + 1.81, z, 3, 0.73, 4, angle, tone(0x838888, 0xe4e2db));
      if (!white) {
        for (const side of [-1, 1]) {
          const k = d * 0.5 * side;
          box(
            x + Math.sin(angle) * k,
            -0.06,
            z + Math.cos(angle) * k,
            2.9,
            3.36,
            0.33,
            angle,
            0x505557,
          );
          box(
            x + Math.sin(angle) * k,
            3.3,
            z + Math.cos(angle) * k,
            5.4,
            0.37,
            3.2,
            angle,
            0xe4ddd1,
          );
        }
      }
    }
  }
  if (interleave) await interleave();
  for (const { a, b, x, z, length, angle, road, supports } of spans) {
    if (length < 0.1) continue;
    const { width: w, kind, raised } = road;
    const y = raised ? 8.5 : 0.06;
    const detail = walk || !low;
    const rail = kind === "rail",
      main = w >= 7;
    const southGateRoad = revisedGround && road.id === 903127065;
    const southCrossing = southGateRoad && a[0] === -30.5;
    const crossingAlong = 3.65 - length / 2;
    const crossingWidth = 3.55;
    function strip(
      offset: number,
      width: number,
      start: number,
      h: number,
      color: number,
      len = length + 0.5,
      along = 0,
      shadow = false,
    ) {
      const c = Math.cos(angle),
        s = Math.sin(angle);
      box(
        x + s * offset + c * along,
        start,
        z + c * offset - s * along,
        len,
        h,
        width,
        angle,
        color,
        unit,
        root,
        shadow,
      );
    }
    if (!raised) {
      strip(
        0,
        w + (main ? 7 : 2),
        -0.072,
        0.105,
        tone(rail ? 0x877f74 : 0xd4cfc2, 0xf5f4ef),
        length + 2,
      );
    }
    strip(
      0,
      w,
      raised ? 7 : -0.07,
      raised ? 1.5 : 0.13,
      tone(rail ? 0x6d685e : main ? 0x868783 : 0xa19d91, 0xb9bdb8),
      length + 1.8,
      0,
      !!raised,
    );
    if (raised) {
      for (const side of [-1, 1])
        strip((w / 2 - 0.1) * side, 0.42, y, 0.76, tone(0xd1c6b3, 0xe5e3dc));
      for (const along of supports)
        strip(0, 2.6, -0.08, 7.09, tone(0xb7b2a9, 0xcccac4), 2.1, along, true);
    }
    if (southCrossing) {
      // 24ba3fa3bc09 and eeb737c5ab4c show a turn at the gym-side end
      // of the entrance bars and an opening in the opposite tree strip.
      for (let i = 0; i < 13; i++)
        strip(-5.25 + 0.78 * i, 0.49, 0.074, 0.012, 0xe4e2d6, crossingWidth, crossingAlong);
      const sidewalk = tone(0xd4cfc2, 0xf5f4ef);
      strip(-7.525, 4.05, -0.057, 0.105, sidewalk, crossingWidth, crossingAlong);
      strip(-10.55, 2, -0.057, 0.105, sidewalk, 28, 2 - length / 2);
      const verge = tone(0xa7b68a, 0xd1dace);
      const westBed = crossingAlong + crossingWidth / 2;
      const eastBed = crossingAlong - crossingWidth / 2;
      const westEnd = 16 - length / 2;
      const eastEnd = -12 - length / 2;
      strip(-8.55, 2, -0.066, 0.11, verge, westEnd - westBed, (westEnd + westBed) / 2);
      strip(-8.55, 2, -0.066, 0.11, verge, eastBed - eastEnd, (eastBed + eastEnd) / 2);
    }
    const byGate = road.id === 186035992 || road.id === 389387467;
    if (!laterBend && byGate && a[1] > gateZ !== b[1] > gateZ) {
      const slope = (b[0] - a[0]) / (b[1] - a[1]);
      boxJunction(box, a[0] + (gateZ - a[1]) * slope, gateZ, Math.atan(slope), w / 2 - 1, 7, white);
    }
    if (!detail || length < 6) continue;
    if (rail) {
      for (const k of [-0.74, 0.74]) strip(k, 0.22, y, 0.13, 0xbfb9ac);
    } else if (main) {
      function marking(
        offset: number,
        width: number,
        start: number,
        h: number,
        color: number,
        len: number,
        along = 0,
      ) {
        let gapFrom: number;
        let gapTo: number;
        if (southCrossing) {
          const half = crossingWidth / 2 + 0.12;
          gapFrom = offset > 0 ? -length / 2 : crossingAlong - half;
          gapTo = crossingAlong + half;
        } else if (southGateRoad && b[0] === -30.5 && offset > 0) {
          // Keep the school-side edge clear of the entrance row as well.
          gapFrom = length / 2 - 4.9;
          gapTo = length / 2;
        } else {
          strip(offset, width, start, h, color, len, along);
          return;
        }
        const from = along - len / 2;
        const to = along + len / 2;
        if (from >= gapTo || to <= gapFrom) {
          strip(offset, width, start, h, color, len, along);
          return;
        }
        const before = Math.min(to, gapFrom);
        const after = Math.max(from, gapTo);
        if (before > from)
          strip(offset, width, start, h, color, before - from, (before + from) / 2);
        if (to > after) strip(offset, width, start, h, color, to - after, (to + after) / 2);
      }
      for (const k of [-1, 1])
        marking(k * (w * 0.5 - 0.43), 0.14, y + 0.013, 0.012, tone(0xe4dfce, 0xf5f4ee), length - 2);
      if (walk && !white) {
        for (let k = 4; k < length - 4; k += 9) {
          const at = z - Math.sin(angle) * (k - length / 2);
          if (byGate && at > gateZ - 10 && at < zebraZ + 5) continue;
          marking(0, 0.16, y + 0.009, 0.014, 0xf9f3da, 3.8, k - length / 2);
        }
      }
    }
  }
  xinlian(box, white, walk || !low);
  // Both entrance paths and the painted crossing join the measured streets.
  // In walkthrough mode the east gate apron in grounds.ts reaches x=159.5.
  // Meet it at the same level without overlapping it in high flight.
  if (walk) box(165.25, -0.06, -34, 11.5, 0.162, 15, 0, 0xd1d3d1, unit, root, false, plaza);
  else box(163, -0.06, -34, 16, 0.155, 15, 0, tone(0xe0d4bd, 0xf8f6ed));
  if (!revisedGround) box(-28, -0.06, 112, 8, 0.155, 10, -0.704, tone(0xe0d4bd, 0xf8f6ed));
  for (let j = -11; j <= 11; j++)
    box(186.7 + j * 1.19, 0.087, zebraZ, 0.62, 0.017, 5.7, 0, 0xf7f6ed);
  if (laterBend) {
    eastGateHatching(box, white);
    const post = new T.CylinderGeometry(0.5, 0.5, 1, 8);
    eastStreetPosts((x, y, z, d, h, tint) => box(x, y, z, d, h, d, 0, tint, post), white);
  }
  const bark = tone(0x715f4c, 0xb3aea4);
  const branch =
    foliage && !originalPlan ? new T.CylinderGeometry(0.23, 0.51, 1, 6, 1, true) : undefined;
  const contact = branch ? new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2) : undefined;
  if (interleave) await interleave();
  for (const { x, z, h, group } of plants) {
    const detailed = !originalPlan && (!!group || alongAvenue(x, z));
    if (detailed && branch && foliage && contact) {
      box(x, -0.1, z, 0.38, h * 0.58 + 0.1, 0.38, 0, bark, branch, vegetation, true, foliage.bark);
      box(x, -0.105, z, 0.58, 0.62, 0.58, 0, 0x524433, branch, vegetation, true, foliage.bark);
      // A small contact shadow anchors the roots beyond the sun shadow map.
      const shadeWidth = Math.min(h * 0.55, 5.5);
      box(
        x,
        x < -160 ? 0.103 : 0.039,
        z,
        shadeWidth,
        0.003,
        shadeWidth,
        0,
        0xffffff,
        contact,
        vegetation,
        false,
        foliage.shadow,
      );
    } else {
      box(x, -0.06, z, 0.35, h * 0.65, 0.35, 0, bark, unit, vegetation);
    }
    if (detailed) {
      const tint =
        group === "F1"
          ? [0x132920, 0x1b3024, 0x1c3025, 0x1b322a]
          : group === "F10"
            ? [0x193527, 0x233528, 0x1c372d, 0x2d4031]
            : [0x263f31, 0x364e37, 0x294632, 0x3c583e];
      // Do not shift the random stream of neighbouring rows.
      if (!group) {
        random();
        random();
      }
      const crown = streetCrown(x, z, h, group, blocks);
      for (const [i, { angle, cx: u, cz: v, y, dy, w, fork, size, sprays }] of crown.entries()) {
        const color = tone(tint[i % 4]!, 0x9bae9c);
        if (!foliage || !branch) {
          // White model and district atlas have no leaf material.
          box(u, y, v, w, dy, w * 0.96, angle, color, leaf, vegetation);
          continue;
        }
        const dx = u - x,
          dz = v - z,
          rise = y + dy * 0.41 - fork;
        const length = Math.hypot(dx, dz, rise);
        const diameter = Math.min(0.136, h * 0.014);
        // Each limb starts inside the live trunk and ends at a leaf cluster.
        // box() accepts the unrotated foot of the instance.
        box(
          (x + u) * 0.5,
          fork + (rise - length) * 0.5,
          (z + v) * 0.5,
          diameter,
          length,
          diameter,
          Math.atan2(dx, dz),
          bark,
          branch,
          vegetation,
          true,
          foliage.bark,
          Math.atan2(Math.hypot(dx, dz), rise),
        );
        const innerTint = new T.Color(color).multiplyScalar(1.28).getHex();
        for (let j = 0; j < 2; j++) {
          const breadth = size * (0.576 + j * 0.027);
          box(
            u,
            y + dy * 0.43 - breadth * 0.5,
            v,
            breadth,
            breadth * 0.96,
            0.38,
            angle + j * 2.02,
            innerTint,
            foliage.sprig,
            vegetation,
            true,
            foliage.leaves,
            j === 0 ? 0.92 : 0.45,
          );
        }
        const hue = new T.Color(color)
          .multiplyScalar((1.49 + i * 0.117) * (x < -84 ? 1.65 : 1))
          .getHex();
        for (let j = 0; j < (low ? 2 : 4); j++) {
          const a = angle + j * 1.91;
          const spread = sprays[j]!;
          box(
            u + Math.cos(a) * w * 0.215,
            y + (dy - spread) * 0.52,
            v + Math.sin(a) * w * 0.215,
            spread,
            spread,
            1,
            a,
            hue,
            foliage.sprig,
            vegetation,
            true,
            foliage.leaves,
            j === 0 || j === 2 ? -1.09 : -0.46,
          );
        }
      }
      continue;
    }
    box(
      x,
      h * 0.33,
      z,
      h * 0.75,
      h * 0.8,
      h * 0.76,
      random() * Math.PI,
      tone([0x63844d, 0x577544, 0x829d54, 0x637f54][Math.floor(random() * 4)]!, 0xa9bead),
      leaf,
      vegetation,
    );
  }
  if (interleave) await interleave();
  for (const [mat, faces] of surfaces) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(faces.pos, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(faces.colors, 3));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(faces.uv, 2));
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, mat);
    mesh.receiveShadow = mat !== shade;
    mesh.castShadow = walk && mat !== shade && mat !== planar;
    root.add(mesh);
  }
  for (const { geometry, material, parent, matrices, colors, shade } of parts.values()) {
    const mesh = new T.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, colors[i]!);
    });
    mesh.castShadow = shade;
    mesh.receiveShadow = parent !== vegetation;
    parent.add(mesh);
  }
  if (walk) {
    if (interleave) await interleave();
    addNeighbourhoodSigns(root, unit, low);
    // Sign positions are interpretive, road names come from the map.
    const seen = new Map<string, Point[]>();
    for (const { road, x, z, length, angle } of spans) {
      if (road.raised || !road.name || road.kind === "rail" || length < 62) continue;
      const points = seen.get(road.name) ?? [];
      if (points.some(([a, b]) => Math.hypot(a - x, b - z) < 360)) continue;
      const map = paint(512, 128, (ctx, w, h) => {
        ctx.fillStyle = "#266373";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#fdf8ee";
        ctx.lineWidth = 5;
        ctx.strokeRect(6, 6, w - 12, h - 12);
        ctx.font = "600 72px sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#fff";
        ctx.fillText(road.name, w / 2, 88, 450);
      });
      const sign = new T.Mesh(new T.PlaneGeometry(4, 1), new T.MeshLambertMaterial({ map }));
      const offset = road.width / 2 + 2;
      sign.position.set(x + Math.sin(angle) * offset, 3.25, z + Math.cos(angle) * offset);
      sign.rotation.y = angle + Math.PI;
      root.add(sign);
      const pole = new T.Mesh(unit, finish);
      pole.scale.set(0.12, 3, 0.12);
      pole.position.copy(sign.position);
      pole.position.y = 1.44;
      root.add(pole);
      points.push([x, z]);
      seen.set(road.name, points);
    }
  }
  return { root, vegetation, streetMap };
}
export type Streets = Awaited<ReturnType<typeof streets>>;
