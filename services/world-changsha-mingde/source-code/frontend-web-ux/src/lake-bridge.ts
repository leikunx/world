import { edition, originalPlan } from "./edition";
import { railLion } from "./east-lions";
import { carvedSlab, endFlower } from "./bridge-relief";
import { decal, paint } from "./materials";
import { bridge } from "./fixtures";
import { type Builder, type KitName, type Material } from "./kit";
import {
  approaches,
  bridgeBase,
  bayWidth,
  bridgeBays,
  deck,
  railDepth,
  railOffset,
  vaultLimits,
  vaults,
} from "./lake-plan";
import { seeded } from "./site";

const limestone = 0xe8e6dd,
  carved = 0xd4d2cb;
const { z } = bridge;

function masonry(b: Builder) {
  const random = seeded(17742);
  // Recess the mortar behind irregular ashlar faces. Each piece stays
  // outside the smooth arch rings, leaving a real opening across the water.
  function stones(a: number, end: number, sill: (x: number) => number) {
    if (b.low) return;
    for (const sign of [-1, 1]) {
      let left = a;
      while (left < end - 0.18) {
        const w = Math.min(end - left, 0.38 + random() * 0.28);
        const x = left + w / 2;
        const bottom = Math.max(0.01, sill(left), sill(left + w));
        const height = bridge.top(x) - 0.13 - bottom;
        const rows = Math.ceil(height / 0.28);
        for (let j = 0; j < rows; j++) {
          const h = height / rows;
          if (h < 0.08) break;
          b.add(
            "plinth",
            random() < 0.5 ? 0xa9a59c : 0xb9b3aa,
            x,
            bottom + j * h,
            z + sign * 1.974,
            w * 1.02,
            h,
            0.104,
            0,
            "plain",
            (random() - 0.5) * 0.13,
            (random() - 0.5) * 0.187,
          );
        }
        left += w;
      }
    }
  }

  bridgeBase(b);
  for (const [start, end] of approaches) stones(start, end, () => 0);
  for (const [i, { x, roll, height, length }] of vaults.entries()) {
    const s = Math.sin(roll),
      c = Math.cos(roll);
    // The inner radius of the kit's voussoir band is 90.2% of its outside
    // radius. Line up its intrados with the 79%-width arch opening.
    const ratio = 0.79 / 0.902;
    const h = (ratio * height) / 2;
    b.add(
      "archband",
      carved,
      x + s * (0.54 * height - h / 2),
      0.06 + ((c - 1) * h) / 2,
      z,
      ratio * length,
      h,
      4.08,
      0,
      "stone",
      0,
      roll,
    );
    stones(vaultLimits[i]!, vaultLimits[i + 1]!, (u) => {
      const t = (u - x - s * height * 0.54) / ((length * ratio) / 2);
      return 0.075 + (u - x) * Math.tan(roll) + h * Math.sqrt(Math.max(0, 1 - t * t));
    });
  }
}

// The name is read from the walkway. Keep it recessed in the stone
// with a shadow on the upper lip and a lit lower edge. The exact
// pair of bays and side-to-side symmetry are estimates.
function bridgeName(): Material {
  if (typeof document === "undefined") return "stone";
  return decal(
    paint(704, 216, (ctx, w, h) => {
      ctx.fillStyle = "#bfbdba";
      ctx.fillRect(0, 0, w, h);
      const rnd = seeded(557);
      for (let i = 0; i < 16500; i++) {
        ctx.fillStyle = rnd() > 0.55 ? "#493c3024" : "#fffefe5c";
        ctx.fillRect(rnd() * w, rnd() * h, rnd() * 3 + 0.6, rnd() * 2 + 0.6);
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = 'bold 137px "Kaiti SC",STKaiti,KaiTi,STSong,serif';
      for (const [offset, ink] of [
        [4, "#e7e3da"],
        [-3, "#666766"],
        [0, "#929393"],
      ] as const) {
        ctx.strokeStyle = ctx.fillStyle = ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(9, 9 + offset, w - 18, h - 18, 37);
        ctx.stroke();
        for (const [i, word] of Array.from("太白桥").entries()) {
          ctx.fillText(word, w * (0.24 + 0.26 * i), h * 0.527 + offset);
        }
      }
    }),
  );
}
export function crossing(b: Builder) {
  masonry(b);
  const title = originalPlan ? undefined : bridgeName();
  const relief = edition ? undefined : [carvedSlab(0, b.low), carvedSlab(1, b.low)];
  for (const [index, { x, y, length, roll }] of deck.entries()) {
    function course(
      shape: KitName,
      color: number,
      v: number,
      base: number,
      h: number,
      depth: number,
      w = length + 0.008,
      finish: Material = "stone",
    ) {
      b.add(shape, color, x, y + base, v, w, h, depth, 0, finish, 0, roll);
    }
    if (edition) course("block", 0x696c6b, z, -0.118, 0.118, 3.14, length + 0.008, "paving");
    else course("block", 0x82817f, z, -0.118, 0.118, 3.14, length + 0.008, "asphalt");
    for (const side of [-1, 1]) {
      const v = z + side * railOffset;
      if (!edition) {
        // Align the paint and stone shoulders with the pitch of each bay.
        course("block", 0xf8f5e9, z + side * 1.17, -0.005, 0.012, 0.073, length + 0.005, "plain");
        course("block", 0xbdbcb6, z + side * 1.52, -0.05, 0.093, 0.49, length + 0.006, "paving");
      }
      course("block", carved, z + side * 1.81, -0.124, 0.125, 0.51);
      course("coping", limestone, v, 0, 0.17, 0.3);
      course("block", 0xc2c1bc, v, 0.15, 0.58, 0.112, length - 0.21, "plain");
      course("rail", limestone, v, 0.14, 0.61, 0.165, length - 0.202, "plain");
      // Through-slot and a turned stone mullion below the handrail.
      course("coping", limestone, v, 0.72, 0.061, 0.195);
      if (b.low) b.add("column", limestone, x, y + 0.77, v, 0.115, 0.19, 0.115);
      else b.add("pier", limestone, x, y + 0.77, v, 0.142, 0.19, 0.139);
      course("coping", limestone, v, 0.946, 0.115, 0.222);
      if (title && index === (bridgeBays - 1 + side) / 2) {
        const yaw = side === -1 ? 0 : Math.PI;
        b.add(
          "block",
          title === "stone" ? carved : 0xffffff,
          x,
          y + 0.2,
          v - side * 0.075,
          length - 0.35,
          0.483,
          0.04,
          yaw,
          title,
          0,
          -roll * side,
        );
        continue;
      }
      if (relief) {
        course("block", 0xffffff, v, 0.202, 0.48, 0.148, length - 0.328, relief[index % 2]!);
        if (index === bridgeBays - 1) {
          const offset = 0.48;
          endFlower(b, x + offset, y + 0.44 + offset * Math.sin(roll), v, side, roll);
        }
        continue;
      }
      // Low relief spans both faces of the inset, so the flower remains
      // visible from the walk and from the opposite shore.
      function petal(u: number, base: number, w: number, h: number, angle: number, depth: number) {
        b.add(
          "branch",
          limestone,
          x + u,
          y + base + u * Math.sin(roll),
          v,
          w,
          h,
          depth,
          0,
          "plain",
          0,
          roll + angle,
        );
      }
      petal(0, 0.315, 0.126, 0.266, 0, 0.198);
      for (const sign of [-1, 1]) {
        petal(sign * 0.103, 0.313, 0.12, 0.257, -sign * 0.538, 0.193);
        petal(sign * 0.439, 0.281, 0.111, 0.334, -sign * 0.907, 0.187);
        if (!b.low) {
          petal(sign * 0.163, 0.251, 0.103, 0.261, -sign * 1.11, 0.184);
          petal(sign * 0.325, 0.391, 0.095, 0.174, sign * 0.461, 0.186);
          petal(sign * 0.533, 0.237, 0.105, 0.203, -sign * 1.905, 0.185);
          petal(sign * 0.607, 0.402, 0.099, 0.184, -sign * 0.385, 0.183);
        }
      }
    }
  }
  for (let i = 0; i <= bridgeBays; i++) {
    const x = bridge.start + bayWidth * i,
      y = bridge.top(x);
    for (const side of [-1, 1]) {
      const v = z + side * railOffset;
      b.add("pillar", carved, x, y - 0.042, v, 0.239, 1.126, railDepth, 0, "stone");
      if (!b.low) b.add("rail", limestone, x, y + 0.179, v, 0.144, 0.797, 0.259);
      b.add("coping", limestone, x, y + 1.053, v, 0.27, 0.091, 0.27, 0, "stone");
      if (!originalPlan) railLion(b, [x, v, side === -1 ? 0 : Math.PI], y + 1.144);
      else b.add("lotus", limestone, x, y + 1.132, v, 0.228, 0.272, 0.228, 0, "stone");
    }
  }
}
