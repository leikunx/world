import { MathUtils, type PerspectiveCamera } from "three";
import type { Game } from "./game";
import type { QinyeChair } from "./qinye-seat";
import { terrainHeight, tunnelFloor, tunnelZ, tunnelYaw } from "./relief";
import { boreRadius } from "./mural-space";
import { angleBetween, narrowBoom, shoulderTurns } from "./slope-camera";

export const seatedEye = 1.22;
const turns = [...shoulderTurns, 1.58, 1.85, 2.18, 2.6, Math.PI];
// Frame the table from the gallery side looking out through the columns.
const arcadeView = 2.71;

type SeatedBoom = { chair: QinyeChair; bearing: number; reach: number };

export function qinyeCamera(
  game: Game,
  camera: PerspectiveCamera,
  chair: QinyeChair,
  previous: SeatedBoom | undefined,
  dt: number,
) {
  const { x, z, y } = chair;
  const eye = y + seatedEye;
  const view = game.view + arcadeView;
  const fov = camera.aspect < 1 ? 74 : 62;
  if (fov !== camera.fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  const blocked = (cx: number, cy: number, cz: number, radius: number) => {
    // The seat inside the bore is below the hillside. Its camera stays
    // inside the painted arch, clear of the floor and both curved walls.
    if (game.underground) {
      const above = cy - tunnelFloor;
      const side = Math.abs(cz - tunnelZ(cx)) * Math.cos(tunnelYaw);
      return (
        above < radius ||
        above + radius >= 4.71 ||
        side + radius + 0.04 >= boreRadius(above + radius)
      );
    }
    const clearance = cy - terrainHeight(cx, cz);
    return (
      clearance < 0.27 || !!game.walks?.camera(cx, cz, cy) || game.solid(cx, cz, radius, clearance)
    );
  };
  const probe = (turn: number, reach: number, radius = 0.16) => {
    const angle = view + turn;
    return blocked(
      x - Math.sin(angle) * reach,
      eye + reach * 0.21,
      z + Math.cos(angle) * reach,
      radius,
    );
  };
  const sight = (turn: number, reach: number, torsoOnly = false) => {
    const angle = view + turn;
    const dx = -Math.sin(angle);
    const dz = Math.cos(angle);
    const elevation = eye + reach * 0.21;
    // Keep at least the seated torso clear of the white tabletop and pillars.
    const target = y + (torsoOnly ? 1.11 : 0.94);
    for (let back = 0.14; back < reach; back += 0.14) {
      if (
        blocked(x + dx * back, MathUtils.lerp(target, elevation, back / reach), z + dz * back, 0.06)
      )
        return 0;
    }
    return reach;
  };
  const previousBoom =
    previous?.chair === chair
      ? {
          turn: angleBetween(previous.bearing, view),
          reach: previous.reach,
        }
      : undefined;
  const boom = game.roomView
    ? undefined
    : narrowBoom(
        2.55,
        previousBoom,
        dt,
        probe,
        sight,
        (turn, reach) => probe(turn, reach, 0.03),
        turns,
      );
  game.closeCamera = !!boom && boom.reach < 0.48;
  if (!boom || game.closeCamera) {
    camera.position.set(x, eye, z);
    camera.lookAt(x + Math.sin(game.view), eye - Math.tan(game.pitch), z - Math.cos(game.view));
    return;
  }
  const bearing = view + boom.turn;
  camera.position.set(
    x - Math.sin(bearing) * boom.reach,
    eye + boom.reach * 0.21,
    z + Math.cos(bearing) * boom.reach,
  );
  const lead = Math.min(0.82, boom.reach * 0.28) * (1 - Math.abs(boom.turn) / Math.PI);
  camera.lookAt(
    x + Math.sin(view) * lead,
    y + 1.32 - Math.sin(game.pitch) * 0.28,
    z - Math.cos(view) * lead,
  );
  return { chair, bearing, reach: boom.reach };
}
