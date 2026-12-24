import * as T from "three";
import { paint, decal } from "./materials";
import { type Builder, pi, facade } from "./kit";
import { seeded, type Point } from "./site";

import { exterior } from "./district/facade";

// Between distant buildings a tiled ground surface carries the minor lanes,
// paved courts and patches of shade. Keep it entirely outside the campus.
function blocks(b: Builder) {
  const r = seeded(71);
  const ground = decal(
    paint(512, 512, (p, w, h) => {
      p.fillStyle = "#858480";
      p.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 256)
        for (let y = 0; y < h; y += 256) {
          p.fillStyle = "#bab29f";
          p.fillRect(x + 6, y + 6, 244, 244);
          p.fillStyle = "#9da37c";
          p.fillRect(x + 10, y + 10, 236, 236);
          // Courtyard walks are deliberately narrower than the arterial roads.
          for (let k = 0; k < 4; k++) {
            const a = x + (k % 2) * 116 + 14,
              b = y + (k > 1 ? 116 : 0) + 14;
            p.fillStyle = r() > 0.4 ? "#c4b9aa" : "#ada797";
            p.fillRect(a, b + 12, 112, 85);
            p.fillStyle = "#a29a89";
            p.fillRect(a + 6, b + 16, 95, 7);
            for (let j = 0; j < 70; j++) {
              const px = a + 3 + r() * 106,
                py = b + (j % 2 ? 4 : 98) + r() * 11;
              p.fillStyle = ["#586c46", "#869359", "#70824c"][j % 3]!;
              p.beginPath();
              p.arc(px, py, 1 + r() * 5, 0, 2 * pi);
              p.fill();
            }
          }
        }
    }),
  );
  // The flight camera uses very light fog for the whole-school view. Fade
  // only the outer paving to the current sky tint before its finite edge.
  ground.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <fog_fragment>",
      `
      #include <fog_fragment>
      #ifdef USE_FOG
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(470.,775.,vFogDepth));
      #endif
    `,
    );
  };
  // Leave a 400 m square clear for the playable parcel and the gate road.
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      if (!i && !j) continue;
      const far = Math.max(Math.abs(i), Math.abs(j)) === 2;
      b.add("panel", far ? 0xc8d6e6 : 0xe2e4dc, i * 400, 0, j * 400, 400, 0.16, 400, 0, ground);
    }
}

export function neighbours(b: Builder) {
  const r = seeded(4318);
  const fronts = [exterior(24), exterior(15), exterior(7)];
  function home(x: number, z: number, floors: number, angle: number, width: number, shade: number) {
    const f = facade(b, x, z, angle);
    const tall = floors >= 19,
      low = floors <= 9;
    const d = low ? 13 : 16 + r() * 3,
      h = floors * 3.06;
    const mat = fronts[tall ? 0 : low ? 2 : 1]!;
    const tint = new T.Color(shade).multiplyScalar(0.88 + r() * 0.12);
    const stone = tall ? 0xbdb2a2 : low ? 0xd5cfc2 : 0xc0bdb7;
    // Recessed window walls, solid flanks and projecting stair cores. Each
    // group of neighbours shares the same orientation and material palette.
    f("block", stone, 0, -0.3, 0, width, h + 0.3, d);
    for (const s of [-1, 1]) {
      f("block", tint, 0, 0.2, s * d * 0.5, width - 0.52, h - 0.2, 0.36, mat);
      f(
        "block",
        tint,
        (s * width) / 2,
        0.2,
        0,
        d * (low ? 0.72 : tall ? 0.33 : 0.52),
        h - 0.2,
        0.32,
        mat,
        pi / 2,
      );
      if (!low) {
        f("block", stone, s * width * 0.45, 0, 0, width * 0.1, h + 1.6, d + 1.3);
        f("block", stone, 0, 0, s * d * 0.5, width * 0.09, h + 0.6, 2.3);
      }
    }
    f("block", 0xe6dfd1, 0, h, 0, width + 1.02, 0.77, d + 1.48);
    const top = low ? 1.9 : 3.1 + r() * 2.3;
    const offset = (r() - 0.5) * width * 0.36;
    f("block", 0x99958f, offset, h + 0.76, 0, width * 0.37, top, d * 0.62);
    if (low) {
      // Small entrance porch as a scale cue beside the longer apartment slabs.
      f("block", 0x515d60, 0, 0, d / 2, 4.5, 3.5, 2.4);
      f("block", 0xd8c5ac, 0, 3.5, d / 2, 6.1, 0.38, 3.2);
    } else {
      if (!b.low) f("block", 0xd9d3c7, offset, h + top + 0.75, 0, width * 0.4, 0.43, d * 0.67);
      f("block", 0x6d6762, 0, 0, 0, width + 2.6, 5.7, d + 2.5);
      f("block", 0x444f54, 0, 0.3, d * 0.5 + 1.29, width + 1, 4.6, 0.2);
      if (!b.low)
        for (const u of [-0.34, -0.12, 0.12, 0.34])
          f("block", 0xcebfac, width * u, 0.23, d * 0.5 + 1.36, 0.58, 5.47, 0.36);
      f("block", stone, 0, 5.7, 0, width + 3.1, 0.58, d + 2.97);
    }
    f("block", 0xc5baa8, 0, 0, 0, width + 7, 0.28, d + 8);
  }

  // Taller blocks stay outside the free-flight rectangle (±197 by ±193).
  // The open stretch behind the stands and the lower, oblique row across
  // the south gate give the long view along the running track some depth.
  for (let i = 0; i < 9; i++) {
    const shift = (i - 4) * 45;
    const north = [12, 18, 19, 14, 23, 25, 24, 16][i];
    if (north)
      home(
        shift,
        -221 - Math.floor(i / 3) * 4,
        north + Math.floor(r() * 2),
        0.012,
        29 + r() * 6,
        i < 4 ? 0xe8f1f9 : 0xfff1dc,
      );
    home(
      i === 3 ? 272 : 241 + Math.sin(i * 1.7) * 11,
      shift,
      [16, 18, 20, 6, 6, 18, 20, 25, 24][i]!,
      -1.57,
      26 + r() * 9,
      i < 4 ? 0xf5eee4 : 0xe5eef5,
    );
    if (i < 8)
      home(
        shift,
        235 + Math.sin(i * 1.3) * 13,
        i < 4 ? 23 + Math.floor(r() * 3) : 7 + Math.floor(r() * 10),
        -0.18,
        28 + r() * 7,
        i < 4 ? 0xe3c5b6 : 0xf5ebdb,
      );
    if (i !== 2 && i !== 5)
      home(
        -248 - r() * 12,
        shift,
        i < 2 ? 16 : i < 6 ? 6 + Math.floor(r() * 3) : 19 + Math.floor(r() * 2),
        1.59,
        28 + r() * 7,
        i < 3 ? 0xf4f9fd : 0xe8d3bd,
      );
  }
  for (let i = 0; i < 4; i++)
    home(-173 + 34 * i, 80 + 28 * i, 6 + (i % 2), pi - 0.67, 34, 0xe8e5dc);
  for (let i = 0; i < 3; i++) home(-169 + 42 * i, 145 + 24 * i, 6, 0, 35, 0xf1e2cb);
  for (let i = 0; i < 6; i++) home(-327, -170 + 49 * i, 5 + (i % 3), 1.55, 39, 0xebf0fa);

  // Cool, lower-contrast second line beyond the nearer blocks.
  for (let i = 0; i < 62; i++) {
    const a = (i / 62) * 2 * pi;
    const dist = 413 + 74 * r(),
      h = 28 + r() * 68;
    const x = Math.cos(a) * dist,
      z = Math.sin(a) * dist;
    const w = 26 + r() * 13,
      d = 18 + r() * 6;
    const f = facade(b, x, z, pi / 2 - a);
    const face = fronts[h > 57 ? 0 : h > 39 ? 1 : 2]!;
    f("block", 0xb4c1c7, 0, -1, 0, w, h, d, "plain");
    if (!b.low) f("block", 0xd5d8da, 0, h - 1, 0, w + 1.2, 0.76, d + 0.9);
    if (!b.low) f("block", 0xa1aeb7, w * 0.11, h - 0.3, 0, w * 0.57, 3.5, d * 0.7);
    f("block", 0xc6d1dd, 0, -0.8, -d * 0.5, w - 0.12, h - 0.4, 0.43, face);
    // The last line of walk-ups shares the low-rise texture in a single box.
    if (!b.low) f("block", 0xc6d1dd, w * 0.8, -1, 170, 57, h * 0.55, 42, fronts[2]!);
  }
  blocks(b);
  street(b);
  return b.build("远景 · 街区轮廓");
}

function street(b: Builder) {
  const r = seeded(894);
  // Three crossed sprays reuse the campus tree material and foliage kit.
  function tree(x: number, z: number) {
    const size = 6.3 + r() * 4;
    const crown = r() > 0.5 ? 0x607740 : 0x6d8249;
    b.box(0x615043, x, 0, z, 0.38, 4.8, 0.38);
    for (let j = 0; j < 3; j++)
      b.add(
        "sprig",
        crown,
        x,
        2,
        z,
        size,
        size * 0.94,
        0.15,
        (j * pi) / 3,
        "leaves",
        j === 2 ? -1.1 : -0.25,
      );
  }
  const row = (a: Point, c: Point) => {
    const dx = c[0] - a[0],
      dz = c[1] - a[1],
      len = Math.hypot(dx, dz);
    const f = facade(b, a[0], a[1], -Math.atan2(dz, dx));
    f("block", 0x908c86, len / 2, 0, 0, len + 3, 0.19, 16);
    f("block", 0xecd495, len / 2, 0.19, 0, len - 2, 0.03, 0.27);
    f("block", 0xd1cbbf, len / 2, 0, -10.5, len, 0.32, 5);
    for (let i = 5; i < len - 4; i += b.low ? 12 : 9) {
      const x = a[0] + (dx * i + dz * 11) / len,
        z = a[1] + (dz * i - dx * 11) / len;
      tree(x, z);
      if (!b.low)
        for (const side of [-1, 1]) f("block", 0xe5e2d8, i, 0.19, side * 4, 3.8, 0.03, 0.19);
    }
  };
  // Short garden paths connect the oblique row to the surrounding pavement.
  b.path(0xbcb29f, [-170, 65], [-55, 158], 4, 0.26);
  b.path(0xbcb29f, [-75, 142], [-44, 132], 4, 0.26);
  b.path(0xbcb29f, [-139, 90], [-126, 72], 4, 0.26);
  row([-186, -175], [163, -178]);
  row([-184, 39], [-186, -175]);
  row([-98, 72], [-184, 39]);
  row([60, 201], [-98, 72]);
  row([163, 124], [60, 201]);
  b.box(0xcfc8b8, 195.8, 0, 0, 8.6, 0.21, 354);
  for (const [x, z] of [
    [-224, -69],
    [-292, -56],
    [219, -52],
    [218, 14],
  ] as const) {
    for (let j = 0; j < 8; j += b.low ? 2 : 1) tree(x + 3 * r(), z + j * 7);
  }
  for (let j = 0; j < 15; j += b.low ? 2 : 1) tree(-163 + j * 7.7, 65 + j * 6.3);
  // Storefronts and parking face the opposite pavement, keeping both
  // carriageways and the walk from the school crossing completely clear.
  const east = facade(b, 204, 0, -pi / 2);
  east("block", 0x858582, 0, 0, -5, 344, 0.22, 18);
  for (let j = 0; j < 9; j++) {
    const z = -160 + 39 * j;
    east("block", 0x647543, z, 0, 2.8, 29, 0.98, 1.9);
    east("block", 0xddd1c0, z, 0, 3, 29.6, 0.47, 2.32);
    east("block", 0x636560, z, 0, 6.6, 0.17, 7.4, 0.17);
    east("block", 0x646762, z, 7.32, 9.1, 0.15, 0.17, 5.1);
    east("block", 0xe3e2d4, z, 7.21, 11.36, 0.32, 0.12, 1.22);
    if (b.low && j % 2 === 0) continue;
    const colour = [0xd6cec4, 0x36465b, 0x793c37, 0xb2bbc2][j % 4]!;
    const u = z + 4 * (j % 3);
    east("block", 0x2e3334, u, 0.21, -1, 4.35, 0.34, 1.75);
    east("block", colour, u, 0.47, -1, 4.6, 0.72, 1.9);
    east("block", 0x3e4c55, u, 1.18, -1, 2.77, 0.57, 1.78);
    east("block", colour, u, 1.74, -1, 2.76, 0.11, 1.77);
  }
}
