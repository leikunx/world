import { southGate } from "./fixtures";
import type { State } from "./navigation";

// Metres in the portal frame. Positive v points toward the street.
const [cx, cz, yaw] = southGate;
const c = Math.cos(yaw),
  s = Math.sin(yaw);
export const span = 4.73,
  foldedGap = 3.37,
  motorWidth = 0.438,
  ribs = 9,
  link = 0.774;
export const southSide = (x: number, z: number) => (x - cx) * s + (z - cz) * c;
export const southAcross = (x: number, z: number) => (x - cx) * c - (z - cz) * s;
export function bySouth(x: number, z: number) {
  return (x - cx) ** 2 + (z - cz) ** 2 <= 11.5 ** 2;
}

type Position = Pick<State, "x" | "z" | "altitude">;
export const gateSensor = ({ x, z, altitude }: Position) =>
  altitude < 2.1 && Math.abs(southAcross(x, z)) < span + 0.17 && Math.abs(southSide(x, z)) < 1.05;

// Each cross-link is a fixed length. Horizontal compression rotates it
// on the pivot, lifting its upper end instead of stretching the steel.
export function lattice(openness: number) {
  const gap = foldedGap * openness;
  const first = gap + motorWidth;
  const pitch = (span - first) / ribs;
  return { gap, first, pitch, angle: Math.asin(pitch / link) };
}

export class SouthDoor {
  private travel = 1;
  private target = 1;
  private avoiding = false;
  get opening() {
    return this.target === 1;
  }
  get active() {
    return this.target !== this.travel;
  }
  get openness() {
    return this.travel * this.travel * (3 - 2 * this.travel);
  }
  get phase() {
    return !this.active
      ? this.opening
        ? "open"
        : "closed"
      : this.opening
        ? this.avoiding
          ? "sensor"
          : "opening"
        : "closing";
  }
  toggle(person: Position) {
    if (this.opening && gateSensor(person)) return false;
    this.target = 1 - this.target;
    this.avoiding = false;
    return true;
  }
  open() {
    this.target = 1;
  }
  // Advance after the player's collision-tested move. A person at the
  // threshold reverses both halves before they can reach the occupied strip.
  advance(dt: number, person: Position) {
    if (!this.active) return false;
    if (!this.opening && gateSensor(person)) {
      this.target = 1;
      this.avoiding = true;
    }
    const step = Math.max(0, Math.min(dt, 0.1)) / 3.65;
    this.travel = this.opening ? Math.min(1, this.travel + step) : Math.max(0, this.travel - step);
    return true;
  }
  blocks(x: number, z: number, altitude: number) {
    if (altitude >= 2.1 || Math.abs(x - cx) > 5 || Math.abs(z - cz) > 5) return false;
    const u = Math.abs(southAcross(x, z));
    return (
      u < span + 0.31 && u > foldedGap * this.openness - 0.31 && Math.abs(southSide(x, z)) < 0.615
    );
  }
}
export const southDoor = new SouthDoor();
