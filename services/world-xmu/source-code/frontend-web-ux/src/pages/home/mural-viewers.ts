import type { PerspectiveCamera } from "three";
import { Crowd, Walker } from "./crowd";
import { angleDiff, clamp, type Game, type Point } from "./game";
import { boreLength, borePoint, boreStation, muralY, wallPoint } from "./mural-space";
import { tunnelFloor, tunnelYaw } from "./relief";
import { onWalk, type Walk } from "./walking-routes";

const c = Math.cos(tunnelYaw);
const s = Math.sin(tunnelYaw);
const [portalX, , portalZ] = borePoint(0, 0, 0);
// Pedestrians need only the midpoint projection. Loading the full
// illustrated directory would add a request to every campus visit.
export const dragonBoatFrame = { station: boreLength / 2, side: 1, width: 2.135 * 1.993 };
const dragonBoat = dragonBoatFrame;
const [artX, artY, artZ] = wallPoint(dragonBoat, 0.5, muralY);
const [lookX, , lookZ] = wallPoint(dragonBoat, 0.21, muralY);
const artRight = rightAt(artX, artZ);
const firstStation = dragonBoat.station + dragonBoat.width / 2 + 1.28;
const viewingStation = firstStation + 0.84;
const span = 14.8;
const radius = 0.23;
const half = span + Math.PI * radius;
const pace = 0.72;

function rightAt(x: number, z: number) {
  return (x - portalX) * s + (z - portalZ) * c;
}

function closeTo(person: Point, origin: Point, metres: number) {
  return (person.x - origin.x) ** 2 + (person.z - origin.z) ** 2 < metres * metres;
}

function shoulder(right: number): Walk {
  const [x, , z] = borePoint(firstStation + span / 2, right, 0);
  return { place: "tunnel", x, z, dx: c, dz: -s, span, radius, half, count: 1 };
}

class MuralViewer extends Walker {
  override cruise = pace;
  viewed = false;
  gaze = 0;

  constructor(
    id: number,
    right: number,
    readonly stagger: number,
  ) {
    super(shoulder(right), id, 0);
    this.progress = half + span - 2.4 - stagger;
    onWalk(this.route, this.progress, this);
    this.yaw = Math.atan2(-c, -s);
    this.vx = -c * pace;
    this.vz = s * pace;
    this.pace = pace;
  }

  beforeStep(station: number, yieldForPassage: boolean) {
    if (station > viewingStation + 2.6) this.viewed = false;
    const leg = this.progress % (2 * half);
    if (
      !this.viewed &&
      this.direction === 1 &&
      leg >= half &&
      station > firstStation &&
      station <= viewingStation
    ) {
      this.viewed = true;
      if (!yieldForPassage) this.pause = 3.1 + this.stagger;
    }
    if (yieldForPassage) this.pause = 0;
  }

  afterStep(dt: number) {
    const station = boreStation(this.x, this.z);
    const look = Math.atan2(lookX - this.x, this.z - lookZ);
    const turn = angleDiff(look, this.yaw);
    if (this.pause > 0 && this.pace < 0.34) this.yaw += clamp(turn, -dt * 2.4, dt * 2.4);
    const attention = station < viewingStation + 3.7 && !this.avoiding && !this.alert ? 1 : 0;
    const head = clamp(turn, -0.56, 0.56) * attention;
    this.gaze += (head - this.gaze) * Math.min(1, dt * 4);
  }
}

export function muralGlance(person: Walker) {
  return person instanceof MuralViewer ? person.gaze : 0;
}

export class MuralCrowd extends Crowd {
  readonly viewers: readonly [MuralViewer, MuralViewer];
  private readonly eye = { x: 0, y: 0, z: 0, station: 0, right: 0 };
  private facingArt = false;
  private walkingView = false;

  constructor(lines?: Walk[]) {
    super(lines);
    this.addSanjiaStudent();
    const id = this.people.length;
    this.viewers = [new MuralViewer(id, 1.76, 0), new MuralViewer(id + 1, 2.69, 0.32)];
    this.people.push(...this.viewers);
  }

  observe(camera: PerspectiveCamera, walkingView: boolean) {
    this.facingArt = false;
    this.walkingView = walkingView;
    const { x, y, z } = camera.position;
    if (
      Math.abs(x - artX) > 16 ||
      Math.abs(z - artZ) > 9 ||
      y < tunnelFloor + 0.32 ||
      y > tunnelFloor + 4.5
    )
      return false;
    const view = camera.matrixWorldInverse.elements;
    const lens = camera.projectionMatrix.elements;
    const depth = -(artX * view[2]! + artY * view[6]! + artZ * view[10]! + view[14]!);
    const screenX = (artX * view[0]! + artY * view[4]! + artZ * view[8]! + view[12]!) * lens[0]!;
    const screenY = (artX * view[1]! + artY * view[5]! + artZ * view[9]! + view[13]!) * lens[5]!;
    if (depth <= 0 || Math.abs(screenX) > 0.87 * depth || Math.abs(screenY) > 0.91 * depth)
      return false;
    this.eye.x = x;
    this.eye.y = y;
    this.eye.z = z;
    this.eye.station = boreStation(x, z);
    this.eye.right = rightAt(x, z);
    this.facingArt = this.eye.right < artRight;
    return this.facingArt;
  }

  obscuresDragonBoat(person: Pick<Walker, "tunnel" | "scale" | "x" | "z">) {
    if (!this.facingArt || !person.tunnel || !closeTo(person, this.eye, 1.7)) return false;
    const fraction = (rightAt(person.x, person.z) - this.eye.right) / (artRight - this.eye.right);
    if (fraction < -0.07 || fraction >= 1) return false;
    const rayHeight = this.eye.y + (artY - this.eye.y) * fraction - tunnelFloor;
    if (rayHeight < 0 || rayHeight > 1.8 * person.scale + 0.07) return false;
    const station = this.eye.station + (dragonBoat.station - this.eye.station) * fraction;
    const width = dragonBoat.width * Math.max(0, fraction);
    const body = 0.33 * person.scale;
    // At this depth an ordinary subject away from the lens only covers
    // part of the painting. A close body can cover its centre and both sides.
    return (
      width * 0.5 < body * 2 &&
      Math.abs(boreStation(person.x, person.z) - station) < body + width * 0.12
    );
  }

  override step(dt: number, game?: Game) {
    if (dt <= 0) return;
    const [inside, outside] = this.viewers;
    const drift = inside.progress - outside.progress - 0.22;
    const stagger = drift - 2 * half * Math.round(drift / (2 * half));
    const paceCorrection = clamp(stagger * 0.22, -0.19, 0.19);
    inside.cruise = pace - paceCorrection;
    outside.cruise = pace + paceCorrection;
    for (const person of this.viewers) {
      const station = boreStation(person.x, person.z);
      const playerNear = !!game?.underground && closeTo(person, game.subject, 2.1);
      const cameraNear = this.walkingView && this.facingArt && closeTo(person, this.eye, 2.0);
      person.beforeStep(station, playerNear || cameraNear);
      if (cameraNear && this.obscuresDragonBoat(person)) {
        // Step along the shoulder away from the lens. The standard crowd
        // solver still handles separation, the kerb and player contact.
        const away = station >= this.eye.station ? 1 : -1;
        person.vx += dt * 12 * away * c;
        person.vz -= dt * 12 * away * s;
      }
    }
    super.step(dt, game);
    for (const person of this.viewers) person.afterStep(dt);
  }
}
