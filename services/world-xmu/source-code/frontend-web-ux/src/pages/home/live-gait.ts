import type { Group } from "three";
import { heroBalance } from "./hero-balance";
import { heroGait, type HeroGait } from "./hero-gait";
import { heroLegs, libraryTreadAt, onLibraryFlight, type FootGround } from "./hero-legs";
import { library } from "./library-steps";
import { terrainHeight } from "./relief";
import type { Support, WalkSurfaces } from "./walk-surfaces";

export type VisitorSite = { readonly walks?: WalkSurfaces };

// Bind once, before the mixer can move the cloned skeleton out of its rest pose.
export function visitorGait(model: Group, visitor: Group, site?: VisitorSite) {
  const legs = heroLegs(model, { interpolated: true });
  const balance = heroBalance(model);
  if (!legs || !balance) return;
  const gait = heroGait({ interpolated: true });
  const position = { x: 0, z: 0, yaw: 0 };
  let level = 0,
    slopeX = 0,
    slopeZ = 0;
  let walks: WalkSurfaces | undefined;
  let support: Support | undefined;
  const ground: FootGround = (x, z) => {
    // The outdoor library stairs are not in the streamed indoor floor index.
    if (ground.library) {
      const step = libraryTreadAt(x, z);
      if (step !== undefined && Math.abs(step - level) < 0.76) return step;
    }
    if (walks) {
      const hit = walks.sample(x, z, support?.floor);
      if (hit && Math.abs(hit.y - level) < 0.73) return hit.y;
      if (!support?.floor) {
        const y = walks.pavingHeight(x, z) ?? terrainHeight(x, z);
        if (Math.abs(y - level) < (support ? 0.73 : 0.245)) return y;
      }
    }
    return level + (x - position.x) * slopeX + (z - position.z) * slopeZ;
  };

  function sample(active: boolean, dt: number) {
    legs!.reset();
    balance!.reset();
    // CampusVisitors has already interpolated and separated overlapping arrivals.
    // A packet may describe either end of that motion, even after it has stopped.
    const root = visitor.parent;
    if (!active || !root) {
      gait.reset();
      return;
    }
    const { x, y, z } = root.position;
    const yaw = -root.rotation.y;
    const dx = x - position.x,
      dz = z - position.z;
    const distance = Math.hypot(dx, dz);
    position.x = x;
    position.z = z;
    position.yaw = yaw;
    // The carrier sits 25 mm above the transmitted support. A peer may be
    // on a bridge or an upper floor, well above the observer's terrain.
    const height = y - 0.025;
    // Streaming can replace the index. Match the visitor's level rather
    // than the observer's floor, including the landing between two packets.
    walks = site?.walks?.nearby(x, z) ? site.walks : undefined;
    support = walks?.sample(x, z, 0, height);
    ground.library = !!site && !support && onLibraryFlight(x, z, height);
    ground.decline = ground.library && Math.cos(yaw + library.yaw) < -0.85;
    ground.walks = walks;
    ground.stair = support?.deck.count ? support.deck : undefined;
    const rise = (support?.y ?? height) - level;
    level = support?.y ?? height;
    // Walker caps elapsed time at 180 ms after leaving the view or resuming.
    if (dt >= 0.18) gait.reset();
    // A 5 Hz packet can catch up faster than a local sprint. Keep the
    // distance, allowing extra stride time only within a 200 ms sprint update.
    const seconds = distance <= 2 && distance <= 20 * dt ? Math.max(dt, distance / 11) : dt;
    const frame = gait.sample(position, seconds, level);
    if (!frame.dt || distance || rise) {
      slopeX = slopeZ = 0;
      // Sample the cross slope once, only when the ground matches this
      // storey. Else use the observed gradient of the interpolated support.
      if (Math.abs(terrainHeight(x, z) - level) < 0.02) {
        slopeX = (terrainHeight(x + 0.15, z) - terrainHeight(x - 0.15, z)) / 0.3;
        slopeZ = (terrainHeight(x, z + 0.15) - terrainHeight(x, z - 0.15)) / 0.3;
        if (Math.hypot(slopeX, slopeZ) > 0.5) slopeX = slopeZ = 0;
      } else if (frame.dt && distance > 0.01 && Math.abs(rise) <= 0.6 * distance) {
        const grade = rise / (distance * distance);
        slopeX = dx * grade;
        slopeZ = dz * grade;
      }
    }
    return frame;
  }
  function pose(frame: HeroGait) {
    balance!.pose(frame);
    legs!.pose(frame, ground);
    // Finish the last two plants even when the observer's camera has stopped.
    return gait.settling;
  }
  return { sample, pose };
}
