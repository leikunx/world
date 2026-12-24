import * as T from "three";
import { coachwork } from "./sport-body";
import { createSportWheels } from "./sport-wheels";

// The registration is drawn once. Both ends of the car share one atlas and draw.
function plates(body: T.Group, lettering: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#101923";
  ctx.fillRect(0, 0, 512, 144);
  const fill = ctx.createLinearGradient(0, 0, 0, 144);
  fill.addColorStop(0, "#e7fffc");
  fill.addColorStop(1, "#5de4ae");
  ctx.fillStyle = fill;
  ctx.fillRect(7, 7, 498, 130);
  ctx.textAlign = "center";
  ctx.fillStyle = "#101b25";
  ctx.font = "900 84px system-ui";
  ctx.fillText(lettering, 256, 104, 458);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  const mount = new T.InstancedMesh(
    new T.PlaneGeometry(0.545, 0.155),
    new T.MeshBasicMaterial({ map, toneMapped: false }),
    2,
  );
  mount.setMatrixAt(0, new T.Matrix4().makeRotationY(Math.PI).setPosition(0, 0.313, -2.353));
  mount.setMatrixAt(1, new T.Matrix4().makeTranslation(0, 0.481, 2.329));
  mount.name = lettering;
  body.add(mount);
}

function contact(root: T.Group) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const shade = ctx.createRadialGradient(64, 64, 5, 64, 64, 64);
  shade.addColorStop(0, "#0c1021d9");
  shade.addColorStop(0.6, "#11162b85");
  shade.addColorStop(1, "#11162b00");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 128, 128);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(3.95, 6.62),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);
}

export function sportsCoupe(lettering: string, dusk: { value: number }, color = 0xdc1124) {
  const root = new T.Group(),
    body = new T.Group();
  root.name = "Electric sports coupe";
  body.name = "Sprung chassis";
  root.add(body);
  const lights = coachwork(body, color, dusk);
  const wheel = createSportWheels(root);
  contact(root);
  plates(body, lettering);
  let previousSpeed = 0;
  return {
    root,
    update(angle: number, steer: number, speed: number, dt: number, reduced: boolean) {
      wheel(angle, steer);
      const slowing = Math.abs(speed) < Math.abs(previousSpeed) - 0.001;
      lights(slowing || !speed);
      // The chassis can dip under braking without moving the tyre contacts.
      const acceleration = dt ? (speed - previousSpeed) / dt : 0;
      previousSpeed = speed;
      const pitch = reduced || !speed ? 0 : T.MathUtils.clamp(acceleration * 0.0007, -0.016, 0.012);
      const roll = reduced ? 0 : steer * Math.min(0.024, Math.abs(speed) * 0.0015);
      body.rotation.x = speed ? T.MathUtils.damp(body.rotation.x, pitch, 9, dt) : 0;
      body.rotation.z = speed ? T.MathUtils.damp(body.rotation.z, roll, 8, dt) : 0;
    },
  };
}
