// Conference furniture in room-local coordinates. +Z is the front of a chair.
// The speaker stem is above the table, so it shares the table's stop.
import { type Layout, range, quarterTurn as Q } from "./layout";

export function swivel(r: Layout, x: number, z: number, yaw: number, cover: string, arms = true) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 0.58, 0.584, 0, false, 1.02);
    r.round("chrome", 0, 0.249, 0, 0.064, 0.379);
    range(5, Math.PI * 0.4, (a) =>
      r.at(0, 0, a, () => {
        r.box("chrome", 0, 0.091, 0.124, 0.041, 0.038, 0.267, 0, 0.125);
        r.round("black", 0, 0.034, 0.239, 0.067, 0.045, 0, Q);
      }),
    );
    r.box(cover, 0, 0.442, 0, 0.516, 0.091, 0.513);
    r.oval(cover, 0, 0.477, 0.018, 0.534, 0.075, 0.539);
    r.box(cover, 0, 0.757, -0.229, 0.516, 0.577, 0.115, 0, -0.139);
    r.oval(cover, 0, 0.969, -0.274, 0.523, 0.252, 0.131, 0, -0.164);
    r.oval(cover, 0, 0.755, -0.191, 0.523, 0.522, 0.147, 0, -0.108);
    if (arms)
      for (const s of [-1, 1]) {
        r.box("iron", s * 0.278, 0.528, -0.031, 0.039, 0.219, 0.058);
        r.box(cover, s * 0.278, 0.658, 0, 0.058, 0.061, 0.341);
      }
  });
}

export function microphone(r: Layout, x: number, z: number, yaw: number, base = 0.775) {
  r.at(
    x,
    z,
    yaw,
    () => {
      r.box("black", 0, 0.017, 0, 0.117, 0.034, 0.176);
      r.box("iron", 0, 0.035, 0.041, 0.091, 0.008, 0.054);
      r.round("silver", 0, 0.043, 0.042, 0.019, 0.007);
      r.box("iron", 0, 0.138, 0.032, 0.034, 0.238, 0.043, 0, 0.733);
      r.box("charcoal", 0, 0.232, 0.116, 0.061, 0.103, 0.046, 0, 0.733);
      r.box("steel", 0, 0.246, 0.139, 0.052, 0.067, 0.032, 0, 0.733);
      r.box("scarlet", 0, 0.197, 0.103, 0.051, 0.009, 0.041, 0, 0.733);
    },
    base,
  );
}

export function projector(r: Layout, x: number, z: number, drop = 0.445) {
  r.at(
    x,
    z,
    0,
    () => {
      r.box("iron", 0, drop / 2, 0, 0.051, drop, 0.048);
      r.box("charcoal", 0, 0, 0, 0.442, 0.158, 0.377);
      r.round("iron", 0.109, 0, 0.201, 0.128, 0.073, Q);
      r.round("day", 0.109, 0, 0.241, 0.082, 0.009, Q);
      range(7, 0.024, (u) => r.box("steel", u - 0.077, 0, 0.191, 0.008, 0.076, 0.011));
    },
    r.height - drop,
  );
}

export function sidelight(r: Layout, x: number, z: number, yaw: number) {
  r.at(x, z, yaw, () => {
    r.box("brass", 0, 1.873, 0.073, 0.065, 0.344, 0.144);
    for (const s of [-1, 1]) {
      r.round("brass", 0, 1.878 + s * 0.063, 0.128, 0.109, 0.087);
      r.round("warm", 0, 1.876 + s * 0.215, 0.128, 0.087, 0.221);
    }
  });
}

export function vipSeat(
  r: Layout,
  x: number,
  z: number,
  yaw: number,
  seat = "cream",
  timber = "slat",
) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 0.978, 0.916, 0, false, 0.996);
    r.box(timber, 0, 0.128, 0.014, 0.947, 0.213, 0.844);
    r.box(seat, 0, 0.303, 0.024, 0.788, 0.152, 0.861);
    r.box(seat, 0, 0.429, 0.031, 0.788, 0.137, 0.856);
    r.oval(seat, 0, 0.48, 0.037, 0.793, 0.087, 0.862);
    r.box(seat, 0, 0.723, -0.298, 0.787, 0.494, 0.201, 0, -0.146);
    r.oval(seat, 0, 0.946, -0.322, 0.795, 0.097, 0.205, 0, -0.146);
    r.box(seat, 0, 0.746, -0.174, 0.721, 0.391, 0.103, 0, -0.162);
    for (const s of [-1, 1]) {
      r.box(timber, s * 0.447, 0.364, 0, 0.088, 0.636, 0.914);
      r.box(seat, s * 0.443, 0.576, 0, 0.116, 0.212, 0.736);
      r.box(timber, s * 0.447, 0.691, 0, 0.099, 0.031, 0.925);
    }
  });
}

export function sideTable(r: Layout, x: number, z: number, yaw: number, w = 0.568) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, w, 0.746, 0, false, 0.588);
    for (const s of [-1, 1]) r.box("slat", (s * (w - 0.043)) / 2, 0.314, 0, 0.043, 0.534, 0.726);
    for (const y of [0.076, 0.526]) r.box("slat", 0, y, 0, w, 0.053, 0.746);
    r.box("bronzeOak", 0, 0.543, 0, w - 0.035, 0.027, 0.711);
    r.box("glass", 0, 0.566, 0, w - 0.041, 0.018, 0.703);
  });
}
