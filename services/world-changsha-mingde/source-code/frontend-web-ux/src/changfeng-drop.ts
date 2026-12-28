import * as T from "three";
import type { AirPose } from "./flight-transition";
import { readChangfengGlb, sampleSize } from "./changfeng-animation-glb";

// These are the existing player mixer rates and flight transition fade.
const dropRate = 0.79;
const idleRate = 0.35;
const fade = 0.18;

function dropRotations(bytes: ArrayBuffer, root: T.Group) {
  const { json, binary } = readChangfengGlb(bytes);
  const drop = json.animations.find(({ name }) => name === "Drop")!;
  const idle = json.animations.find(({ name }) => name === "Idle")!;

  function data(id: number, width: number) {
    const accessor = json.accessors[id]!;
    const view = json.bufferViews[accessor.bufferView!]!;
    const offset = binary.byteOffset + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    if (sampleSize(accessor) !== 4 * width || view.byteStride)
      throw Error("长风落地动作采样格式不匹配");
    return new Float32Array(binary.buffer, offset, accessor.count * width).slice();
  }

  function rotation(clip: typeof drop, channel: (typeof drop.channels)[number]) {
    const { input, output, interpolation } = clip.samplers[channel.sampler]!;
    if (interpolation && interpolation !== "LINEAR") throw Error("长风落地动作需要线性四元数采样");
    const times = data(input, 1);
    return {
      interpolant: new T.QuaternionLinearInterpolant(times, data(output, 4), 4),
      end: times[times.length - 1]!,
    };
  }

  let duration = 0;
  const tracks = drop.channels.flatMap((channel) => {
    const sampler = drop.samplers[channel.sampler]!;
    if (channel.target.path !== "rotation" || sampler.interpolation !== "LINEAR") return [];
    const toIdle = idle.channels.find(
      ({ target }) => target.node === channel.target.node && target.path === "rotation",
    );
    const bone = root.getObjectByName(json.nodes[channel.target.node!]!.name!)!;
    if (!bone || !toIdle) throw Error("长风落地动作骨架不匹配");
    const outgoing = rotation(drop, channel);
    duration = Math.max(duration, outgoing.end);
    return [
      {
        bone,
        drop: outgoing.interpolant,
        idle: rotation(idle, toIdle).interpolant,
        saved: new T.Quaternion(),
      },
    ];
  });
  return { tracks, duration };
}

export function changfengDrop(bytes: ArrayBuffer, root: T.Group) {
  const { tracks, duration } = dropRotations(bytes, root);
  const period = duration / dropRate;
  const next = new T.Quaternion();
  let changed = false;
  let phase: number | undefined;
  let lastTime = 0;
  let dropTime = 0;
  let idleTime = 0;
  let referenceSample: number | undefined;
  let extension: { start: number; end: number; offset: number; touchdown?: number } | undefined;
  let mixerOffset = 0;
  let normalized:
    | {
        referenceTime: number;
        end: number;
        mixerTime: number;
        wallTime: number;
        contactSample?: number;
        idleTime: number;
        touchStep?: number;
      }
    | undefined;

  function restore() {
    if (!changed) return;
    for (const { bone, saved } of tracks) bone.quaternion.copy(saved);
    changed = false;
  }

  function mixerTime(pose: AirPose | undefined, time: number) {
    const reference = pose?.referenceLandingTime;
    const end = pose?.referenceLandingDuration;
    if (pose?.phase === "descent" && reference !== undefined && end) {
      const step = T.MathUtils.clamp(time - lastTime, 0, 0.12);
      if (
        !normalized ||
        normalized.touchStep !== undefined ||
        reference < normalized.referenceTime
      ) {
        normalized = { referenceTime: 0, end, mixerTime: 0, wallTime: 0, idleTime: 0 };
      }
      const virtualStep = Math.min(0.12, Math.max(0, reference - normalized.mixerTime));
      mixerOffset += virtualStep - (time - lastTime);
      normalized.referenceTime = reference;
      normalized.mixerTime += virtualStep;
      normalized.wallTime += step;
      // Siming switches to Idle before sampling the mixer on the frame that
      // crosses contact. Record that whole render step as soon as it occurs.
      if (normalized.wallTime + 1e-8 >= end) normalized.contactSample ??= normalized.wallTime;
    } else if (pose?.phase !== "touchdown") {
      normalized = undefined;
    }
    return time + mixerOffset;
  }

  function showDrop(retimed: number, fadeTime: number) {
    const seconds = (retimed * dropRate) % duration;
    phase = seconds / duration;
    const weight = fadeTime / fade;
    for (const track of tracks) {
      track.saved.copy(track.bone.quaternion);
      track.bone.quaternion.fromArray(track.drop.evaluate(seconds));
      if (weight) {
        next.fromArray(track.idle.evaluate(fadeTime * idleRate));
        track.bone.quaternion.slerp(next, weight);
      }
    }
    changed = true;
  }

  function apply(pose: AirPose | undefined, action: string, time: number) {
    const step = T.MathUtils.clamp(time - lastTime, 0, 0.12);
    lastTime = time;
    phase = undefined;
    if (normalized) {
      if (action === "Drop" && pose?.phase === "descent") {
        phase = ((normalized.mixerTime * dropRate) % duration) / duration;
      } else if (action === "Idle" && pose?.phase === "touchdown") {
        normalized.touchStep ??= step;
        normalized.idleTime += step;
        if (normalized.idleTime < fade) {
          const contact = normalized.contactSample ?? normalized.end;
          showDrop(contact + normalized.idleTime - normalized.touchStep, normalized.idleTime);
        }
      }
      return;
    }
    const reference = pose?.referenceLandingDuration;
    const referenceTime = pose?.referenceLandingTime;
    const remaining = pose?.landingTimeRemaining;
    if (
      action === "Drop" &&
      pose?.phase === "descent" &&
      reference &&
      referenceTime !== undefined
    ) {
      dropTime += step;
      idleTime = 0;
      // Siming switches actions before advancing the mixer on the frame
      // that reaches the contact threshold. Keep this frame's full step.
      if (referenceTime > 0 && dropTime + 1e-8 >= reference) referenceSample ??= dropTime;
      if (!extension && referenceSample !== undefined && remaining && dropTime >= fade) {
        const end = dropTime + remaining;
        const extra = end - referenceSample;
        const cycles = Math.round(extra / period);
        if (cycles > 0) {
          extension = { start: dropTime, end, offset: cycles * period - extra };
        }
      }
    } else if (action === "Idle" && pose?.phase === "touchdown" && extension) {
      dropTime += step;
      extension.touchdown ??= dropTime;
      idleTime += step;
    } else {
      extension = undefined;
      referenceSample = undefined;
      dropTime = idleTime = 0;
    }
    if (idleTime >= fade) extension = undefined;
    if (!extension || dropTime <= extension.start) return;

    const { start, end, offset, touchdown } = extension;
    // The actual frame can overshoot its physical touchdown time. At the
    // first Idle sample, keep the reference phase and then advance normally.
    const retimed =
      touchdown === undefined
        ? Math.min(dropTime, end) + offset * T.MathUtils.smoothstep(dropTime, start, end)
        : end + offset + (dropTime - touchdown);
    showDrop(retimed, idleTime);
  }

  return {
    restore,
    mixerTime,
    apply,
    get phase() {
      return phase;
    },
  };
}
