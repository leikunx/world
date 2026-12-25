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
// Whole-VM load, independent of the companion process's systemd CPU quota.
// Keep chat active and sync positions at least once per second below the 60% limit.
const levels = [
  { from: 0, hz: 5 },
  { from: 30, hz: 3 },
  { from: 40, hz: 2 },
  { from: 50, hz: 1 },
  { from: 60, hz: 0 },
] as const;
const recoveryMargin = 4; // Percentage points below the current threshold.
const recoverySamples = 8;
export class Guard {
  private previous: ClockSample;
  private held = 0;
  private level = 0;
  get hz() {
    return levels[this.level]!.hz;
  }
  get admit() {
    return this.hz > 1;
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
    let target = 0;
    while (target + 1 < levels.length && cpu >= levels[target + 1]!.from) target++;
    if (target >= this.level) {
      this.level = target;
      this.held = 0;
    } else if (cpu < levels[this.level]!.from - recoveryMargin) {
      if (++this.held >= recoverySamples) {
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
