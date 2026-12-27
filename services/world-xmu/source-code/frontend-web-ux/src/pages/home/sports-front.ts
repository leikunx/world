// Local coordinates of the existing game models. Both +Z axes face the forecourt.
const gym = {
  key: "b380564",
  name: "明培体育馆",
  x: -1140,
  z: -234,
  yaw: -0.42,
};
const pool = {
  key: "b380561",
  name: "王清明游泳馆",
  x: -1240,
  z: -150,
  yaw: Math.PI / 2 - 0.54,
};
const rightFlight = 14.4;

type Frame = typeof gym;

function point(frame: Frame, u: number, v: number) {
  const c = Math.cos(frame.yaw),
    s = Math.sin(frame.yaw);
  return { x: frame.x + u * c + v * s, z: frame.z - u * s + v * c };
}

function local(frame: Frame, x: number, z: number) {
  const c = Math.cos(frame.yaw),
    s = Math.sin(frame.yaw);
  const dx = x - frame.x,
    dz = z - frame.z;
  return { u: dx * c - dz * s, v: dx * s + dz * c };
}

const gymStart = [point(gym, rightFlight, 29.4), -gym.yaw, -0.17] as const;
const poolStart = [point(pool, 0, 20.4), -pool.yaw, -0.17] as const;
// Start at the stair opening, at the outer edge of the upper platform.
// A player can go straight down while facing the courts and the treads.
export const mingpeiDescent = [point(gym, rightFlight, 17.9), Math.PI - gym.yaw, 0.18] as const;

export const sportsStairStarts = {
  [gym.name]: gymStart,
  [pool.name]: poolStart,
  "明培体育馆 · 右梯顶": mingpeiDescent,
};

type Pose = readonly [point: ReturnType<typeof point>, yaw: number, pitch: number];

function visit(at: Pose, look: ReturnType<typeof point>, label: string, hint: string) {
  return {
    walk: [at[0].x, at[0].z],
    look: [look.x, look.z],
    pitch: at[2],
    access: { label, hint },
  };
}

const gymVisit = visit(
  gymStart,
  point(gym, rightFlight, 17.9),
  "馆外 · 右侧楼梯",
  "沿右侧红阶登上室外平台。回场时对准红阶下行，馆门关闭。",
);
const poolVisit = visit(
  poolStart,
  point(pool, 0, 11.84),
  "馆外 · 入口短阶",
  "面向两道扶手之间，沿中间短阶上门前平台。玻璃门关闭。",
);

export function sportsVisit(key: string) {
  if (key === gym.key) return gymVisit;
  if (key === pool.key) return poolVisit;
}

export function sportsName(key: string) {
  if (key === gym.key) return gym.name;
  if (key === pool.key) return pool.name;
}

export function sportsApproach(x: number, z: number) {
  const g = local(gym, x, z);
  if (Math.abs(g.u) <= 21.5 && g.v >= 14.7 && g.v <= 34.5) return gym.key;
  const p = local(pool, x, z);
  if (Math.abs(p.u) <= 10.5 && p.v >= 12.1 && p.v <= 22.5) return pool.key;
}
