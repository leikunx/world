import "./haiyun-door-view.css";
import { diningCos, diningSin } from "./haiyun-dining-plan";
import { angleDiff, type Game, type Point } from "./game";
import { haiyunDiningTarget } from "./haiyun-dining-address";
import { haiyunWingForKey, haiyunWings } from "./haiyun-wings";
import { terrainHeight } from "./relief";

const secondDiningKey = "b390043";

type Entrance = {
  key: string;
  name: string;
  approach: Point;
  door: Point;
  outwardX: number;
  outwardZ: number;
  halfWidth: number;
  pitch: number;
};

const entrances: Entrance[] = haiyunWings.map(({ key, name, approach, door, block }) => ({
  key,
  name,
  approach,
  door,
  outwardX: Math.sin(block[2]),
  outwardZ: Math.cos(block[2]),
  halfWidth: 2.55,
  pitch: -0.12,
}));

const secondDining = haiyunDiningTarget(secondDiningKey);
if (secondDining?.entrance) {
  entrances.push({
    key: secondDiningKey,
    name: secondDining.name,
    approach: secondDining,
    door: secondDining.entrance,
    outwardX: diningSin,
    outwardZ: diningCos,
    halfWidth: 3.4,
    pitch: secondDining.pitch ?? 0,
  });
}

const approachRange = 10;
const entranceXs = entrances.map(({ approach }) => approach.x);
const entranceZs = entrances.map(({ approach }) => approach.z);
const entranceBounds = {
  minX: Math.min(...entranceXs) - approachRange,
  maxX: Math.max(...entranceXs) + approachRange,
  minZ: Math.min(...entranceZs) - approachRange,
  maxZ: Math.max(...entranceZs) + approachRange,
};

function entranceKey(key?: string) {
  if (!key) return;
  return (
    haiyunWingForKey(key)?.key ??
    (haiyunDiningTarget(key)?.key === secondDiningKey ? secondDiningKey : undefined)
  );
}

export function isHaiyunDoorViewKey(key?: string) {
  return !!entranceKey(key);
}

function clearEntranceView(game: Game, entrance: Entrance) {
  const { x, z } = game.player;
  const { door, outwardX, outwardZ } = entrance;
  // Stop short of the modeled door. A closed dorm door remains a solid wall.
  const dx = door.x + outwardX * 0.88 - x;
  const dz = door.z + outwardZ * 0.88 - z;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.35));
  for (let i = 0; i <= steps; i++) {
    const px = x + (dx * i) / steps;
    const pz = z + (dz * i) / steps;
    if (game.solid(px, pz, 0.34) || game.touchesCar(px, pz)) return false;
    if (game.walks?.nearby(px, pz)) {
      const y = game.walks.sample(px, pz)?.y ?? game.kerbHeight?.(px, pz) ?? terrainHeight(px, pz);
      if (game.walks.blocked(px, pz, y + 0.04, y + 1.78, 0.34)) return false;
    }
  }
  return !game.loadedAt || game.loadedAt(door);
}

export function haiyunDoorViewAt(game: Game, arrivalKey?: string): Entrance | undefined {
  const { x, z } = game.player;
  const { minX, maxX, minZ, maxZ } = entranceBounds;
  if (x < minX || x > maxX || z < minZ || z > maxZ) return;
  if (!game.walkingOnGround || game.underground || game.footSupport?.floor) return;
  if (game.loadedAt && !game.loadedAt(game.player)) return;

  const arrived = entranceKey(arrivalKey);
  let nearest: Entrance | undefined;
  let first = Infinity;
  let second = Infinity;
  for (const entrance of entrances) {
    const { approach, door, outwardX, outwardZ, halfWidth } = entrance;
    if (Math.abs(x - approach.x) > approachRange || Math.abs(z - approach.z) > approachRange)
      continue;
    const dx = x - door.x;
    const dz = z - door.z;
    const outward = dx * outwardX + dz * outwardZ;
    const across = dx * outwardZ - dz * outwardX;
    const approachDepth = (approach.x - door.x) * outwardX + (approach.z - door.z) * outwardZ;
    if (outward < 0.54 || outward > approachDepth + 1.15 || Math.abs(across) > halfWidth) continue;

    const distance = Math.hypot(x - approach.x, z - approach.z);
    if (entrance.key === arrived && distance <= 1.4)
      return clearEntranceView(game, entrance) ? entrance : undefined;
    if (distance < first) {
      second = first;
      first = distance;
      nearest = entrance;
    } else if (distance < second) {
      second = distance;
    }
  }
  // Mid-court can be ambiguous. A blocked porch cannot suggest the opposite wing.
  if (nearest && second - first > 0.55 && clearEntranceView(game, nearest)) return nearest;
}

export function lookAtHaiyunDoor(game: Game, key: string, arrivalKey?: string) {
  const entrance = haiyunDoorViewAt(game, arrivalKey);
  if (!entrance || entrance.key !== key) return false;
  const yaw = Math.atan2(entrance.door.x - game.player.x, game.player.z - entrance.door.z);
  game.view += angleDiff(yaw, game.view);
  game.pitch = entrance.pitch;
  game.manualView = 1.8;
  return true;
}

export function createHaiyunDoorView(game: Game, parent: HTMLElement, wake: () => void) {
  const button = document.createElement("button");
  button.id = "haiyun-door-view";
  button.type = "button";
  button.textContent = "看入口";
  button.hidden = true;
  button.onkeydown = (event) => {
    // Keep the game's Space binding from cancelling native button activation.
    if (event.code === "Space") event.stopPropagation();
  };
  parent.append(button);

  let available = false;
  let arrivalKey: string | undefined;
  function current() {
    return available && !document.hidden && !document.querySelector("dialog[open]");
  }
  function render() {
    const entrance = current() ? haiyunDoorViewAt(game, arrivalKey) : undefined;
    if (button.dataset.entrance === entrance?.key) return;
    button.hidden = !entrance;
    if (entrance) {
      button.dataset.entrance = entrance.key;
      button.title = entrance.name;
    } else {
      delete button.dataset.entrance;
      button.removeAttribute("title");
    }
  }
  button.onclick = () => {
    const key = button.dataset.entrance;
    if (key && current() && lookAtHaiyunDoor(game, key, arrivalKey)) wake();
    else render();
  };
  return {
    update(enabled: boolean, destinationKey?: string) {
      available = enabled;
      arrivalKey = destinationKey;
      render();
    },
  };
}
