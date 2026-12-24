import * as T from "three";

// Local metres. The z19 roof spans a raised brick hall and a glazed podium.
export function aiqiu(x: number, z: number, add: (g: T.BufferGeometry, color: string) => void) {
  function box(
    u: number,
    v: number,
    w: number,
    d: number,
    y: number,
    h: number,
    color: string,
    angle = 0,
  ) {
    add(new T.BoxGeometry(w, h, d).rotateY(angle).translate(x + u, y + h / 2, z + v), color);
  }
  box(0, 0, 84, 88, 0, 4.8, "dbd6cd");
  box(0, 0, 85, 89, 4.8, 0.25, "e8e0d3");
  box(0, 0, 68, 72, 5.05, 11.6, "a9503e");
  for (const side of [-1, 1]) {
    // Dark brick spandrel, precast edge and repeated window mullions.
    box(0, side * 44.18, 83.8, 0.26, 4.15, 0.64, "964633");
    box(side * 42.18, 0, 0.26, 87.8, 4.15, 0.64, "964633");
    for (let i = -9; i <= 9; i++) {
      box(i * 4.25, side * 44.2, 0.14, 0.16, 0.25, 3.9, "e8e0d3");
      box(side * 42.2, i * 4.4, 0.16, 0.14, 0.25, 3.9, "e8e0d3");
    }
    for (let i = -6; i <= 6; i++) {
      for (const offset of [-1, 1])
        box(side * 34.22, i * 4.35 + offset, 0.17, 0.09, 5.1, 10.25, "b4c0be");
    }
    for (let i = -10; i <= 10; i++) {
      if (Math.abs(i) >= 3) box(i * 4, side * 44.35, 0.08, 0.1, 5.05, 0.88, "65747b");
      if (Math.abs(i) < 4 || Math.abs(i) > 7)
        box(side * 42.35, i * 4, 0.1, 0.08, 5.05, 0.88, "65747b");
    }
    for (const edge of [-1, 1]) {
      box(edge * 26.5, side * 44.35, 30, 0.12, 5.9, 0.1, "65747b");
      box(side * 42.35, edge * 36, 0.12, 14, 5.9, 0.1, "65747b");
    }
    box(side * 42.35, 0, 0.12, 30, 5.9, 0.1, "65747b");
  }
  // Jointed terrace bands frame the brick hall.
  for (const sign of [-1, 1]) {
    for (let i = -10; i <= 10; i++) {
      box(i * 4, 40.5 * sign, 0.055, 7.4, 5.05, 0.02, "bbb7b2");
      box(38.5 * sign, i * 3.6, 7.4, 0.055, 5.05, 0.02, "bbb7b2");
    }
    for (const v of [-22, 22]) {
      for (const edge of [-1, 1]) {
        const rail = new T.BoxGeometry(11.4, 0.32, 0.48)
          .rotateZ(-sign * Math.atan2(5.05, 10.2))
          .translate(x + sign * 47.45, 3.15, z + v + edge * 6);
        add(rail, "e8e0d3");
      }
    }
    for (const edge of [-1, 1])
      add(
        new T.BoxGeometry(0.48, 0.32, 11.4)
          .rotateX(sign * Math.atan2(5.05, 10.2))
          .translate(x + edge * 10.5, 3.15, z + sign * 49.45),
        "e8e0d3",
      );
  }
  for (const side of [-1, 1]) {
    for (let i = -9; i <= 9; i++) {
      box(i * 4.25, 44 * side, 3.82, 0.28, 0.25, 4.15, "52717a");
      box(42 * side, i * 4.4, 0.28, 3.98, 0.25, 4.15, "52717a");
    }
    for (let i = -6; i <= 6; i++) {
      box(34 * side, i * 4.35, 0.3, 4.15, 5.05, 10.4, "476472");
      box(34.25 * side, i * 4.35 - 2.12, 0.55, 0.32, 5.05, 11.6, "e9e2d2");
      box(34.28 * side, i * 4.35, 0.38, 0.1, 5.05, 10.4, "b4c0be");
    }
    for (const y of [8.6, 12.4, 15.6]) box(34.3 * side, 0, 0.42, 57, y, 0.22, "e9e2d2");
    box(0, 36 * side, 22, 0.48, 5.05, 5.8, "476472");
    for (let i = -5; i <= 5; i++) box(i * 2, 36.3 * side, 0.16, 0.26, 5.05, 5.9, "e9e2d2");
    box(0, 37 * side, 23, 2, 11, 0.3, "e9e2d2");
    for (let i = 0; i < 30; i++) {
      const h = (5.05 * (30 - i)) / 30;
      box(0, side * (44.5 + i * 0.34), 21, 0.35, 0, h, "bcb4a6");
      for (const v of [-22, 22]) box(side * (42.5 + i * 0.34), v, 0.35, 12, 0, h, "bcb4a6");
    }
    box(0, side * 38.2, 72.4, 1.4, 16.5, 1.12, "dad9dc");
    box(side * 35.8, 0, 0.42, 75.4, 16.5, 0.85, "dad9dc");
  }
  // Recessed ventilation band and louvred triangular gable on the entrance side.
  box(0, 36.35, 67, 0.35, 13.55, 2.95, "39444a");
  for (let i = 0; i < 7; i++) box(0, 36.62, 67, 0.3, 13.6 + i * 0.43, 0.11, "b7b7b4");
  for (let i = -8; i <= 8; i++) box(i * 4, 36.83, 0.26, 0.35, 13.5, 3.1, "e9e2d2");
  const crown = (u: number, v: number) =>
    20.35 + 2.75 * Math.sin((-v * Math.PI) / 76) + 1.25 * (1 - (u / 36) ** 2);
  function panel(rows: number[][][], color: string) {
    const g = new T.BufferGeometry(),
      w = rows[0].length;
    const points = rows.flat(),
      idx: number[] = [];
    for (let i = 0; i < points.length - w; i++)
      if (i % w !== w - 1) idx.push(i, i + w, i + w + 1, i, i + w + 1, i + 1);
    g.setAttribute("position", new T.Float32BufferAttribute(points.flat(), 3));
    g.setAttribute(
      "uv",
      new T.Float32BufferAttribute(
        points.flatMap(([a, b, c]) => [a / 5, (c + b) / 5]),
        2,
      ),
    );
    g.setIndex(idx);
    g.computeVertexNormals();
    add(g.translate(x, 0, z), color);
  }
  const xs = Array.from({ length: 37 }, (_, i) => 2 * i - 36);
  const zs = Array.from({ length: 39 }, (_, i) => 2 * i - 38);
  panel(
    zs.map((v) => xs.map((u) => [u, crown(u, v), v])),
    "abadb5",
  );
  for (const side of [-1, 1]) {
    const v = side * 38;
    panel(
      [0, 1].map((k) => xs.map((u) => [-side * u, k ? crown(u, v) : 16.65, v])),
      "969ba1",
    );
    for (let j = 0; j < 38; j++) {
      const h = crown(36, zs[j] + 1);
      box(side * 35.8, zs[j] + 1, 0.4, 2, 16.65, h - 16.65, "566169");
      box(side * 36, zs[j] + 1, 0.36, 2.02, h - 0.22, 0.43, "e4e2dc");
    }
  }
  const fold = zs.slice(10).map((v) =>
    [-1, 0, 1].map((sign) => {
      const u = sign * (v + 18.1) * 0.46;
      return [u, crown(u, v) + 0.15 + ((1 - Math.abs(sign)) * 6.4 * (v + 18)) / 56, v];
    }),
  );
  panel(fold, "c4c6d0");
  panel(
    [fold.at(-1)!.map(([u, y]) => [u, y, 38.05]), fold.at(-1)!.map(([u]) => [u, 17.6, 38.05])],
    "39444a",
  );
}
