// Additional short, observed actions in a facility use the same player and
// keyboard harness as the campus routes. Distances are game metres, not surveyed dimensions.
// The action starts at the immutable dataset stop. We test contact at body height
// and allow motion back to the same stop; a clear route alone cannot establish this.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";

const plans = {
  "009": {
    // Start in the car-free opening between the two rows of parked cars.
    frame: [297.57489, -121.41126, -0.10471976],
    steps: [
      [2.91, 22],
      [24, 22],
      [2.91, 22],
      [-20, 22],
      [2.91, 22],
    ],
  },
  "010": {
    frame: [322.05666, -26.96483, -0.127758],
    // south basketball support at depth/2 - .45
    steps: [
      [0, 9],
      [0, 11.655, "post"],
      [0, 8],
      [0, 0],
    ],
  },
  "013": {
    frame: [-196.1566, 21.57579, -1.05854219],
    // From the original south-side arrival, follow the existing footway to
    // the front of the colonnade before approaching the central glass.
    steps: [
      [15.5477, 1.4396],
      [0, 5.8],
      // Inspect the entrance across the front on both sides of its axis,
      // then approach it head-on. Keep the camera on the entrance when
      // crossing the frontage. The outside corner itself hides the portal.
      [1.5, 5.8, undefined, "d"],
      [-1.5, 5.8, undefined, "a"],
      [0, 5.8, undefined, "d"],
      [0, 1.7],
      [0, 0.34, "glass"],
      [0, 5.8, undefined, "s"],
      [15.5477, 1.4396],
    ],
  },
  "052": {
    frame: [324.61542, -58.58056, -0.127758],
    // Baseline, head-on net, pole, sideline and back fence, then retrace.
    steps: [
      [0, 9],
      [0, 1.5],
      [0, 0, "net"],
      [0, 1.5],
      [5, 1.5],
      [5, 0, "post"],
      [5, 1.6],
      [4.5, 9],
      [4.5, 10.915, "fence"],
      [4.5, 9],
      [0, 9],
    ],
  },
  "053": {
    frame: [267.85597, -64.52611, -0.127758],
    steps: [
      [0, 1.8],
      [0, 0, "net"],
      [0, 1.9],
      [7, 1.9],
      [7, -1.9],
      [0, -1.9],
      [0, 0, "net"],
      [0, -1.9],
      [7, -1.9],
      [7, 1.9],
      [0, 1.9],
    ],
  },
  "054": {
    frame: [265.396, -33.75468, -0.127758],
    steps: [
      [1.5, 9],
      [1.5, 11.35, "post"],
      [1.5, 8.8],
      [0, 8.8],
      [0, 12.29, "net"],
      [0, 9],
      [0, 0],
    ],
  },
};

export function activities(root) {
  const data = join(root, "test/dataset");
  const list = JSON.parse(readFileSync(join(data, "索引.json"), "utf8")).地点;
  return Object.entries(plans).map(
    ([
      code,
      {
        steps,
        frame: [x, z, yaw],
      },
    ]) => {
      const place = list.find((p) => p.编号 === code);
      const action = JSON.parse(
        readFileSync(join(data, place.目录, "05-交互场景/01-步行与折返/场景.json"), "utf8"),
      );
      const start = action.起点;
      assert.deepEqual(start, action.终点);
      assert.equal(action.容差米, 0.45);
      assert(action.关联断言.includes("动作-1"));
      const coords = steps.map(([u, v, contact, key]) => ({
        at: [x + u * Math.cos(yaw) + v * Math.sin(yaw), z + v * Math.cos(yaw) - u * Math.sin(yaw)],
        contact,
        key,
      }));
      if (Math.hypot(coords.at(-1).at[0] - start[0], coords.at(-1).at[1] - start[1]) < 0.01)
        coords.pop();
      coords.push({ at: start });
      const id = "walk-" + code;
      // Keep a separate view of the entrance from both stops on each pass.
      // The first stop is at the corner; the second is in front of the doors.
      const entrance = coords.find((c) => c.contact === "glass")?.at;
      return {
        编号: id,
        核心: false,
        单向超时秒: action.超时秒,
        停靠点XZ: [start, start],
        单次: true,
        路段: coords.map(({ at, contact, key }, i) => ({
          编号: id + "-" + String(i + 1).padStart(2, "0"),
          控制点XZ: [i ? coords[i - 1].at : start, at],
          contact,
          key,
          look: entrance && [0, 1, 2, 3, 4, 7, 8].includes(i) ? entrance : undefined,
        })),
      };
    },
  );
}
