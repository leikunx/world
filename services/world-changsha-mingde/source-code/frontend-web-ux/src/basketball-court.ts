import { laterBend, revisedGround } from "./edition";
import { endHardware, floodlights, floodHeads } from "./court-hardware";
import { courtColumns, courtRows } from "./field-plan";
import * as T from "three";
import { basketball, offset, type Frame } from "./fixtures";
import { facade, pi, type Builder, type Facade, type Material } from "./kit";
import { paint, decal } from "./materials";
import { seeded } from "./site";
import { courtTop, netPull, practice, rim, ringHeight, westFence } from "./basketball-plan";

const white = 0xf7f6ec;
const steel = 0x317d70;
const apron = 17.55;
const length = 31.38;
const ring = courtTop + ringHeight;
const cord = 0xf7f5dc;
const sharedBaseTop = courtTop + 0.31;
const sharedShoulderTop = sharedBaseTop + 0.24;

export function courtSurface(low: boolean, hardwood?: (p: CanvasRenderingContext2D) => void) {
  const random = seeded(1956);
  return decal(
    paint(low ? 448 : 768, low ? 800 : 1376, (p, w, h) => {
      p.translate(w / 2, h / 2);
      p.scale(w / apron, h / length);
      if (hardwood) hardwood(p);
      else {
        p.fillStyle = "#428e7b";
        p.fillRect(-9, -16, 18, 32);
        p.fillStyle = "#58a894";
        p.fillRect(-7.5, -14, 15, 28);
      }
      // The arcs meet the straight corner lines 0.90 m inside the sidelines.
      const join = Math.acos(6.6 / 6.75);
      const corner = rim - Math.sin(join) * 6.75;
      p.strokeStyle = "#fff8dd";
      p.lineWidth = 0.065;
      p.lineJoin = "round";
      const clay = hardwood ? (laterBend ? "#d9a96d18" : "#284d69df") : "#ce735d";
      if (hardwood && laterBend) {
        p.fillStyle = "#b33136";
        for (const side of [-1, 1]) {
          p.fillRect(7.53 * side, -15.72, 1.26 * side, 31.44);
          p.fillRect(-7.53, 14.03 * side, 15.06, 1.68 * side);
        }
      }
      const arc = (v: number, r: number, a: number, b: number) => {
        p.beginPath();
        p.arc(0, v, r, a, b);
        p.stroke();
      };
      for (const end of [-1, 1]) {
        p.save();
        p.scale(1, end);
        p.fillStyle = clay;
        p.fillRect(-2.45, 8.2, 4.9, 5.8);
        p.strokeRect(-2.45, 8.2, 4.9, 5.8);
        arc(8.2, 1.8, pi, 2 * pi);
        p.setLineDash([0.27, 0.195]);
        arc(8.2, 1.8, 0, pi);
        p.setLineDash([]);
        p.beginPath();
        p.moveTo(-6.6, 14);
        p.lineTo(-6.6, corner);
        p.arc(0, rim, 6.75, pi + join, 2 * pi - join);
        p.lineTo(6.6, 14);
        p.stroke();
        p.beginPath();
        p.moveTo(-1.3, rim + 0.375);
        p.arc(0, rim, 1.3, pi, 2 * pi);
        p.lineTo(1.3, rim + 0.375);
        p.stroke();
        p.fillStyle = "#fff8dd";
        for (const a of [-1, 1]) {
          for (const y of [9.05, 9.94, 10.83, 11.28, 12.25])
            p.fillRect(2.45 * a, y, 0.17 * a, 0.062);
          p.fillRect(a * 7.5, 7.78, 0.19 * a, 0.065);
        }
        // Shoe scuffs at the free-throw line and under the glass.
        p.lineWidth = 0.025;
        for (let i = 0; i < 78; i++) {
          p.strokeStyle = i % 3 === 0 ? "#73382c28" : "#fff8dd28";
          const x = random() * 4.1 - 2.05,
            y = (i % 2 ? 8.2 : 12) + random() * 1.85 - 0.93;
          p.beginPath();
          const start = 2 * pi * random();
          p.arc(x, y, 0.07 + random() * 0.18, start, start + random() * 1.8);
          p.stroke();
        }
        p.restore();
      }
      p.strokeRect(-7.5, -14, 15, 28);
      p.fillStyle = clay;
      p.beginPath();
      p.arc(0, 0, 1.8, 0, 2 * pi);
      p.fill();
      p.stroke();
      p.beginPath();
      p.moveTo(-7.5, 0);
      p.lineTo(7.5, 0);
      p.stroke();
      p.fillStyle = "#f9e9c9";
      p.textAlign = "center";
      p.textBaseline = "middle";
      if (hardwood ? !laterBend : !revisedGround)
        for (const sign of [-1, 1]) {
          p.save();
          if (sign === -1) p.rotate(pi);
          p.font = "bold 0.53px STKaiti, KaiTi, serif";
          p.fillText("明 德", 0, 0.64);
          p.restore();
        }
      const pixels = p.getImageData(0, 0, w, h);
      for (let i = 0; i < pixels.data.length; i += 4) {
        const n = (random() - 0.5) * 18;
        for (let j = 0; j < 3; j++) pixels.data[i + j] = pixels.data[i + j]! + n;
      }
      p.putImageData(pixels, 0, 0);
    }),
  );
}

function fence(b: Builder) {
  const f = facade(b, ...basketball);
  const { x, length, top } = westFence;
  const segments = 34;
  const span = length / segments;
  for (let i = 0; i <= segments; i++) {
    const z = -length / 2 + i * span;
    f("pillar", steel, x, 0.1, z, 0.083, top - 0.1, 0.083);
    f("coping", 0x315c53, x, 0.1, z, 0.16, 0.2, 0.16);
    f("coping", 0x87b9a2, x, top, z, 0.098, 0.04, 0.098);
  }
  for (const y of [0.29, 1.99, top - 0.09]) f("block", steel, x, y, 0, 0.064, 0.055, length);

  // Keep the welded frames solid in CAD. Blend the mip levels of the
  // diamond mesh on the web so fine wires do not flicker at a distance.
  const grid = paint(128, 128, (p) => {
    p.clearRect(0, 0, 128, 128);
    p.strokeStyle = "#346856";
    p.lineWidth = 2.2;
    p.beginPath();
    for (let i = -128; i <= 256; i += 32) {
      p.moveTo(i, 0);
      p.lineTo(i + 128, 128);
      p.moveTo(i, 0);
      p.lineTo(i - 128, 128);
    }
    p.stroke();
  });
  grid.wrapS = grid.wrapT = T.RepeatWrapping;
  grid.repeat.set(segments * 9, 9);
  const mesh = new T.Mesh(
    new T.PlaneGeometry(length, top - 0.41),
    new T.MeshLambertMaterial({
      map: grid,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
    }),
  );
  const [u, v] = offset(basketball, x, 0);
  mesh.position.set(u, 0.33 + (top - 0.41) / 2, v);
  mesh.rotation.y = basketball[2] + pi / 2;
  mesh.name = "篮球场西侧围网";
  b.root.add(mesh);
}

export function netMaterial(height = ring, pull = netPull) {
  const mat = new T.MeshLambertMaterial();
  mat.name = "mark";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.netPull = pull;
    shader.uniforms.netTop = { value: height };
    shader.vertexShader =
      "uniform float netPull;\nuniform float netTop;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
      #include <project_vertex>
      float strand = clamp((netTop - (instanceMatrix * vec4(position, 1.)).y) / 0.43, 0., 1.);
      gl_Position += projectionMatrix * modelViewMatrix * vec4(0., -0.084, -0.007, 0.) * strand * netPull;
    `,
      );
  };
  return mat;
}

// Frame origin at the glass, positive local Z pointing into the court.
// The shared ring and cords stay in the same physical position as the
// ball simulation. Each practice court drives just its own net.
export function mountedBoard(
  b: Builder,
  frame: Frame,
  ringY: number,
  pad: number,
  finish: Material = "mark",
) {
  const f = facade(b, ...frame);
  const y = ringY - ringHeight;
  const depth = 12.8 - rim;
  for (const sign of [-1, 1]) {
    f("block", white, sign * 0.874, y + 2.901, 0, 0.052, 1.055, 0.065);
    f("block", white, sign * 0.276, ringY, 0.049, 0.046, 0.45, 0.021);
  }
  f("block", 0xc1e2e1, 0, y + 2.906, 0, 1.72, 1.03, 0.033, "clear");
  for (const height of [2.901, 3.907]) f("block", white, 0, y + height, 0, 1.8, 0.052, 0.066);
  f("block", pad, 0, y + 2.841, 0, 1.8, 0.074, 0.116);
  for (const height of [ringY, ringY + 0.41])
    f("block", white, 0, height, 0.049, 0.59, 0.046, 0.022);
  f("block", 0xd8471e, 0, ringY - 0.079, 0.103, 0.18, 0.07, 0.21);
  f("hoop", 0xee5427, 0, ringY - 0.026, depth, 0.49, 0.026, 0.49);
  const strands = b.low ? 8 : 12;
  const knot = (i: number, row: number) => {
    const angle = ((i + 0.5 * (row % 2)) * 2 * pi) / strands;
    const radius = [0.228, 0.185, 0.161, 0.15][row]!;
    const [x, z] = offset(frame, radius * Math.cos(angle), depth + radius * Math.sin(angle));
    return [x, ringY - 0.019 - 0.14 * row, z];
  };
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < strands; i++) {
      const from = knot(i, row);
      for (const j of [i, i + (row % 2 ? 1 : -1)])
        b.beam("block", cord, from, knot(j, row + 1), 0.012, 0.012, finish);
    }
}

function courtPoint(x: number, y: number, z: number) {
  const [u, v] = offset(basketball, x, z);
  return [u, y, v];
}

function sharedStand(
  b: Builder,
  f: Facade,
  x: number,
  side: number,
  { foot, glass, depth, buildBase, reach }: ReturnType<typeof endHardware>,
) {
  const frame = 0x38836c;
  // The low centre and the two raised, chamfered shoulders form one base.
  if (buildBase) {
    f("block", frame, x, courtTop, foot, 1.24, 0.31, depth);
    for (const end of [-1, 1]) {
      const cap = foot + end * (depth / 2 - 0.25);
      f("block", frame, x, sharedBaseTop, cap, 0.48, 0.24, 0.5);
      for (const edge of [-1, 1])
        f(
          "gableSlope",
          frame,
          x + edge * 0.43,
          sharedBaseTop,
          cap,
          0.5,
          0.24,
          0.38,
          "plain",
          (-edge * pi) / 2,
        );
      // The stays cross between the uprights with a small lateral offset.
      b.beam(
        "block",
        0x6da992,
        courtPoint(x + end * 0.045, courtTop + 0.53, foot - end * 0.64),
        courtPoint(x + end * 0.045, 2.6, foot + end * 0.63),
        0.042,
      );
    }
  }

  const stem = foot - side * 0.72;
  const along = (distance: number, y: number) => courtPoint(x, y, foot - side * distance);
  f("block", frame, x, sharedShoulderTop, stem, 0.226, 1.94, 0.23);
  f("block", 0x296550, x, sharedShoulderTop, stem, 0.28, 1.56, 0.28);
  b.beam("block", frame, along(0.72, 2.56), along(1.31, 2.96), 0.227, 0.21);
  b.beam("block", frame, along(1.25, 2.94), along(2.04, 3.1), 0.21, 0.17);
  b.beam("block", frame, along(2.02, 3.1), along(reach - 0.03, 3.1), 0.177, 0.16);
  for (const edge of [-1, 1])
    b.beam(
      "block",
      frame,
      courtPoint(x + edge * 0.065, 3.11, glass + side * 0.25),
      courtPoint(x + edge * 0.87, courtTop + 3.72, glass + side * 0.035),
      0.044,
    );
}

export function basketballCourts(b: Builder) {
  const f = facade(b, ...basketball);
  const court = courtSurface(b.low);
  const movingNet = netMaterial();
  const padding = decal(
    paint(112, 320, (p, w, h) => {
      p.fillStyle = "#185657";
      p.fillRect(0, 0, w, h);
      p.fillStyle = "#ffebcc";
      p.textAlign = "center";
      p.textBaseline = "middle";
      p.font = "bold 66px STKaiti, KaiTi, serif";
      p.fillText("明", w / 2, 104);
      p.fillText("德", w / 2, 204);
      for (const y of [30, h - 30]) p.fillRect(19, y, w - 38, 5);
    }),
  );
  if (revisedGround) {
    // The major field has green seams. The resurfaced southern end retains its red perimeter.
    f("block", 0x428e7b, 0, -0.01, -16.275, 37.5, 0.111, 96.55);
    f("block", 0xb75b45, 0, -0.01, 48.275, 37.5, 0.111, 32.55);
  } else f("block", 0xb75b45, 0, -0.01, 0, 37.5, 0.111, 129.1);
  fence(b);
  for (const { x, z, height } of floodlights) {
    f("coping", 0xb6b8b1, x, 0.09, z, 0.4, 0.24, 0.4);
    f("column", 0xf9fbf7, x, 0.28, z, 0.185, height - 0.28, 0.185);
    for (const [side, down, arm] of floodHeads) {
      const at = z + side * arm;
      b.beam(
        "block",
        0xe3ebe9,
        courtPoint(x, height - down - 0.08, z),
        courtPoint(x, height - down, at),
        0.074,
      );
      const [cx, cz] = offset(basketball, x, at);
      // Mount the grey metal case behind glass pitched down into the court.
      const tilt = 0.43;
      const yaw = basketball[2] - pi / 2;
      const lamp = (colour: number, d: number, w: number, h: number, depth: number) => {
        b.add(
          "block",
          colour,
          cx + Math.sin(yaw) * Math.cos(tilt) * d,
          height - down - h / 2 - Math.sin(tilt) * d,
          cz + Math.cos(yaw) * Math.cos(tilt) * d,
          w,
          h,
          depth,
          yaw,
          "plain",
          tilt,
        );
      };
      lamp(0x425458, 0.07, 0.43, 0.34, 0.13);
      lamp(0xd4dfda, 0.143, 0.355, 0.26, 0.018);
      if (!b.low)
        for (const line of [-1, 0, 1]) {
          const [lx, lz] = offset(basketball, x - 0.139, at + line * 0.093);
          b.add(
            "block",
            0xf4f4dd,
            lx,
            height - down - 0.16,
            lz,
            0.031,
            0.17,
            0.011,
            yaw,
            "plain",
            tilt,
          );
        }
    }
  }
  for (const x of courtColumns)
    for (const z of courtRows) {
      f("panel", 0xffffff, x, 0.099, z, apron, courtTop - 0.099, length, court);
      for (const side of [-1, 1]) {
        const hardware = endHardware(z, side);
        const { foot: post, glass, depth, shared, buildBase, reach } = hardware;
        const basket = z + side * rim;
        const active = x === practice.x && basket === practice.z;
        const currentStand = revisedGround && shared;
        if (currentStand) sharedStand(b, f, x, side, hardware);
        else {
          // The counterweight is a single casting. Keep both arms and
          // both sets of stays, including the back of the practice board.
          if (buildBase) {
            f("coping", 0x485452, x, 0.122, post, 1.26, 0.18, depth);
            f("coping", steel, x, 0.3, post, 1.18, 0.31, depth - 0.07);
            if (!shared) {
              f("pillar", steel, x, 0.4, post, 0.23, 3.04, 0.19);
              f("coping", 0x1d5b56, x, 0.57, post, 0.37, 1.35, 0.38);
            } else {
              f("coping", 0x1d5b56, x, 0.51, post, 0.46, 0.54, 0.59);
              for (const edge of [-1, 1]) {
                b.beam(
                  "block",
                  0x87bda3,
                  courtPoint(x + 0.15 * edge, 0.61, post - 0.72),
                  courtPoint(x + 0.15 * edge, 2.58, post + 0.56),
                  0.035,
                );
                b.beam(
                  "block",
                  0x87bda3,
                  courtPoint(x + 0.15 * edge, 0.61, post + 0.72),
                  courtPoint(x + 0.15 * edge, 2.58, post - 0.56),
                  0.035,
                );
              }
            }
          }
          const along = (length: number, h: number) => courtPoint(x, h, post - side * length);
          const colour = shared ? 0x288c65 : steel;
          if (shared) {
            b.beam("block", colour, along(0.16, 0.62), along(0.56, 2.68), 0.229, 0.225);
            b.beam("block", colour, along(0.56, 2.62), along(1.61, 3.46), 0.17, 0.18);
            b.beam("block", colour, along(1.55, 3.46), along(reach - 0.015, 3.46), 0.16, 0.15);
            b.beam("block", 0x256649, along(0.18, 0.62), along(0.52, 2.29), 0.31, 0.295);
          } else {
            f("block", steel, x, 3.38, post - side * 1.18, 0.156, 0.16, 2.43);
            b.beam("block", steel, along(0, 2.38), along(1.41, 3.4), 0.106);
            f(
              "block",
              white,
              x,
              0.68,
              post - side * 0.2,
              0.325,
              1.1,
              0.019,
              padding,
              side === 1 ? pi : 0,
            );
          }
          for (const a of [-1, 1]) {
            b.beam(
              "block",
              colour,
              along(shared ? 1.56 : 1.22, 3.46),
              courtPoint(x + a * 0.79, 3.84, glass + side * 0.075),
              0.061,
            );
            f("coping", 0xc5c8b7, x + a * 0.455, 0.615, post + side * 0.52, 0.087, 0.026, 0.09);
          }
        }
        const frame: Frame = [
          ...offset(basketball, x, glass),
          basketball[2] + (side === 1 ? pi : 0),
        ];
        mountedBoard(b, frame, ring, 0x1b6963, active ? movingNet : "mark");
        // Kit bags and water bottles rest on the counterweights between games.
        if ((x === 9 && side === -1) || (x === -9 && side === 1)) {
          const bag = x + 0.395;
          const colour = z < 0 ? 0x333e51 : 0xb75331;
          const propOffsetY = currentStand ? sharedBaseTop - 0.614 : 0;
          f("coping", colour, bag, 0.614 + propOffsetY, post, 0.32, 0.245, 0.65);
          f("block", 0x293b45, bag, 0.648 + propOffsetY, post + 0.334, 0.237, 0.158, 0.034);
          for (const a of [-1, 1]) {
            f("block", 0xe7cba3, bag, 0.859 + propOffsetY, post + a * 0.11, 0.276, 0.014, 0.04);
            f("block", 0x323d44, bag, 0.866 + propOffsetY, post + a * 0.108, 0.029, 0.068, 0.03);
          }
          f("block", 0x333e47, bag, 0.922 + propOffsetY, post, 0.031, 0.036, 0.239);
          for (const a of [-1, 1]) {
            const v = post + a * 0.146;
            f(
              "column",
              a > 0 ? 0xcce2da : 0xf2ce83,
              x - 0.39,
              0.614 + propOffsetY,
              v,
              0.105,
              0.234,
              0.105,
            );
            f("column", 0xf8faf2, x - 0.39, 0.68 + propOffsetY, v, 0.109, 0.073, 0.109);
            f("column", 0x365b69, x - 0.39, 0.84 + propOffsetY, v, 0.077, 0.047, 0.077);
          }
        }
      }
    }
}
