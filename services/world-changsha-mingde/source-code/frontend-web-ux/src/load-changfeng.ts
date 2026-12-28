import { changfengDrop } from "./changfeng-drop";
import { jetLanding } from "./jet-landing";
import { MathUtils } from "three";
import type { AirPose } from "./flight-transition";
import { playerModel } from "@libraries/xmu-traveler/player";
import { changfeng } from "@libraries/xmu-traveler/changfeng";
import { decodeChangfeng } from "./changfeng-transfer";
import { withChangfengHover } from "./changfeng-hover";
import { bootSurface, bootSurfaceRegion, surface } from "./navigation";
import { fieldStairContact } from "./field-plan";
import { downloads } from "./download";
import pack from "./assets/changfeng.glb?url&kit";

export async function loadChangfeng() {
  const queue = downloads();
  const payload = await queue.get(pack);
  try {
    // The Vite development URL serves the original GLB.
    const model = typeof pack === "string" ? payload : decodeChangfeng(new Uint8Array(payload));
    let pose: AirPose | undefined;
    const stairBlendTime = 0.075;
    let effectTime = 0;
    let effectStep = 0;
    const actor = await playerModel(withChangfengHover(model), (hero, mount) => {
      const equipment = changfeng(hero, mount);
      return {
        ...equipment,
        update(journey) {
          equipment.update(journey, effectTime, effectStep);
        },
      };
    });
    const landing = jetLanding(actor.root);
    const drop = changfengDrop(model, actor.root);
    let rise = 0;
    let gait = false;
    let stairBlend = 0;
    let previousTime: number | undefined;
    const support = (x: number, z: number) => bootSurface(x, z, rise);
    const animate = actor.update.bind(actor);
    return Object.assign(actor, {
      id: "changfeng" as const,
      approach(next?: AirPose, floor = 0) {
        pose = next;
        rise = floor;
      },
      dropSamplePhase() {
        return drop.phase;
      },
      update(...args: Parameters<typeof animate>) {
        landing.restore();
        drop.restore();
        const [journey, time] = args;
        effectStep = MathUtils.clamp(time - effectTime, 0, 0.12);
        effectTime = time;
        const mixerTime = drop.mixerTime(pose, time);
        const action = animate(journey, mixerTime);
        // Only the skeletal mixer follows the stretched descent. The flight
        // bob and thrusters continue to use the real renderer clock.
        if (journey.mode === "fly" && journey.flight && mixerTime !== time) {
          actor.root.position.y +=
            0.04 *
            (Math.sin(2 * time) - Math.sin(2 * mixerTime)) *
            Math.min(1, journey.flight.clearance);
        }
        drop.apply(pose, action, time);
        landing.apply(pose, time, action === "Idle");
        const dt = Math.max(0, time - (previousTime ?? time));
        previousTime = time;
        gait =
          journey.mode === "walk" &&
          !journey.inAir &&
          !pose &&
          (action === "Run" || (gait && actor.settling));
        const stairs = gait ? fieldStairContact(journey.eye.x, journey.eye.z) : undefined;
        stairBlend = !stairs
          ? 0
          : MathUtils.clamp(stairBlend + ((action === "Run" ? 1 : -1) * dt) / stairBlendTime, 0, 1);
        if (journey.mode === "bike" || (!pose && journey.inAir)) {
          landing.reset();
          return action;
        }
        const floor = pose && journey.inAir ? surface(journey.eye.x, journey.eye.z) : journey.feet;
        if (stairs) {
          // Keep the animated hips continuous over the tread edge. The
          // movement capsule and the camera still stand on the physical tread.
          const anchor = stairs.height(journey.eye.x, journey.eye.z, floor, stairBlend);
          landing.raiseRig((anchor ?? floor) - floor);
        }
        if (pose?.phase === "launch")
          landing.resumeLaunch(journey.eye.x, journey.feet, journey.eye.z, dt);
        const stationary =
          journey.mode === "walk" && !journey.inAir && action === "Idle" && journey.speed === 0;
        landing.adapt(
          floor,
          journey.feet,
          support,
          rise,
          gait,
          stairs,
          stairBlend,
          pose?.phase,
          time,
          bootSurfaceRegion,
          stairs ?? fieldStairContact(journey.eye.x, journey.eye.z, landing.bootReach),
          stationary,
        );
        landing.rememberGround(pose?.phase, stationary);
        return action;
      },
      detailed: () => true,
      display(visible: boolean) {
        if (!visible) {
          gait = false;
          stairBlend = 0;
          previousTime = undefined;
          landing.reset();
        }
      },
    });
  } catch (e) {
    queue.discard(pack);
    throw e;
  }
}
