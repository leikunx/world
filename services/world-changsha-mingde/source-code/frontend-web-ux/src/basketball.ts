import * as T from "three";
import { basketball } from "./fixtures";
import { gameCenter, threshold } from "./gym-plan";
import { courtTop, netPull, indoorPull, practice, rim } from "./basketball-plan";
import { drill } from "./basketball-motion";
import { teamBatches } from "./basketball-players";

// Both venues reuse the same five instanced draws. Only groups close
// enough to see keep the campus awake. The aerial view has no live players.
export function createBasketball(low: boolean, slab?: T.BufferGeometry) {
  const root = new T.Group();
  root.name = "篮球场 · 传接球与投篮";
  root.position.set(basketball[0], courtTop, basketball[1]);
  root.rotation.y = basketball[2];
  const players = teamBatches(root, low, slab);
  const games = [
    { ...practice, dir: 1 },
    { x: -9, z: -16 + rim, dir: -1 },
    { x: -9, z: 48 - rim, dir: 1 },
  ].map((location, i) => {
    const play = drill();
    play.advance(2.04 * i);
    return { ...location, play };
  });
  const hall = [{ x: 0, z: -rim, dir: 1, play: drill() }];
  let main = games[0]!.play,
    inside = false;
  // Remember only plays requested by the visitor. Either court can be
  // paused off screen without losing a shot or waking the other venue.
  const requested = new Map<typeof main, "waiting" | "playing">();
  const eye = new T.Vector3(),
    ahead = new T.Vector3(),
    inv = new T.Quaternion();
  let previous: number | undefined,
    canShoot = false;
  root.visible = false;
  function tick(seconds: number, dusk: boolean, view: T.Camera, indoor = false) {
    const delta = previous === undefined ? 0 : Math.min(0.1, Math.max(0, seconds - previous));
    previous = seconds;
    root.visible = canShoot = false;
    indoorPull.value = netPull.value = 0;
    if (indoor !== inside) {
      inside = indoor;
      if (indoor) {
        root.position.set(gameCenter.x, threshold + 0.01, gameCenter.z);
        root.rotation.y = Math.PI / 2;
      } else {
        root.position.set(basketball[0], courtTop, basketball[1]);
        root.rotation.y = basketball[2];
      }
      main = (indoor ? hall : games)[0]!.play;
    }
    if (!(view instanceof T.PerspectiveCamera)) return false;
    root.getWorldQuaternion(inv).invert();
    root.worldToLocal(view.getWorldPosition(eye));
    view.getWorldDirection(ahead).applyQuaternion(inv);
    if (Math.abs(eye.y) > 15) return false;
    players.start(dusk, indoor);
    for (const [n, game] of (indoor ? hall : games).entries()) {
      const { x, z, dir, play } = game;
      const dx = x - eye.x,
        dz = z + dir * 3 - eye.z;
      const d = Math.hypot(dx, dz, eye.y);
      if (d > (low ? 31 : 39) || dx * ahead.x + dz * ahead.z - eye.y * ahead.y < -5) continue;
      root.visible = true;
      play.advance(delta);
      const frame = play.frame();
      if (n === 0) {
        canShoot = true;
        if (play.ready() && requested.has(play)) {
          // A tap during the demonstration belongs to the next catch.
          // Hold only one request until the ball is back in play.
          if (requested.get(play) === "waiting" && play.shoot()) requested.set(play, "playing");
          else requested.delete(play);
        }
        (indoor ? indoorPull : netPull).value = frame.spring;
      }
      players.place(x, z, dir);
      for (let i = 0; i < (n === 0 ? 4 : 3); i++) players.actor(i, frame, n);
      players.ball(frame);
    }
    if (root.visible) players.finish();
    return root.visible;
  }
  return {
    root,
    tick,
    ready: () => canShoot && main.ready(),
    visible: () => canShoot,
    pending: () => canShoot && requested.has(main),
    waiting: () => canShoot && requested.get(main) === "waiting",
    shoot() {
      if (!canShoot || requested.has(main)) return false;
      requested.set(main, main.shoot() ? "playing" : "waiting");
      return true;
    },
    score: () => main.score(),
  };
}
