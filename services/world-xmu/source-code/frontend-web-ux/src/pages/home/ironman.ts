import * as T from "three";
import { armorSurface } from "./ironman-surface";
import { suitClock, touchWeight } from "./ironman-motion";

export type ArmorMotion = {
  flying: boolean;
  falling: boolean;
  boosted: boolean;
  biking: boolean;
  speed: number;
  firstPerson: boolean;
  closeCamera: boolean;
};

function propulsion(root: T.Object3D) {
  let skin: T.SkinnedMesh | undefined;
  root.traverse((child) => {
    if (child instanceof T.SkinnedMesh) skin ??= child;
  });
  if (!skin) throw Error("Missing suit skin");
  const { bones, boneInverses } = skin.skeleton;
  // A soft emissive core and the diffuse corona share one tapered volume per
  // socket. Distance to the projected axis removes hard triangular edges.
  const beam = new T.CylinderGeometry(2.8, 0.33, 1, 24, 9, true);
  beam.translate(0, -0.5, 0);
  const plasma = new T.ShaderMaterial({
    transparent: true,
    blending: T.CustomBlending,
    depthWrite: false,
    blendSrc: T.SrcAlphaFactor,
    blendDst: T.OneFactor,
    blendSrcAlpha: T.OneFactor,
    blendDstAlpha: T.OneMinusSrcAlphaFactor,
    side: T.DoubleSide,
    toneMapped: false,
    vertexShader: `
      varying vec3 plume;
      void main(){
        vec3 axis=normalize(modelViewMatrix[1].xyz);
        vec3 origin=modelViewMatrix[3].xyz;
        vec3 across=cross(axis,origin);
        vec3 radial=mat3(modelViewMatrix)*vec3(position.x,0.,position.z);
        float width=length(modelViewMatrix[0].xyz);
        plume=vec3(dot(radial,across)/(width*max(.0001,length(across))),-position.y,uv.x);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 plume;
      void main(){
        float z=clamp(plume.y,0.,1.);
        float x=plume.x/(1.-z*.73);
        float tail=pow(1.-z,1.65);
        float core=exp(-x*x*2.38);
        float halo=exp(-x*x*.55);
        vec3 c=vec3(1.,.965,.947)*core*2.4+vec3(1.,.31,.24)*halo*.63;
        float light=max(c.r,.0001);
        gl_FragColor=vec4(c/light, min(1.,tail*.53*light));
      }`,
  });
  plasma.forceSinglePass = true;
  const nozzle = new T.Group();
  nozzle.add(new T.Mesh(beam, plasma));
  const down = new T.Vector3(0, -1, 0);
  const sockets: T.Group[] = [];
  for (const sign of [1, -1]) {
    const side = sign > 0 ? "L" : "R";
    for (const hand of [false, true]) {
      const name = (hand ? "Hand_" : "Boot_") + side;
      const index = bones.findIndex((b) => b.name === name);
      if (index < 0) throw Error("Missing nozzle joint " + name);
      const inverse = boneInverses[index]!;
      const tip = nozzle.clone();
      const direction = hand ? new T.Vector3(-sign, 0, 0) : down.clone();
      tip.position
        .copy(
          hand ? new T.Vector3(0.252 * sign, 0.84, 0.028) : new T.Vector3(0.112 * sign, 0, 0.049),
        )
        .applyMatrix4(inverse);
      tip.quaternion.setFromUnitVectors(down, direction.transformDirection(inverse));
      tip.visible = false;
      tip.name = name + "Propulsion";
      bones[index]!.add(tip);
      sockets.push(tip);
    }
  }
  let power = 0;
  function update(state: ArmorMotion, dt: number, time: number, direct: boolean) {
    const speed = T.MathUtils.clamp(state.speed / 30, 0, 1);
    const target =
      state.flying && !state.biking
        ? state.falling
          ? 0.26
          : 0.57 + 0.89 * speed + (state.boosted ? 0.85 : 0)
        : 0;
    power = direct ? target : T.MathUtils.damp(power, target, 15, dt);
    for (const [i, s] of sockets.entries()) {
      s.visible = power > 0.028 && !state.firstPerson && !state.closeCamera;
      if (!s.visible) continue;
      const hand = i % 2 === 1;
      const width = hand ? 0.025 : 0.047 * (1 + 0.24 * speed);
      const length = power * (hand ? 0.77 : 1.22) * (1 + 0.037 * Math.sin(41 * time + i));
      s.scale.set(width, length, width);
    }
  }
  function dispose() {
    for (const tip of sockets) tip.removeFromParent();
    plasma.dispose();
    beam.dispose();
  }
  return { update, dispose };
}

// Apply the touch only to the right arm, after the mixer and before taking
// attachment transforms. Locomotion, the camera and the other arm stay live.
export function ironMan(root: T.Object3D, animations: T.AnimationClip[], studio = false) {
  const surface = armorSurface(root, studio);
  const jets = propulsion(root);
  const clock = suitClock();
  const touch = animations.find((a) => a.name === "Touch");
  const joints = ["UpperArm_R", "Forearm_R", "Hand_R"].map((name) => {
    const bone = root.getObjectByName(name);
    const track = touch?.tracks.find((t) => t.name === name + ".quaternion");
    if (!bone || !track) throw Error("Missing suit gesture track " + name);
    return { bone, base: new T.Quaternion(), target: new T.Quaternion().fromArray(track.values) };
  });
  let adjusted = false,
    elapsed = 0;
  function reset() {
    if (adjusted) for (const j of joints) j.bone.quaternion.copy(j.base);
    adjusted = false;
  }
  function step(state: ArmorMotion, dt: number, frame?: number, cockpit = false) {
    const direct = frame !== undefined;
    const cursor = frame ?? clock.advance(dt);
    elapsed = direct ? cursor / 24 : elapsed + dt;
    const weight = touchWeight(cursor);
    if ((direct || clock.forward) && weight > 0 && !state.biking) {
      for (const { bone, base, target } of joints) {
        base.copy(bone.quaternion);
        bone.quaternion.slerp(target, weight);
      }
      adjusted = true;
    }
    surface.show(cursor, cockpit);
    jets.update(state, dt, elapsed, direct);
    return cursor;
  }
  function dispose() {
    reset();
    surface.dispose();
    jets.dispose();
  }
  return { clock, step, reset, dispose };
}
export type IronManRig = ReturnType<typeof ironMan>;
