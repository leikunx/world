import * as T from "three";

// Driver's seat. This deliberately has no exterior shell in front of the
// camera. A first-person save needs neither the paint shaders nor the wheels.
export function cockpit() {
  const root = new T.Group();
  root.name = "Sport cockpit";
  const leather = new T.MeshStandardMaterial({ color: 0x171d2a, roughness: 0.75 }),
    metal = new T.MeshPhongMaterial({ color: 0x697783, shininess: 42 }),
    red = new T.MeshPhongMaterial({ color: 0xe31a2d, shininess: 85 });
  function box(
    parent: T.Group,
    material: T.Material,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
  ) {
    const mesh = new T.Mesh(new T.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  // A rolled bonnet edge meets two raised fenders. Model only the
  // driver-facing surfaces rather than a second full vehicle.
  const shell = (material: T.Material, rows: number[][][]) => {
    const geometry = new T.BufferGeometry();
    const index: number[] = [];
    const width = rows[0]!.length;
    geometry.setAttribute("position", new T.Float32BufferAttribute(rows.flat(2), 3));
    for (let j = 1; j < rows.length; j++)
      for (let i = 1; i < width; i++) {
        const a = j * width + i,
          b = a - width;
        index.push(b - 1, b, a, b - 1, a, a - 1);
      }
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    material.side = T.DoubleSide;
    root.add(new T.Mesh(geometry, material));
  };
  const across = Array.from({ length: 39 }, (_, i) => i / 19 - 1);
  shell(
    red,
    Array.from({ length: 19 }, (_, i) => {
      const t = i / 18;
      return across.map((x) => [
        x * (0.85 + 0.13 * Math.sin(3.14 * t)),
        0.762 -
          0.23 * t * t -
          0.02 * x * x +
          0.119 * Math.exp(-(((Math.abs(x) - 0.8) * 6) ** 2 + ((t - 0.38) * 3) ** 2)),
        -0.8 - 1.47 * t + 0.1 * x * x,
      ]);
    }),
  );
  shell(
    leather,
    [
      [0.707, -1.13],
      [0.752, -0.84],
      [0.749, -0.666],
      [0.72, -0.592],
      [0.69, -0.554],
      [0.55, -0.51],
      [0.25, -0.52],
    ].map(([y, z]) => across.map((x) => [x * 1.11, y! - 0.048 * x * x, z! + 0.16 * x * x])),
  );
  for (const side of [-1, 1]) {
    for (const [mat, y] of [
      [metal, 0.686],
      [red, 0.667],
    ] as const) {
      shell(
        mat,
        [y, y + 0.01].map((h) =>
          across.map((x) => {
            const a = (x + 1) * 0.36 * side - 0.36;
            return [a, h - 0.035 * a * a, -0.527 + 0.165 * a * a];
          }),
        ),
      );
    }
  }
  // Recess the cluster into a bevelled carbon binnacle above the wheel.
  const hood = new T.Mesh(new T.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), leather);
  hood.position.set(-0.36, 0.716, -0.699);
  hood.scale.set(0.265, 0.149, 0.173);
  root.add(hood);
  const wheel = new T.Group();
  wheel.position.set(-0.36, 0.637, -0.295);
  wheel.rotation.x = -0.32;
  root.add(wheel);
  wheel.add(new T.Mesh(new T.TorusGeometry(0.181, 0.019, 10, 52), leather));
  box(wheel, red, 0, 0.181, 0, 0.015, 0.04, 0.04);
  const hub = new T.Mesh(
    new T.CylinderGeometry(0.068, 0.072, 0.051, 28).rotateX(Math.PI / 2),
    leather,
  );
  wheel.add(hub);
  for (const side of [-1, 1])
    box(wheel, metal, side * 0.11, -0.015, 0, 0.131, 0.026, 0.02).rotation.z = side * 0.14;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d")!,
    map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const panel = new T.Mesh(new T.PlaneGeometry(0.31, 0.097), new T.MeshBasicMaterial({ map }));
  panel.name = "Digital instrument cluster";
  panel.position.set(-0.36, 0.783, -0.512);
  panel.rotation.x = -0.25;
  root.add(panel);
  let last = NaN;
  return {
    root,
    update(speed: number, steer: number) {
      wheel.rotation.z = -steer * 1.35;
      const reading = Math.round(speed * 3.6);
      if (last === reading) return;
      last = reading;
      ctx.fillStyle = "#071526";
      ctx.fillRect(0, 0, 512, 160);
      ctx.fillStyle = "#64fbe6";
      ctx.font = "bold 44px system-ui";
      ctx.fillText(reading < 0 ? "R" : "D", 32, 93);
      ctx.textAlign = "right";
      ctx.font = "italic 900 94px system-ui";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(String(Math.abs(reading)), 310, 104);
      ctx.textAlign = "left";
      ctx.font = "bold 33px system-ui";
      ctx.fillText("km/h", 333, 99);
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = i < Math.abs(reading) / 3 ? (i > 18 ? "#ff8954" : "#6cf6ee") : "#253a52";
        ctx.fillRect(30 + 19 * i, 124, 15, 11);
      }
      map.needsUpdate = true;
    },
  };
}
