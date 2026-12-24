// The long grey wing faces North Second Road. Local u runs northwest
// along OSM 127162237, v runs out towards the street. A separate drive
// on Zengcuoan Xili belongs to the housing compound, not the dorms.
export const xiliYaw = Math.atan2(66.8, -71);
type Point = [number, number];
export function xiliPoint(u: number, v: number): Point {
  return [
    1117 + u * Math.cos(xiliYaw) + v * Math.sin(xiliYaw),
    -202 - u * Math.sin(xiliYaw) + v * Math.cos(xiliYaw),
  ];
}

export interface XiliFront {
  finish:
    | "drive"
    | "fan"
    | "fanLow"
    | "gallery"
    | "lip"
    | "cheek"
    | "landing"
    | "brickRail"
    | "brickDoor";
  name: string;
}
export const xiliFronts = new Map<Point, XiliFront>();
function end(p: Point, finish: XiliFront["finish"], name: string) {
  xiliFronts.set(p, { finish, name: "海韵二期" + name });
  return p;
}

// Both staircases sit in recesses. Trace each cheek independently so
// the end of the shorter one leaves the upper porch open.
function stairs(a: Point, b: Point, count: number, depth: number, red: boolean) {
  const yaw = Math.atan2(a[1] - b[1], b[0] - a[0]);
  const x = (a[0] + b[0]) / 2,
    z = (a[1] + b[1]) / 2;
  const width = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const rear = ([u, v]: Point): Point => [u - depth * Math.sin(yaw), v - depth * Math.cos(yaw)];
  const label = red ? "北二路" : "西里";
  return {
    x,
    z,
    yaw,
    width,
    depth,
    red,
    count,
    run: red ? 0.31 : 0.304,
    rise: red ? 0.163 : 0.166,
    edges: [
      end(a, red ? "fanLow" : "fan", label + "栏"),
      end(rear(a), red ? "brickRail" : "cheek", label + "梯侧"),
      end(rear(b), red ? "brickDoor" : "landing", label + "台阶上沿"),
      end(b, red ? "brickRail" : "lip", label + "梯侧"),
    ],
  };
}
export const xiliSteps = stairs(xiliPoint(-17.53, -44.42), xiliPoint(-18.1, -41.41), 6, 4.1, false);
export const northSteps = stairs(xiliPoint(59.44, 0), xiliPoint(62.8, 0), 10, 4.95, true);
const corner = end(xiliPoint(-22.6, -4.8), "fan", "转角短栏");
// December 2021 street views show a stone apron with railings curving
// into the end of the long building. Place the corner inside the two
// road shoulders. The camera rays alone would put it on the asphalt.
export const xiliSouth = [
  xiliPoint(-9.95, -80),
  end(xiliPoint(-11.4, -71.95), "drive", "西里车道"),
  xiliPoint(-13.8, -58.43),
  xiliPoint(-16.53, -49.22),
  ...xiliSteps.edges,
  end(xiliPoint(-22.16, -17.1), "fan", "西里台地"),
  end(xiliPoint(-22.6, -15.26), "fan", "西里抹角"),
  corner,
];
// The open bays, stepped red landing and metalwork on this side are
// visible in April 2017. The return behind the trees is approximate.
export const xiliNorth = [
  xiliPoint(-18.6, -4.95),
  end(xiliPoint(12, -4.95), "gallery", "临街楼面"),
  end(xiliPoint(12, 0), "fanLow", "回栏"),
  ...northSteps.edges,
  end(xiliPoint(84.2, 0), "fanLow", "北二路西栏"),
  end(xiliPoint(84.2, -4.95), "fanLow", "停车坪东栏"),
  end(xiliPoint(92.5, -4.95), "gallery", "停车坪楼面"),
  end(xiliPoint(92.5, 0), "fanLow", "停车坪西栏"),
];

// The recessed colonnade returns along the SE side of the corner.
// The second wing is fitted to the roof outline, not the tree canopy.
export const xiliReturn = { edge: -15.45, back: -2.6, start: -15.55, end: -40.66 };
export const xiliPorch = [
  [-22.6, -4.8],
  [-22.6, -15.26],
  [-22.16, -17.1],
  [-18.1, -41.41],
  [-14.072, -40.647],
  [-14.072, -15.55],
  [-18.6, -15.55],
  [-18.6, -4.95],
] as const;

// Four shallow steps bridge the break between the two perimeter
// chains. Both the side stair and this one meet the very same slab.
export function cornerStair(ground: (x: number, z: number) => number) {
  const [ax, az] = corner,
    [bx, bz] = xiliNorth[0]!;
  const yaw = Math.atan2(az - bz, bx - ax);
  const run = 0.325,
    count = 4,
    depth = run * count;
  const x = (ax + bx) / 2 + Math.sin(yaw) * depth,
    z = (az + bz) / 2 + Math.cos(yaw) * depth;
  const width = Math.hypot(bx - ax, bz - az);
  const top = ground(xiliSteps.x, xiliSteps.z) + xiliSteps.count * xiliSteps.rise;
  return { x, z, yaw, width, depth, run, count, rise: (top - ground(x, z)) / count, red: false };
}
