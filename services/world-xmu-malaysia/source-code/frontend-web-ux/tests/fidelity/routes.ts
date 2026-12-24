import { readFileSync } from "node:fs";
import { join } from "node:path";
import { navigation } from "../../src/navigation";
import { plantSchedule } from "../../src/planting";
import { support } from "../../src/landform";
import { bearing } from "../../src/places";
import { Explorer, idle } from "../../src/player";
import { distance, type Point } from "../../src/survey";

export type Segment = { 编号: string; 控制点XZ: [number, number][]; 起点: string; 终点: string };
export type Route = { 编号: string; 核心: boolean; 路段: Segment[]; 单向超时秒: number };
const service = join(import.meta.dir, "../../../..");
export const routes: Route[] = JSON.parse(
  readFileSync(join(service, "test/dataset/路线.json"), "utf8"),
);

// Movement logic and save/restore only. The independent keyboard pass and a visual review are also required.
export async function traverse() {
  const plan = await Bun.file(
    join(service, "source-code/frontend-web-ux/src/assets/planting.bin"),
  ).arrayBuffer();
  const nav = navigation(plantSchedule(plan).obstacles);
  const forward = { ...idle(), forward: 1 };
  const paths = [];
  for (const route of routes) {
    const explorer = new Explorer(nav, false);
    const saved = new Explorer(nav, false);
    const [x, z] = route.路段[0]!.控制点XZ[0]!;
    explorer.travel({ x, z, pitch: 0, yaw: 0 });
    const segments = [];
    let current = "",
      ticks = 0;
    const advance = (walking: boolean) => {
      if (explorer.atDoor) explorer.enter();
      explorer.update(walking ? forward : idle(), 1 / 60);
      ++ticks;
      if (
        explorer.ride !== "walk" ||
        !nav.walk(explorer.x, explorer.z, 0.34) ||
        Math.abs(explorer.feet - support(explorer.x, explorer.z)) > 0.081
      )
        throw Error("失去支撑或碰撞");
      if (ticks % 15 === 0) {
        if (!saved.restore(explorer.snapshot()) || distance(saved, explorer) > 0.081)
          throw Error("存档位置错误");
      }
    };
    let error;
    try {
      for (const reverse of [false, true]) {
        const start = ticks;
        for (const seg of reverse ? [...route.路段].reverse() : route.路段) {
          current = seg.编号 + (reverse ? "返" : "去");
          let delay = 0;
          const points = seg.控制点XZ.map(([x, z]) => ({ x, z }));
          if (reverse) points.reverse();
          const from = explorer.moved;
          const trace = [];
          for (const target of points.slice(1)) {
            while (distance(explorer, target) > 0.26) {
              const last: Point = { x: explorer.x, z: explorer.z };
              explorer.look(bearing(explorer, target) - explorer.yaw, 0);
              advance(true);
              if (ticks % 6 === 0)
                trace.push(
                  [explorer.x, explorer.feet, explorer.z, explorer.door].map((t) =>
                    Number(t.toFixed(4)),
                  ),
                );
              delay = distance(last, explorer) < 1e-4 ? delay + 1 : 0;
              if (delay >= 120 || ticks - start > 60 * route.单向超时秒)
                throw Error("通路阻断或超时");
            }
          }
          for (let i = 0; i < 40; i++) advance(false);
          const delta = distance(explorer, points.at(-1)!);
          if (delta > 0.45) throw Error("到站误差");
          segments.push({ id: current, metres: explorer.moved - from, delta, trace });
        }
      }
    } catch (e) {
      error = { segment: current, reason: String(e), position: explorer.snapshot() };
    }
    paths.push({ id: route.编号, core: route.核心, segments, ticks, error });
  }
  return paths;
}
if (import.meta.main) {
  const results = await traverse();
  for (const p of results) console.log(p.id, p.segments.length, p.error ?? "双向可走");
  if (process.argv[2]) await Bun.write(process.argv[2], JSON.stringify(results));
  if (results.some((p) => p.error)) process.exitCode = 1;
}
