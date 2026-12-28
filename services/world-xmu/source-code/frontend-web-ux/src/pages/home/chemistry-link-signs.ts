import type { Campus } from "./campus";
import { linkEntranceU, linkGuardU } from "./chemistry-link-plan";
import { hallFrame, hallPoint, hallStairs } from "./chemistry-plan";

export const linkSignDepth = 0.11;
export const linkSignGreen = "#35453d";
export const linkEntrySign = {
  u: linkEntranceU + 0.56,
  y: 2.27,
  width: 2.46,
  height: 0.4,
  lines: [
    { text: "游戏导览 · 连廊尽头折返", name: "chemistry-link-entry-sign", y: 0, height: 0.32 },
  ],
};
export const linkReturnSign = {
  // The older façade render extends in front of the cross guard at eye height.
  u: linkGuardU - 0.83,
  y: 2.23,
  width: 1.16,
  height: 0.44,
  lines: [
    { text: "原路返回", name: "chemistry-link-return-sign", y: 0.083, height: 0.15 },
    { text: "报告厅长梯", name: "chemistry-link-return-destination", y: -0.083, height: 0.15 },
  ],
};

// The saved-position survey carries the mounts and deck but skips the
// lettering. Paint the same signs using the restored deck's elevation.
export function chemistryLinkSigns(c: Campus) {
  const center = hallStairs.landingFront / 2;
  const { ox, oz, axis, base } = c;
  c.place(hallFrame.x, hallFrame.z, hallFrame.yaw);
  c.base = 0;
  for (const sign of [linkEntrySign, linkReturnSign]) {
    const p = hallPoint(sign.u, center);
    const support = c.game.walks?.sample(p.x, p.z, 2);
    if (!support) continue;
    // Local opening geometry rounds the mount to whole centimetres.
    const face = sign.u - linkSignDepth / 2 - 0.012;
    for (const { text, name, y, height } of sign.lines)
      c.sign(
        text,
        face,
        support.y + sign.y + y,
        center,
        sign.width - 0.08,
        height,
        linkSignGreen,
        "#f1eee1",
        -Math.PI / 2,
        name,
      );
  }
  c.place(ox, oz, axis);
  c.base = base;
}
