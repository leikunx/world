import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { grip, lean, pedal, steering } from "./cycle-pose";
import type { Journey } from "./journey";

function contact() {
  const g = new T.CircleGeometry(1, 28);
  const c = new T.BufferAttribute(new Uint8Array(g.attributes.position!.count * 4), 4, true);
  c.setW(0, 0.46);
  g.setAttribute("color", c);
  const mesh = new T.Mesh(
    g,
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.018;
  return mesh;
}

// The two jet sockets are part of both original rigs. A short tapered
// emissive trail scales with clearance and only changes on existing frames.
function jets(hero: T.Group) {
  const g = new T.CylinderGeometry(0.063, 0.007, 1, 12, 4, true).translate(0, -0.5, 0);
  const v = g.getAttribute("position");
  const rgb = new T.BufferAttribute(new Float32Array(v.count * 3), 3);
  for (let i = 0; i < v.count; i++) {
    const alpha = (1 + v.getY(i)) ** 1.7;
    rgb.setXYZ(i, 0.14 * alpha, 0.76 * alpha, alpha);
  }
  g.setAttribute("color", rgb);
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    blending: T.AdditiveBlending,
    transparent: true,
    opacity: 0.79,
    depthWrite: false,
  });
  return ["Jet_L", "Jet_R"].map((name) => {
    const plume = new T.Mesh(g, material);
    plume.visible = false;
    hero.getObjectByName(name)!.add(plume);
    return plume;
  });
}

// Analytic two-bone solver in bicycle coordinates. Preserve each bone's
// original twist by applying the shortest turn from its animated direction.
function limb(hero: T.Group, side: "R" | "L", arm: boolean) {
  const bone = (name: string) => hero.getObjectByName(name + "_" + side)!;
  const top = bone(arm ? "UpperArm" : "Thigh"),
    lower = bone(arm ? "Forearm" : "Shin"),
    end = bone(arm ? "Hand" : "Boot");
  if (!top || !lower || !end) throw Error("人物骨架缺失");
  const lengths = [lower.position.length(), end.position.length()] as const;
  const saved = [top, lower, end].map((joint) => ({ joint, q: new T.Quaternion() }));
  const a = new T.Vector3(),
    b = new T.Vector3(),
    axis = new T.Vector3(),
    bend = new T.Vector3();
  const start = new T.Vector3(),
    delta = new T.Quaternion(),
    rotation = new T.Quaternion(),
    parent = new T.Quaternion();
  const foot = end.getWorldQuaternion(new T.Quaternion());
  const sign = side === "R" ? 1 : -1;
  const turn = (joint: T.Object3D, child: T.Object3D, target: T.Vector3) => {
    joint.getWorldPosition(start);
    child.getWorldPosition(a).sub(start).normalize();
    b.subVectors(target, start).normalize();
    delta.setFromUnitVectors(a, b);
    joint.getWorldQuaternion(rotation).premultiply(delta);
    joint.parent!.getWorldQuaternion(parent).invert();
    joint.quaternion.multiplyQuaternions(parent, rotation);
  };
  const target = new T.Vector3(),
    hinge = new T.Vector3(),
    origin = new T.Vector3();
  return {
    arm,
    shoulder: new T.Vector3(),
    grip: new T.Vector3(),
    restore() {
      for (const { joint, q } of saved) joint.quaternion.copy(q);
    },
    solve(j: Journey) {
      for (const { joint, q } of saved) q.copy(joint.quaternion);
      if (arm && j.canopy) {
        // Bring the brake toggles above the shoulders, easing from the
        // animated pose. Pull the inside hand down when steering.
        const brake = T.MathUtils.clamp(sign * (j.glideRight ?? 0) - (j.glideForward ?? 0), 0, 1);
        end
          .getWorldPosition(target)
          .lerp(
            a.set(0.34 * sign, 1.755 - 0.22 * brake, -0.12),
            T.MathUtils.smoothstep(j.canopy, 0, 0.8),
          );
        bend.set(0.8 * sign, -0.42, 0.65);
      } else if (arm) {
        grip(sign, steering(j), target);
        target.z += 0.068;
        target.y += 0.012;
        bend.set(0.35 * sign, -1, 0.16);
      } else {
        pedal(sign, j.crankAngle, target);
        target.y += 0.116;
        target.z += 0.065;
        bend.set(0.075 * sign, 0, -1);
      }
      top.getWorldPosition(origin);
      axis.subVectors(target, origin);
      const [l, r] = lengths;
      const dist = Math.max(Math.abs(l - r) + 0.001, Math.min(l + r - 0.001, axis.length()));
      axis.normalize();
      const proj = (l * l + dist * dist - r * r) / (2 * dist);
      bend.addScaledVector(axis, -axis.dot(bend)).normalize();
      hinge
        .copy(origin)
        .addScaledVector(axis, proj)
        .addScaledVector(bend, Math.sqrt(Math.max(0, l * l - proj * proj)));
      target.copy(origin).addScaledVector(axis, dist);
      turn(top, lower, hinge);
      turn(lower, end, target);
      if (!arm) end.quaternion.multiplyQuaternions(lower.getWorldQuaternion(parent).invert(), foot);
      else if (j.canopy) {
        top.getWorldPosition(this.shoulder);
        this.shoulder.z += 0.055;
        end.getWorldPosition(this.grip);
      }
    },
  };
}

// Actuated equipment (for example Changfeng's gimballed nozzles) banks
// independently of the ground contact patch and replaces the generic jets.
type Thrusters = (
  hero: T.Group,
  mount: T.Group,
) => {
  finish(skin: number): void;
  update(j: Journey, time: number, dt: number): void;
};
export async function playerModel(bytes: ArrayBuffer, thrusters?: Thrusters) {
  const asset = await new GLTFLoader().parseAsync(bytes, "");
  const hero = asset.scene,
    root = new T.Group(),
    shadow = contact();
  root.name = "Lanyu";
  const mount = thrusters ? new T.Group() : root;
  if (mount !== root) root.add(mount);
  mount.add(hero);
  root.add(shadow);
  root.visible = false;
  hero.rotation.y = Math.PI;
  hero.traverse((obj) => {
    if (obj instanceof T.SkinnedMesh) {
      obj.receiveShadow = true;
      // A visible player is always in the foreground. No CPU skinning
      // for bounding spheres on first use or when a new pose is selected.
      obj.frustumCulled = false;
    }
  });
  const limbs = (["L", "R"] as const).flatMap((side) => [
    limb(hero, side, true),
    limb(hero, side, false),
  ]);
  const chest = hero.getObjectByName("Chest")!,
    rest = new T.Quaternion();
  const equipment = thrusters?.(hero, mount);
  const exhaust = equipment ? [] : jets(hero);
  const mixer = new T.AnimationMixer(hero);
  const clips = new Map(asset.animations.map((c) => [c.name, mixer.clipAction(c)]));
  for (const k of ["Bike", "Hover", "Glide", "Run", "Idle"])
    if (!clips.has(k)) throw Error("缺少动作 " + k);
  let previous: T.AnimationAction | undefined;
  let hanging = false,
    cycling = false,
    last = 0,
    glide = 0,
    advance = 0,
    total = 0,
    until = 0;
  return {
    root,
    equipment,
    get bank() {
      return root.rotation.z + (equipment ? mount.rotation.z : 0);
    },
    straps: limbs.filter((l) => l.arm),
    settling: false,
    update(j: Journey, time: number) {
      const riding = j.mode === "bike";
      const dt = Math.min(0.12, Math.max(0, time - last));
      // Keep articulated wings deployed across one-frame stops at roof edges.
      const flight = equipment && j.mode === "fly" ? j.flight : undefined;
      // The same thumbstick deflection must deploy the wings in each
      // world, even when the smaller map has a lower cruise speed.
      const gliding = flight ? flight.throttle > 3 / 86 : j.speed > 3;
      glide =
        equipment && j.mode === "fly" && !flight?.falling
          ? gliding
            ? 0.14
            : Math.max(0, glide - dt)
          : 0;
      const pose = flight?.falling
        ? "Drop"
        : riding
          ? "Bike"
          : j.inAir
            ? !j.canopy && (gliding || glide > 0)
              ? "Glide"
              : "Hover"
            : j.speed > 0.18
              ? "Run"
              : "Idle";
      const action = clips.get(pose)!;
      last = time;
      if (cycling || hanging) {
        for (const l of limbs) if (cycling || l.arm) l.restore();
        if (cycling) chest.quaternion.copy(rest);
      }
      hanging = !riding && !!j.canopy;
      if (action !== previous) {
        const airborne = flight || previous?.getClip().name === "Drop";
        const fade = previous && !riding && !cycling ? (airborne ? 0.18 : 0.15) : 0;
        if (!fade) mixer.stopAllAction();
        else previous!.fadeOut(fade);
        action.reset().play();
        if (fade) action.fadeIn(fade);
        until = time + fade;
        previous = action;
      }
      this.settling = time < until || (glide > 0 && !gliding);
      cycling = riding;
      // Footfall phase follows distance travelled. Acceleration and coasting
      // never restart the run cycle at the same foot.
      const delta = j.travelled - total;
      total = j.travelled;
      if (pose === "Run" && delta > 0)
        advance = (advance + Math.min(dt * 2.3, delta / (2.35 + j.speed * 0.14))) % 1;
      action.timeScale =
        pose === "Run"
          ? 0
          : equipment
            ? pose === "Idle"
              ? 0.35
              : 0.79
            : pose === "Idle"
              ? 0.42
              : 0.83;
      if (pose === "Run") action.time = advance * action.getClip().duration;
      mixer.update(dt);
      for (const plume of exhaust) {
        plume.visible = j.inAir && !hanging && j.altitude > 0.22;
        if (plume.visible)
          plume.scale.y =
            (0.44 + Math.min(30, j.speed) * 0.016 + (j.boosted ? 0.85 : 0)) *
            Math.min(1, j.altitude);
      }
      shadow.visible = !j.inAir;
      shadow.scale.set(riding ? 0.45 : 0.51, riding ? 1.09 : 0.373, 1);
      if (riding) {
        // Solve before applying the moving frame's heading/bank.
        root.position.set(0, 0, 0);
        root.rotation.set(0, 0, 0);
        if (equipment) {
          mount.rotation.z = 0;
          mount.position.setScalar(0);
        }
        hero.position.set(0, 0.137, 0.028);
        rest.copy(chest.quaternion);
        chest.rotateY(steering(j) * 0.65);
        for (const l of limbs) l.solve(j);
      } else {
        hero.position.set(0, flight ? 0 : j.inAir ? 0.026 : pose === "Run" ? 0.035 : 0.008, 0);
        if (hanging) {
          // Calculate both hand anchors in the same local frame as the wing.
          root.position.set(0, 0, 0);
          root.rotation.set(0, 0, 0);
          for (const l of limbs) if (l.arm) l.solve(j);
        }
      }
      root.position.set(j.eye.x, j.feet, j.eye.z);
      root.rotation.set(0, riding ? -j.eye.yaw : -j.heading, riding ? lean(j) : 0, "YXZ");
      if (flight) {
        // Siming rotates the whole rig about the hips before banking the jet
        // mount. The optical axis and eye coordinates stay independent.
        const tilt = flight.tilt,
          roll = -0.26 * (j.glideRight ?? 0),
          yaw = j.heading;
        const forward = 0.96 * Math.sin(tilt) * Math.cos(roll),
          side = 0.96 * Math.sin(roll);
        root.rotation.set(tilt, -yaw, roll, "YXZ");
        root.position.x += Math.sin(yaw) * forward + Math.cos(yaw) * side;
        root.position.z += -Math.cos(yaw) * forward + Math.sin(yaw) * side;
        root.position.y +=
          0.022 +
          0.04 * Math.sin(2 * time) * Math.min(1, flight.clearance) +
          0.96 * (1 - Math.cos(tilt) * Math.cos(roll));
      }
      equipment?.update(j, time, dt);
      if (flight) this.settling ||= Math.abs(mount.rotation.z) > 0.0005;
      return pose;
    },
  };
}
