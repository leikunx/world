import type { Game } from "./game";

// The frame loop already maintains these values. Nothing is serialized or
// scheduled for ordinary motion, elapsed time, menu pauses or a camera pan.
export function checkpoints(game: Game, save: (immediate: boolean) => boolean) {
  let moves = game.relocations,
    driving = game.driving,
    biking = game.biking,
    boating = game.boating,
    seated = game.seated,
    car = game.carModel,
    character = game.character,
    clothes = game.outfit,
    styles = game.styles,
    mech = game.mechSkin,
    experiences = game.experiences.length,
    sites = game.visited.size,
    tunnel = game.furongTunnelCrossed;
  function reset() {
    moves = game.relocations;
    driving = game.driving;
    biking = game.biking;
    boating = game.boating;
    seated = game.seated;
    car = game.carModel;
    character = game.character;
    clothes = game.outfit;
    styles = game.styles;
    mech = game.mechSkin;
    experiences = game.experiences.length;
    sites = game.visited.size;
    tunnel = game.furongTunnelCrossed;
  }
  function tick(_seconds: number, _paused = false, required = false) {
    if (
      !required &&
      moves === game.relocations &&
      driving === game.driving &&
      biking === game.biking &&
      boating === game.boating &&
      seated === game.seated &&
      car === game.carModel &&
      character === game.character &&
      clothes === game.outfit &&
      styles === game.styles &&
      mech === game.mechSkin &&
      experiences === game.experiences.length &&
      sites === game.visited.size &&
      tunnel === game.furongTunnelCrossed
    )
      return;
    reset();
    return save(required);
  }
  return { tick, reset };
}
