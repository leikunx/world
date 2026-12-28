import type { Game } from "./game";
import { physicsRoom, physicsSeat } from "./physics-seat-plan";
import { apartments } from "./public-places";

const cos = Math.cos(apartments.yaw);
const sin = Math.sin(apartments.yaw);
const invitation =
  `来游戏里一起上${physicsRoom.course}课吧！我们在厦大思明校区的` +
  `${apartments.title} ${physicsRoom.floor} 楼 ${physicsRoom.code} 教室碰面。` +
  "从海韵学生公寓西门进，绕过车架东端。穿过双塔拱门后往里走一步，" +
  "左转沿南廊到中央楼梯。上到二楼，从楼梯平台右转进教室。";

export function physicsInviteText(game: Game): string | undefined {
  const {
    walks,
    player: { x, z },
  } = game;
  if (!walks) return;

  // Other teaching wings also have a room with this number.
  const dx = x - apartments.x;
  const dz = z - apartments.z;
  const u = dx * cos - dz * sin;
  const v = dx * sin + dz * cos;
  if (Math.abs(u) > apartments.width / 2 || v < -apartments.depth || v > 0) return;

  const seatedY = game.seated ? game.height : undefined;
  const support =
    seatedY === undefined ? game.footSupport : walks.sample(x, z, physicsRoom.floor, seatedY);
  if (!support || support.floor !== physicsRoom.floor || support.deck.count) return;
  const y = seatedY ?? support.y;
  if (Math.abs(y - physicsSeat.floorY) >= 0.05) return;
  if (walks.roomAt(x, z, y)?.code === physicsRoom.code) return invitation;
}
