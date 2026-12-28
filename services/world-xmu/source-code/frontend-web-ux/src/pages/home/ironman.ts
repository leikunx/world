import * as T from "three";
import { armorSurface } from "./ironman-surface";
import { shellEnd, suitClock, touchWeight } from "./ironman-motion";

export type ArmorMotion = {
  flying: boolean;
  falling: boolean;
  boosted: boolean;
  biking: boolean;
  speed: number;
  firstPerson: boolean;
  closeCamera: boolean;
};

export { reflection, suitLighting } from "./ironman-surface";
export function propulsion(root: T.Object3D) {
  let skin: T.SkinnedMesh | undefined;
  root.traverse((child) => {
    if (child instanceof T.SkinnedMesh) skin ??= child;
  });
  if (!skin) throw Error("Missing suit skin");
  const { bones, boneInverses } = skin.skeleton;
  // A closed proxy bounds the glow. Evaluate distance from each view ray
  // to the nozzle axis in camera space, including the rounded root. The
  // projection stays continuous even when looking straight into a boot.
  const beam = new T.CylinderGeometry(3.4, 1.1, 1, 16, 1, false);
  beam.translate(0, -0.5, 0);
  const plasma = new T.ShaderMaterial({
    transparent: true,
    blending: T.CustomBlending,
    depthWrite: false,
    blendSrc: T.SrcAlphaFactor,
    blendDst: T.OneFactor,
    blendSrcAlpha: T.OneFactor,
    blendDstAlpha: T.OneMinusSrcAlphaFactor,
    toneMapped: false,
    vertexShader: `
      varying vec3 eye, nozzle, jet;
      varying float radius;
      void main(){
        nozzle=modelViewMatrix[3].xyz;
        jet=-modelViewMatrix[1].xyz;
        radius=length(modelViewMatrix[0].xyz);
        eye=(modelViewMatrix*vec4(position,1.)).xyz;
        eye-=normalize(jet)*radius*2.7*(1.+position.y);
        gl_Position=projectionMatrix*vec4(eye,1.);
      }`,
    fragmentShader: `
      varying vec3 eye, nozzle, jet;
      varying float radius;
      void main(){
        vec3 ray=normalize(eye);
        vec3 origin=(nozzle-ray*dot(nozzle,ray))/radius;
        vec3 axis=(jet-ray*dot(jet,ray))/radius;
        float z=clamp(-dot(origin,axis)/max(dot(axis,axis),.0001),0.,1.);
        vec3 d=(origin+z*axis)/(1.-.71*z);
        float r=dot(d,d);
        float root=exp(-dot(origin,origin)*.49);
        float tail=pow(1.-z,1.42);
        float core=max(exp(-r*2.05)*tail,root*root*root);
        float halo=max(exp(-r*.5)*tail,root);
        vec3 c=vec3(1.,.988,.993)*core*2.13+vec3(1.,.52,.52)*(halo*.76+root*.46);
        float light=max(c.r,.0001);
        gl_FragColor=vec4(c/light,min(1.,light));
      }`,
  });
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
      const width = hand ? 0.036 : 0.055 * (1 + 0.31 * speed);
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
  function step(
    state: ArmorMotion,
    dt: number,
    frame?: number,
    cockpit = false,
    simulation?: ReturnType<typeof suitClock>,
  ) {
    const direct = frame !== undefined;
    const cursor = frame ?? simulation?.frame ?? clock.advance(dt);
    elapsed = direct ? cursor / 24 : elapsed + dt;
    const weight = touchWeight(cursor);
    if ((direct || (simulation ?? clock).forward) && weight > 0 && !state.biking) {
      for (const { bone, base, target } of joints) {
        base.copy(bone.quaternion);
        bone.quaternion.slerp(target, weight);
      }
      adjusted = true;
    }
    surface.show(cursor, cockpit);
    // A preview can switch directly from hovering to the black shirt.
    // Never let the previous jet intensity bleed onto bare hands or shoes.
    const unsealed = cursor < shellEnd;
    jets.update(
      unsealed && state.flying ? { ...state, flying: false } : state,
      dt,
      elapsed,
      direct || unsealed,
    );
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
