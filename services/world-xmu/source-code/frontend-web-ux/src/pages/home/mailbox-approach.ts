import type { Game } from "./game";

// Use the modeled front paving and its immediate approach, clear of the rear annex.
const angle = 0.39;
const cos = Math.cos(angle);
const sin = Math.sin(angle);

export function canOpenMailbox(game: Game) {
  if (!game.walkingOnGround || game.underground || game.footSupport?.floor) return false;
  const x = game.player.x + 1147.55;
  const z = game.player.z + 349.95;
  const across = x * cos - z * sin;
  const front = x * sin + z * cos;
  return Math.abs(across) <= 7 && front >= 3.1 && front <= 11.5;
}
