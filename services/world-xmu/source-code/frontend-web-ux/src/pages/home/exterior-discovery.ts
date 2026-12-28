type ExteriorWalker = {
  subject: { x: number; z: number };
  relocations: number;
  walkingOnGround: boolean;
  underground: boolean;
  footSupport?: { floor: number };
};

type Frontage = {
  key: string;
  x: number;
  z: number;
  alongX: number;
  alongZ: number;
  length: number;
};

// The visible south window wall in the game outline for 1587334105.
const wallStart = { x: 1265.7, z: -861.5 };
const wallX = 1291.3 - wallStart.x;
const wallZ = -868.2 - wallStart.z;
const length = Math.hypot(wallX, wallZ);
const frontages: readonly Frontage[] = [
  {
    key: "osm-1587334105",
    ...wallStart,
    alongX: wallX / length,
    alongZ: wallZ / length,
    length,
  },
];
const discoveryKeys = new Set(frontages.map(({ key }) => key));
const approachDepth = 18;
const observationDepth = 5.5;
const invitationDepth = 11;
const sideMargin = 4;
const minimumWalk = 4.5;

export function requiresExteriorDiscovery(key: string) {
  return discoveryKeys.has(key);
}

function depthFromWall(frontage: Frontage, x: number, z: number, margin = 0) {
  const dx = x - frontage.x;
  const dz = z - frontage.z;
  const along = dx * frontage.alongX + dz * frontage.alongZ;
  const outward = dz * frontage.alongX - dx * frontage.alongZ;
  return along >= -margin && along <= frontage.length + margin && outward >= 0 ? outward : Infinity;
}

function outdoors(game: ExteriorWalker) {
  return game.walkingOnGround && !game.underground && !game.footSupport?.floor;
}

export class ExteriorDiscovery {
  private frontage?: Frontage;
  private relocation = -1;
  private lastX = 0;
  private lastZ = 0;
  private walkedX = 0;
  private walkedZ = 0;
  private farthestOutward = 0;
  private reached = false;

  step(game: ExteriorWalker, moving: boolean) {
    const { x, z } = game.subject;
    const frontage = frontages.find(
      (front) => depthFromWall(front, x, z, sideMargin) <= approachDepth,
    );
    if (!frontage || !outdoors(game)) {
      this.frontage = undefined;
      return;
    }
    if (frontage !== this.frontage || game.relocations !== this.relocation) {
      this.frontage = frontage;
      this.relocation = game.relocations;
      this.walkedX = this.walkedZ = this.farthestOutward = 0;
      this.reached = false;
    } else if (moving && !this.reached) {
      // Only input-driven ground steps count. Net displacement ignores shuffling in place.
      this.walkedX += x - this.lastX;
      this.walkedZ += z - this.lastZ;
      const outward = this.walkedZ * frontage.alongX - this.walkedX * frontage.alongZ;
      this.farthestOutward = Math.max(this.farthestOutward, outward);
      // A visitor who backed up for a better view can also approach from there.
      const approached = this.farthestOutward - outward >= minimumWalk;
      this.reached =
        (approached || Math.hypot(this.walkedX, this.walkedZ) >= minimumWalk) &&
        depthFromWall(frontage, x, z) <= observationDepth;
    }
    this.lastX = x;
    this.lastZ = z;
  }

  keyAt(game: ExteriorWalker) {
    const frontage = this.frontage;
    if (!this.reached || !frontage || game.relocations !== this.relocation || !outdoors(game))
      return;
    const { x, z } = game.subject;
    if (depthFromWall(frontage, x, z, sideMargin) <= invitationDepth) return frontage.key;
  }
}
