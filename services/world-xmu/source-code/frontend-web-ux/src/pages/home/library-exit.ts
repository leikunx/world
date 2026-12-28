import type { Point } from "./game";
import { haiyunRoomAt } from "./haiyun-rooms";
import { branch } from "./zengcuoan-plan";

const branchPoint = (x: number, z: number) => ({ x: branch.x + x, z: branch.z + z });
const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z);

export const libraryExitDoor = {
  inside: branchPoint(0, 9.65),
  threshold: branchPoint(0, 11.5),
  outside: branchPoint(0, 16.25),
};

const inReadingRoom = ({ x, z }: Point) => haiyunRoomAt(x, z)?.id === "library";

export function libraryExitHint(from: Point) {
  if (inReadingRoom(from)) return "从南侧正门出馆 · 出门接续步行路线";
}

// The central aisle and arcs between the windows, tables and white columns
// connect to the south entrance. Check visibility against live furniture.
const aisle = [
  libraryExitDoor.inside,
  ...[6.5, 3.5, 0, -3.5, -6.2].map((z) => branchPoint(0, z)),
  ...[-1, 1].flatMap((side) =>
    (
      [
        [2, -7.5],
        [2.375, -8.6],
        [5.4, -8.6],
        [7, -4],
        [8, 1],
        [7.8, 4],
        [6, 8],
        [5.5, 8.5],
        [4, 9.2],
      ] as const
    ).map(([x, z]) => branchPoint(side * x, z)),
  ),
];

type Visit = { point: Point; length: number; score: number; previous?: Visit };

export function* libraryExitPath(
  from: Point,
  clear: (from: Point, to: Point, starting: boolean) => boolean,
): Generator<void, Point[] | undefined> {
  if (!inReadingRoom(from)) return [];

  const { inside, threshold, outside } = libraryExitDoor;
  if (!clear(inside, threshold, false) || !clear(threshold, outside, false)) return;

  const start: Visit = { point: from, length: 0, score: distance(from, inside) };
  const best = new Map<Point, number>([[from, 0]]);
  const queue = [start];
  while (queue.length) {
    const here = queue.pop()!;
    if (here.length > best.get(here.point)!) continue;
    if (here.point === inside) {
      const path: Point[] = [];
      for (let at: Visit | undefined = here; at?.previous; at = at.previous) path.push(at.point);
      return path.reverse().concat(threshold, outside);
    }

    for (const point of aisle) {
      const length = here.length + distance(here.point, point);
      if (length >= (best.get(point) ?? Infinity) || !clear(here.point, point, here === start))
        continue;
      best.set(point, length);
      queue.push({ point, length, score: length + distance(point, inside), previous: here });
    }
    queue.sort((a, b) => b.score - a.score);
    yield;
  }
}
