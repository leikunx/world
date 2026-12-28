import { boreLength, borePoint, boreStation } from "./mural-space";
import { tunnelZ } from "./relief";

export const furongTunnelLandmarkId = 16;
// Trailing edges of the first painted panels when walking into the game bore.
// The test checks these thresholds against the mural catalog without loading
// that catalog on the main walking route.
export const furongTunnelMuralStations = { west: 9.67, east: 991.09 } as const;
export const furongTunnelCrossingCue = "芙蓉隧道 · 已徒步穿过";

type Portal = "west" | "east";
type Foot = { x: number; z: number; underground: boolean };

const [westX, , westZ] = borePoint(0, 0, 0);
const [eastX, , eastZ] = borePoint(boreLength, 0, 0);

export function furongTunnelPortalNear(x: number, z: number): Portal | undefined {
  if (x <= westX && Math.hypot(x - westX, z - westZ) < 16) return "west";
  if (x >= eastX && Math.hypot(x - eastX, z - eastZ) < 16) return "east";
}

function portalCrossing(outside: Foot, inside: Foot): Portal | undefined {
  const side = outside.x < westX ? "west" : outside.x > eastX ? "east" : undefined;
  if (!side) return;
  const x = side === "west" ? westX : eastX;
  if (side === "west" ? inside.x < x : inside.x > x) return;
  const fraction = (x - outside.x) / (inside.x - outside.x);
  const z = outside.z + fraction * (inside.z - outside.z);
  if (Math.abs(z - tunnelZ(x)) < 4) return side;
}

export class FurongTunnelProgress {
  private entry?: Portal;
  private last?: Foot;
  private relocation?: number;
  private crossed = false;

  get completed() {
    return this.crossed;
  }

  interrupt() {
    this.entry = undefined;
    this.last = undefined;
  }

  restore(completed = false) {
    this.crossed = completed;
    this.interrupt();
    this.relocation = undefined;
  }

  step(
    from: Foot,
    to: Foot,
    relocations: number,
    visited: Set<number>,
  ): "discovered" | "crossed" | undefined {
    if (!from.underground && !to.underground) {
      this.interrupt();
      return;
    }
    const previous = this.last;
    if (
      this.relocation !== relocations ||
      (previous && (previous.x !== from.x || previous.z !== from.z))
    ) {
      this.entry = undefined;
    }
    this.relocation = relocations;
    this.last = undefined;
    // Actual walk substeps cover only a fraction of a metre.
    if (Math.hypot(to.x - from.x, to.z - from.z) > 1) {
      this.entry = undefined;
      return;
    }
    if (!from.underground) {
      this.entry = to.underground ? portalCrossing(from, to) : undefined;
    } else if (!to.underground) {
      const exit = portalCrossing(to, from);
      const entry = this.entry;
      this.entry = undefined;
      if (!this.crossed && entry && exit && exit !== entry) {
        this.crossed = true;
        return "crossed";
      }
    }
    if (this.entry) this.last = to;
    if (!from.underground || !to.underground || visited.has(furongTunnelLandmarkId)) return;

    const before = boreStation(from.x, from.z);
    const after = boreStation(to.x, to.z);
    const { west, east } = furongTunnelMuralStations;
    if ((before < west && after >= west) || (before > east && after <= east)) {
      visited.add(furongTunnelLandmarkId);
      return "discovered";
    }
  }
}
