import type { Builder, Material } from "./kit";
import { label } from "./materials";
import { seeded } from "./site";

// 晚26 records different shallow reliefs and a round flower near the end
// post. The precise carvings cannot be traced. Use two original vine
// patterns, with a shaded lip and a recessed edge, on the inset stones.
export function carvedSlab(variant: number, compact: boolean): Material {
  if (typeof document === "undefined") return "stone";
  const scale = compact ? 0.5 : 1;
  return label(672 * scale, 216 * scale, (p) => {
    p.scale(scale, scale);
    const r = seeded(6881 + variant);
    const wash = p.createLinearGradient(0, 0, 0, 216);
    for (const [at, color] of [
      [0, "#6d6d68"],
      [0.17, "#adaea8"],
      [0.72, "#b9b9b2"],
      [1, "#82857e"],
    ] as const)
      wash.addColorStop(at, color);
    p.fillStyle = wash;
    p.fillRect(0, 0, 672, 216);
    p.lineCap = "round";
    p.lineJoin = "round";
    function cut(path: Path2D, width: number) {
      for (const [dx, dy, shade, size] of [
        [2, 4, "#525752b8", width + 3],
        [-1, -2, "#e5e4dba6", width + 1],
        [0, 0, "#b2b2ab", width],
      ] as const) {
        p.save();
        p.translate(dx, dy);
        p.lineWidth = size;
        p.strokeStyle = shade;
        p.stroke(path);
        p.restore();
      }
    }
    const edge = new Path2D();
    edge.roundRect(18, 16, 636, 184, 11);
    cut(edge, 5);
    const vine = new Path2D();
    vine.moveTo(45, 162);
    vine.bezierCurveTo(179, 188, 266, 47, 404, 110);
    vine.bezierCurveTo(560, 182, 629, 96, 615, 71);
    vine.bezierCurveTo(589, 35, 541, 74, 574, 96);
    cut(vine, 7);
    for (const [x, y, a] of [
      [90, 162, -1.2],
      [144, 149, -0.64],
      [201, 126, -1.98],
      [259, 102, 0.97],
      [376, 103, -1.16],
      [457, 129, 0.81],
      [530, 137, 2.84],
      [542, 135, -2.04],
    ] as const) {
      p.save();
      p.translate(x, y);
      p.rotate(a + r() * 0.16);
      const leaf = new Path2D("M0 0 Q27 -32 67 -15 Q43 23 0 0 M4 0 Q29 -5 56 -13");
      cut(leaf, 4);
      p.restore();
    }
    for (const [x, y, radius] of [
      [92, 83, 31],
      [320, 98, 55],
      [474, 74, 34],
    ] as const) {
      p.save();
      p.translate(x, y);
      const bloom = new Path2D();
      for (let j = 0; j < 6 + variant; j++) {
        const a = (j * Math.PI * 2) / (6 + variant) + variant * 0.4;
        const point = (u: number, v: number): [number, number] => [
          (u * Math.cos(a) - v * Math.sin(a)) * radius,
          (u * Math.sin(a) + v * Math.cos(a)) * radius,
        ];
        bloom.moveTo(...point(0.19, 0));
        bloom.bezierCurveTo(...point(0.67, -0.59), ...point(1.12, -0.16), ...point(0.95, 0));
        bloom.bezierCurveTo(...point(1.15, 0.33), ...point(0.56, 0.47), ...point(0.19, 0));
      }
      cut(bloom, 5);
      const eye = new Path2D();
      eye.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
      cut(eye, 6);
      p.restore();
    }
    for (let i = 0; i < 8200; i++) {
      p.fillStyle = r() > 0.47 ? "#58594d34" : "#fffdf339";
      p.fillRect(r() * 672, r() * 216, 0.6 + 2 * r(), 0.7 + 1.6 * r());
    }
  });
}

// Build up the medallion in stone inside the final bay. The silhouettes
// and the two daylight slots above the slab stay within the surveyed rail.
export function endFlower(b: Builder, x: number, y: number, z: number, side: number, roll: number) {
  for (const [width, depth, tint] of [
    [0.444, 0.176, 0x888984],
    [0.414, 0.196, 0xbdbcb5],
    [0.361, 0.206, 0x95958e],
    [0.332, 0.212, 0xb0b2ab],
  ] as const) {
    b.add("column", tint, x, y - depth / 2, z, width, depth, width, 0, "stone", Math.PI / 2);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + roll;
    b.add(
      "branch",
      0xcdcdc6,
      x - Math.sin(a) * 0.089,
      y + Math.cos(a) * 0.089 - 0.062,
      z - side * 0.108,
      0.065,
      0.124,
      0.021,
      0,
      "stone",
      0,
      a,
    );
  }
  b.add("column", 0xd1d0c9, x, y - 0.113, z, 0.071, 0.226, 0.071, 0, "stone", Math.PI / 2);
}
