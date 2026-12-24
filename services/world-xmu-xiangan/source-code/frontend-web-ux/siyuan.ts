import * as T from "three";

// map2409: tilted oval with two smaller western volumes. Heights are estimates.
export function siyuan(x: number, z: number, emit: (g: T.BufferGeometry, color: string) => void) {
  const stone = "e5ded2",
    tile = "376363",
    glass = "496877";
  function oval(u: number, v: number, a: number, b: number, angle: number, floors: number) {
    function place(g: T.BufferGeometry, color: string) {
      emit(g.rotateY(angle).translate(x + u, 0, z + v), color);
    }
    function layer(y: number, h: number, overhang: number, color: string, top = 1) {
      place(
        new T.CylinderGeometry(top, 1, h, 64)
          .scale(a + overhang, 1, b + overhang)
          .translate(0, y + h / 2, 0),
        color,
      );
    }
    for (let i = 0; i < floors; i++) {
      const setback = floors === 3 && i === 0 ? 3.3 : 0.8;
      layer(i * 4.5, 1.15, -setback, "a04734");
      layer(i * 4.5 + 1.15, 2.85, -setback - 0.12, glass);
      layer(i * 4.5 + 4, 0.5, 0.45, stone);
    }
    const h = floors * 4.5;
    const bays = floors === 3 ? 40 : 16;
    for (let i = 0; i < bays; i++) {
      const t = (2 * Math.PI * i) / bays;
      place(
        new T.BoxGeometry(0.52, h, 0.52)
          .rotateY(-t)
          .translate(a * Math.cos(t), h / 2, b * Math.sin(t)),
        stone,
      );
      if (floors === 3) {
        place(
          new T.CylinderGeometry(0.58, 0.65, 3.95, 10).translate(
            a * Math.cos(t),
            1.975,
            b * Math.sin(t),
          ),
          "9e4634",
        );
        for (const y of [0.28, 3.8])
          place(
            new T.CylinderGeometry(0.7, 0.7, 0.33, 10).translate(
              a * Math.cos(t),
              y,
              b * Math.sin(t),
            ),
            stone,
          );
      }
    }
    // The main restaurant has a projecting gallery below the top floor.
    if (floors === 3) {
      // The arched screen sits in front of the gallery, between the two jambs.
      for (const side of [-1, 1]) {
        place(new T.BoxGeometry(0.58, 5.24, 0.62).translate(side * 4.48, 2.62, 34.2), stone);
      }
      place(new T.BoxGeometry(8.4, 5.12, 0.22).translate(0, 2.56, 33.8), glass);
      for (let i = -4; i <= 4; i++)
        place(new T.BoxGeometry(0.1, 5.1, 0.12).translate(i, 2.55, 33.98), stone);
      layer(8.78, 0.26, 1.4, stone);
      for (const y of [9.35, 9.97])
        place(
          new T.TorusGeometry(1, 0.003, 4, 64)
            .rotateX(Math.PI / 2)
            .scale(a + 1.2, 25, b + 1.2)
            .translate(0, y, 0),
          stone,
        );
      for (let i = 0; i < 80; i++) {
        const t = (i * Math.PI) / 40;
        place(
          new T.BoxGeometry(0.12, 1, 0.12).translate(
            (a + 1.2) * Math.cos(t),
            9.5,
            (b + 1.2) * Math.sin(t),
          ),
          stone,
        );
      }
    }
    layer(h, 0.32, 0.95, stone);
    if (floors === 2) {
      layer(h + 0.32, 0.15, 0, "aea9a2");
      place(
        new T.TorusGeometry(1, 0.008, 4, 40)
          .rotateX(Math.PI / 2)
          .scale(a, 12, b)
          .translate(0, h + 1.2, 0),
        stone,
      );
      for (let i = 0; i < 32; i++)
        place(
          new T.BoxGeometry(0.14, 0.9, 0.14).translate(
            a * Math.cos((i * Math.PI) / 16),
            h + 0.75,
            b * Math.sin((i * Math.PI) / 16),
          ),
          stone,
        );
      return;
    }
    layer(h + 0.32, 2, 0.9, tile, 0.71);
    place(
      new T.CylinderGeometry(1, 1, 0.16, 64)
        .scale((a + 0.9) * 0.71, 1, (b + 0.9) * 0.71)
        .translate(0, h + 2.4, 0),
      "d9cfb9",
    );
    place(new T.CylinderGeometry(4, 4, 2.2, 32).translate(0, h + 3.56, 0), "aa503b");
    place(new T.CylinderGeometry(4.25, 4.25, 0.2, 32).translate(0, h + 4.76, 0), stone);
  }
  oval(15, -4, 26, 34, 0.38, 3);
  oval(-30, -30, 9, 12, -0.8, 2);
  oval(-19, 32, 9, 12, 0.32, 2);
  for (const side of [-1, 1]) {
    const g = new T.BoxGeometry(27, 4, 5).rotateY(side * 0.54).translate(x - 15, 2, z + side * 23);
    emit(g, stone);
    emit(
      new T.BoxGeometry(28, 0.45, 5.8).rotateY(side * 0.54).translate(x - 15, 4.22, z + side * 23),
      tile,
    );
  }
}
