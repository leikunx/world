import { Vector3 } from "three";
import { ballRadius, ringHeight } from "./basketball-plan";

// Each play is in metres relative to the basket, facing the baseline (-Z).
// The two guards, rebounder and defender keep their feet clear of the post.
export const spots = [
  [2.05, 6.04],
  [-1.52, 4.88],
  [0.78, 1.14],
  [0.33, 3.06],
] as const;
const g = 9.81;
// Horizontal travel to the rebounder starts once the ball clears the net.
const netTime = 0.108;
const beat = 0.62;
const apex = 1.035;
const gatherTime = 0.5;
const jump = 0.29;
const releaseHeight = 2.205;
const chest = 1.29;
export type Phase =
  | "start"
  | "dribble"
  | "feed"
  | "pass"
  | "receive"
  | "drive"
  | "set"
  | "shot"
  | "fall"
  | "bounce"
  | "secure"
  | "return";
type Shooter = 0 | 1;
const up = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => {
  const t = up(x);
  return t * t * (3 - 2 * t);
};
function turn(from: number, to: number, t: number) {
  return from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * t;
}
function aim(i: number, j = -1) {
  const [x, z] = spots[i]!;
  const [u, v] = spots[j] ?? [0, 0];
  return Math.atan2(u - x, v - z);
}
const direction = [aim(0, 1), aim(1), aim(2), aim(3, 0)];
function reach(i: number, yaw: number, y: number, forward: number, side = 0) {
  const [x, z] = spots[i]!;
  return new Vector3(
    x + Math.sin(yaw) * forward + Math.cos(yaw) * side,
    y,
    z + Math.cos(yaw) * forward - Math.sin(yaw) * side,
  );
}
const catchBy = (i: number, j: number) => reach(i, aim(i, j), chest, 0.48);
// Keep the whole bounce outside the planted foot and the flexing knee.
const dribbleSide = 0.35;
const dribbleAt = (i: Shooter) => reach(i, direction[i]!, apex, 0.34, dribbleSide);
const rebound = reach(2, aim(2), 1.05, 0.5);
const release = (i: Shooter) => reach(i, aim(i), releaseHeight, 0.37, 0.083);
// Rotate a catch with the torso. A straight interpolation across the
// rebounder's half-turn would take the ball through the player's chest.
function receive(i: Shooter, from: number, u: number) {
  const a = ease(u);
  return reach(
    i,
    turn(aim(i, from), direction[i]!, a),
    chest + (apex - chest) * a,
    0.48 - 0.14 * a,
    dribbleSide * a,
  );
}
function arc(a: Vector3, b: Vector3, t: number, duration: number) {
  a.lerp(b, t / duration);
  a.y += (g * t * (duration - t)) / 2;
  return a;
}
function dribble(i: Shooter, t: number) {
  // A palm adds downward velocity; the floor reverses it at the ball radius.
  const s = Math.min(t, beat - t);
  const speed = (apex - ballRadius - (g * beat * beat) / 8) / (beat / 2);
  const v = dribbleAt(i);
  v.y -= speed * s + (g * s * s) / 2;
  return v;
}
function gather(i: Shooter, t: number) {
  const angle = turn(direction[i]!, aim(i), ease(2 * t));
  const centre = reach(i, angle, 1.11, 0.42, 0.06);
  const ball = dribbleAt(i).lerp(centre, ease(t / 0.4));
  // Keep the ball in front of the face until the wrist extends above it.
  ball.lerp(release(i), ease((t - 0.38) / 0.62));
  ball.y -= 0.1 * Math.sin(pi * up(t / 0.5));
  return ball;
}
const pi = Math.PI;
const goal = new Vector3(0, ringHeight, 0);

function shotTiming(i: Shooter) {
  const p = release(i);
  const flight = 0.66 + 0.104 * Math.hypot(p.x, p.z);
  const down = (g * flight) / 2 - (ringHeight - releaseHeight) / flight;
  const impact = Math.sqrt(down * down + 2 * g * (ringHeight - ballRadius));
  const fall = (impact - down) / g;
  const reboundSpeed = 0.68 * impact;
  const bounce =
    (reboundSpeed - Math.sqrt(reboundSpeed ** 2 - 2 * g * (rebound.y - ballRadius))) / g;
  return { flight, down, fall, bounce, reboundSpeed };
}
const shots = [shotTiming(0), shotTiming(1)] as const;

export function drill() {
  let phase: Phase = "start",
    t = 0,
    elapsed = 0,
    player: Shooter = 0;
  let manual = false,
    attempts = 0,
    makes = 0;
  function duration() {
    switch (phase) {
      case "start":
        return 0.32;
      case "dribble":
      case "drive":
        return beat;
      case "feed":
        return 0.24;
      case "pass":
        return 0.52;
      case "receive":
        return 0.36;
      case "set":
        return gatherTime;
      case "shot":
        return shots[player].flight;
      case "fall":
        return shots[player].fall;
      case "bounce":
        return shots[player].bounce;
      case "secure":
        return 0.45;
      case "return":
        return 0.64;
    }
  }
  let taps = 0;
  function next(): Phase {
    switch (phase) {
      case "start":
        taps = 0;
        player = 0;
        return "dribble";
      case "dribble":
        return manual ? "set" : ++taps === 2 ? "feed" : "dribble";
      case "feed":
        return "pass";
      case "pass":
        player = 1;
        return "receive";
      case "receive":
        return manual ? "set" : "drive";
      case "drive":
        return "set";
      case "set":
        if (manual) attempts++;
        return "shot";
      case "shot":
        if (manual) makes++;
        manual = false;
        return "fall";
      case "fall":
        return "bounce";
      case "bounce":
        return "secure";
      case "secure":
        return "return";
      case "return":
        return "start";
    }
  }
  function advance(dt: number) {
    if (!(dt > 0 && Number.isFinite(dt))) return;
    elapsed += dt;
    t += dt;
    while (t >= duration()) {
      t -= duration();
      phase = next();
    }
  }
  function ready() {
    return (
      !manual &&
      (phase === "start" || phase === "dribble" || phase === "receive" || phase === "drive")
    );
  }
  function shoot() {
    if (!ready()) return false;
    manual = true;
    return true;
  }
  function ball() {
    const u = t / duration();
    switch (phase) {
      case "start":
        return receive(0, 2, u);
      case "dribble":
      case "drive":
        return dribble(player, t);
      case "feed":
        return dribbleAt(0).lerp(catchBy(0, 1), ease(u));
      case "pass":
        return arc(catchBy(0, 1), catchBy(1, 0), t, duration());
      case "receive":
        return receive(1, 0, u);
      case "set":
        return gather(player, u);
      case "shot":
        return arc(release(player), goal, t, duration());
      case "fall": {
        // The mesh brakes the horizontal component and guides the ball
        // down. The first free bounce carries it into the rebounder's hands.
        const { down, fall, bounce } = shots[player];
        const p = rebound
          .clone()
          .multiplyScalar(Math.max(0, t - netTime) / (fall + bounce - netTime));
        const through = release(player);
        const drag = (t * Math.exp(-t / 0.016) * (1 - u)) / shots[player].flight;
        p.x -= through.x * drag;
        p.z -= through.z * drag;
        p.y = ringHeight - down * t - (g * t * t) / 2;
        return p;
      }
      case "bounce": {
        const { fall, bounce, reboundSpeed } = shots[player];
        const p = rebound.clone().multiplyScalar((fall + t - netTime) / (fall + bounce - netTime));
        p.y = ballRadius + reboundSpeed * t - (g * t * t) / 2;
        return p;
      }
      case "secure": {
        const a = ease(u);
        return reach(2, turn(aim(2), aim(2, 0), a), 1.05 + (chest - 1.05) * a, 0.5 - 0.02 * a);
      }
      case "return":
        return arc(catchBy(2, 0), catchBy(0, 2), t, duration());
    }
  }

  function frame() {
    const u = t / duration();
    const p = ball();
    const spring = phase === "fall" ? Math.sin(pi * u) * Math.exp(-1.5 * u) * 1.8 : 0;
    return { phase, t, u, elapsed, p, player, spring };
  }
  return { advance, frame, ready, shoot, score: () => ({ attempts, makes }) };
}
export type Play = ReturnType<ReturnType<typeof drill>["frame"]>;

// Hand targets coincide with the same ball path during every hand-off.
// All angles are in the court frame, including the brief look to the passer.
export function pose(i: number, s: Play) {
  const { phase, u, p, t, elapsed, player } = s;
  const [sx, sz] = spots[i]!;
  const bob = Math.sin(elapsed * 3.1 + i * 1.77);
  let yaw = direction[i]!,
    lift = 0,
    dip = 0.018 + 0.013 * bob,
    lean = 0.045;
  let weight = 0,
    left = 1,
    under = 0;
  let target = p;
  const lead = i === player;
  if (i === 0) {
    if (phase === "start") {
      yaw = turn(aim(0, 2), direction[0]!, ease(u));
      weight = 1;
      left = 1 - ease(u);
    } else if (phase === "dribble") {
      weight = 1;
      left = 0;
    } else if (phase === "feed") {
      weight = 1;
      left = ease(u);
    } else if (phase === "pass") {
      target = catchBy(0, 1);
      weight = 1 - ease(u);
    } else if (phase === "return") {
      target = catchBy(0, 2);
      weight = ease(u);
      yaw = aim(0, 2);
    } else if (phase === "secure") {
      yaw = turn(yaw, aim(0, 2), ease(u));
    }
  } else if (i === 1) {
    if (phase === "feed") yaw = turn(yaw, aim(1, 0), ease(u));
    if (phase === "pass") {
      target = catchBy(1, 0);
      weight = ease(u);
      yaw = aim(1, 0);
    }
    if (phase === "receive") {
      weight = 1;
      left = 1 - ease(u);
      yaw = turn(aim(1, 0), yaw, ease(u));
    }
    if (phase === "drive") {
      weight = 1;
      left = 0;
    }
  } else if (i === 2) {
    if (phase === "bounce") {
      target = rebound;
      weight = ease(u);
      dip += 0.09 * ease(u);
    }
    if (phase === "secure") {
      weight = 1;
      dip += 0.09 * (1 - ease(u));
      yaw = turn(yaw, aim(2, 0), ease(u));
    }
    if (phase === "return") {
      target = catchBy(2, 0);
      weight = 1 - ease(u);
      yaw = turn(aim(2, 0), yaw, ease((u - 0.3) / 0.7));
    }
  }
  if (lead) {
    if (phase === "drive" || phase === "dribble") {
      const stroke = Math.sin(pi * u);
      dip += 0.11 * stroke;
      lean += 0.12 * stroke;
    }
    if (phase === "set") {
      yaw = turn(yaw, aim(i), ease(u * 2));
      weight = 1;
      left = ease(u * 3);
      under = ease(u * 2);
      dip += 0.16 * Math.sin(pi * up(u / 0.6));
      lift = Math.max(0, jump - (g * ((1 - u) * gatherTime) ** 2) / 2);
    }
    if (phase === "shot") {
      const land = Math.sqrt((2 * jump) / g);
      lift = Math.max(0, jump - (g * t * t) / 2);
      const landing = 0.1 * Math.sin(pi * up((t - land) / 0.28));
      dip += landing;
      target = release(player);
      target.y -= jump - lift + landing;
      weight = 1 - ease((t - 0.18) / 0.43);
      left = 1 - ease(t / 0.3);
      under = 1;
      yaw = turn(aim(i), yaw, ease((u - 0.62) / 0.38));
    }
  }
  const defend = i === 3;
  const shift = defend
    ? phase === "pass"
      ? ease(u)
      : phase === "secure" && player === 1
        ? 1 - ease(u)
        : player === 1 && phase !== "return" && phase !== "start"
          ? 1
          : 0
    : 0;
  if (defend) {
    yaw = turn(aim(i, 0), aim(i, 1), shift);
    dip += 0.085;
    if (phase === "shot") lift = Math.max(0, 0.14 - (g * (t - 0.17) ** 2) / 2);
  }
  const x = sx - (defend ? 0.91 * shift : 0),
    z = sz;
  const point = (side: number, height: number, forward: number) =>
    new Vector3(
      x + Math.cos(yaw) * side + Math.sin(yaw) * forward,
      height + lift - dip,
      z - Math.sin(yaw) * side + Math.cos(yaw) * forward,
    );
  function hand(sign: number) {
    const guard = phase === "set" ? ease(u) : phase === "shot" ? 1 - ease(t / 0.45) : 0;
    const hand = point(
      sign * (defend ? 0.54 : 0.31),
      defend ? 1.45 + 0.19 * sign + 0.18 * guard : 1.02 + 0.03 * bob,
      defend ? 0.34 : 0.28,
    );
    if (!weight) return hand;
    const grip = target.clone();
    // Roll the shooting palm from the crown of the ball to its side
    // and then underneath it. The guide hand stays on the opposite side.
    const angle = sign > 0 ? (pi / 2) * Math.max(left, under) + 1.23 * under : pi / 2 + 0.4 * under;
    // Leave space for the thumb as the wrist rolls past the equator.
    const radius = ballRadius + 0.014 + 0.015 * under;
    const forward = -0.113;
    const side = sign * radius * Math.sin(angle);
    grip.x += Math.cos(yaw) * side + Math.sin(yaw) * forward;
    grip.z += -Math.sin(yaw) * side + Math.cos(yaw) * forward;
    grip.y = Math.max(0.75, grip.y + radius * Math.cos(angle));
    return hand.lerp(grip, weight * (sign === 1 ? 1 : left));
  }
  // Stagger the feet during turns. The other leg stays planted as a pivot.
  let pivot = shift;
  if (i === 0 && (phase === "start" || phase === "secure")) pivot = u;
  if (i === 0 && lead && phase === "set") pivot = up(u * 2);
  if (i === 0 && lead && phase === "shot") pivot = up((u - 0.62) / 0.38);
  if (i === 1 && (phase === "feed" || phase === "receive")) pivot = u;
  if (i === 2 && phase === "secure") pivot = u;
  if (i === 2 && phase === "return") pivot = up((u - 0.3) / 0.7);
  return { x, z, yaw, lift, dip, lean, point, hand, defend, pivot };
}
