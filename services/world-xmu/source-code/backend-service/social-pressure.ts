import { readFileSync } from "node:fs";
// Account for the entire guest, including nginx and unrelated sites. Linux reports
// guest time inside user/nice, so never add the guest columns a second time.
export function cpuTimes(stat: string) {
  const a = stat.split("\n", 1)[0]!.trim().split(/\s+/);
  if (a.shift() !== "cpu" || a.length < 8) return;
  const fields = a.slice(0, 8).map(Number);
  if (!fields.every((n) => Number.isFinite(n) && n >= 0)) return;
  const total = fields.reduce((sum, n) => sum + n, 0);
  return { total, busy: total - fields[3]! - fields[4]! };
}
export type ClockSample = ReturnType<typeof cpuTimes>;
const levels = [5, 3, 2, 1, 0] as const;
export class Guard {
  private previous: ClockSample;
  private held = 0;
  private level = 0;
  get hz() {
    return levels[this.level]!;
  }
  get admit() {
    return this.level < 3;
  }
  sample(next: ClockSample) {
    const before = this.previous;
    this.previous = next;
    if (!next) return this.adjust(100);
    if (!before) return;
    const elapsed = next.total - before.total,
      busy = next.busy - before.busy;
    return this.adjust(elapsed > 0 && busy >= 0 ? (100 * busy) / elapsed : 100);
  }
  adjust(cpu: number) {
    const target = cpu >= 28 ? 4 : cpu >= 25 ? 3 : cpu >= 20 ? 2 : cpu >= 15 ? 1 : 0;
    if (target >= this.level) {
      this.level = target;
      this.held = 0;
    } else if (cpu < [0, 13, 18, 23, 26][this.level]!) {
      if (++this.held >= 8) {
        this.level--;
        this.held = 0;
      }
    } else this.held = 0;
    return this.hz;
  }
}
export function guestCPU() {
  try {
    return cpuTimes(readFileSync("/proc/stat", "utf8"));
  } catch {
    return undefined;
  }
}
