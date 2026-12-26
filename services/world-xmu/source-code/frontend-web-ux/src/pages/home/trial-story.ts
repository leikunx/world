import type { Point } from "./game";
import { courses, line, type Checkpoint, type Course } from "./trial-courses";
import { tunnelZ } from "./relief";

export type StoryId = "sword" | "night";
type Story = {
  id: StoryId;
  course: Course;
  title: string;
  cast: string;
  intro: string;
  ready: string;
  gate: string;
  finale: string;
};

export const stories: Record<StoryId, Story> = {
  sword: {
    id: "sword",
    course: courses.find((course) => course.id === "flight")!,
    title: "演武试剑",
    cast: "谢凌川 · 沈听雪",
    intro: "从白城飞过七道风门。第六道门外，有一柄飞剑从海面赶来。接住它，再穿过最后一道风门。",
    ready: "御风赴约",
    gate: "风门",
    finale: "双剑并行 · 谢凌川与沈听雪已解锁",
  },
  night: {
    id: "night",
    course: courses.find((course) => course.id === "tunnel")!,
    title: "隧道追影",
    cast: "陆沉舟 · 祁夜岚",
    intro: "骑摩托追上壁画间的黑羽。经过八道旗门后，沿同一条路继续驶出隧道。羽影会在出口等候。",
    ready: "循羽入洞",
    gate: "旗门",
    finale: "黑羽展翼 · 陆沉舟与祁夜岚已解锁",
  },
};

// The last flag is near the middle of the passage. The finale starts only
// on the road beyond its eastern portal, where the guide can spread its wings.
const eastPortal = 805.4;
const exit: Checkpoint = { x: eastPortal + 9, z: tunnelZ(eastPortal + 9) };

export class StoryRun {
  index = 0;
  elapsed = 0;
  missed = false;
  joinedAt?: number;
  finishedAt?: number;
  private previous: Point & { y: number };

  constructor(readonly story: Story) {
    const start = this.course.origin;
    this.previous = { ...start, y: start.altitude ?? 0 };
  }

  get course() {
    return this.story.course;
  }

  get finished() {
    return this.finishedAt !== undefined;
  }

  get leavingTunnel() {
    return this.story.id === "night" && this.index === this.course.gates.length && !this.finished;
  }

  get target() {
    return this.course.gates[this.index] ?? (this.leavingTunnel ? exit : undefined);
  }

  step(dt: number, position: Point, height: number, underground: boolean) {
    if (dt <= 0) return;
    this.elapsed += dt;
    const target = this.target;
    if (!target) return;
    if (this.leavingTunnel) {
      if (
        !underground &&
        position.x > eastPortal + 2 &&
        Math.hypot(position.x - exit.x, position.z - exit.z) < 12
      )
        this.finishedAt = this.elapsed;
      return;
    }
    const previous = this.previous;
    const normal = line(this.course, this.index);
    const along = (point: Point) =>
      (point.x - target.x) * normal.x + (point.z - target.z) * normal.z;
    const before = along(previous),
      after = along(position);
    const forward = before < 0 && after >= 0;
    const reverse = this.missed && before > 0 && after <= 0;
    const recover = this.missed && Math.abs(after) <= 0.65;
    if (forward || reverse || recover) {
      const t = forward || reverse ? before / (before - after) : 1;
      const x = previous.x + (position.x - previous.x) * t;
      const z = previous.z + (position.z - previous.z) * t;
      const lateral = (normal.x * (z - target.z) - normal.z * (x - target.x)) / this.course.width;
      const vertical =
        target.altitude === undefined
          ? 0
          : (previous.y + (height - previous.y) * t - target.altitude) / 9;
      if (Math.hypot(lateral, vertical) <= 1) {
        this.index++;
        this.missed = false;
        if (this.story.id === "sword" && this.index === 6) this.joinedAt = this.elapsed;
        if (this.story.id === "sword" && this.index === this.course.gates.length)
          this.finishedAt = this.elapsed;
      } else if (forward) this.missed = true;
    }
    if (after < -0.65) this.missed = false;
    previous.x = position.x;
    previous.z = position.z;
    previous.y = height;
  }
}
