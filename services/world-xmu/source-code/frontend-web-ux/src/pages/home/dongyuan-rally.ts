// Local coordinates are across the court (u), along it (v), and absolute height (y).
export type RallySide = -1 | 1;
export type RallyAim = "left" | "center" | "right";
export type RallyMode = "practice" | "pair";
export type RallyPoint = Readonly<{ u: number; v: number; y: number }>;
export type RallyCourt = Readonly<{
  halfWidth: number;
  halfLength: number;
  netHalfWidth: number;
  netTop: number;
  netBottom: number;
  floor(u: number, v: number): number;
}>;
export type RallyStroke = Readonly<{
  point: number;
  index: number;
  side: RallySide;
  aim: RallyAim;
  // Milliseconds since the previous swing. The serve always uses zero.
  at: number;
}>;
export type RallyTarget = RallyPoint & Readonly<{ side: RallySide; contact: RallyPoint }>;
export type RallyPointResult = Readonly<{
  point: number;
  winner: RallySide;
  reason: "net" | "out" | "miss";
  hits: number;
}>;
export const rallyBallRadius = 0.045;
const gravity = 9.81;
const tapeHalfDepth = 0.029;
const halfLine = 0.053;
const strikeDistance = 6.62;
const serveGrace = 0.55;
const lowBefore = -105;
const longAfter = 112;
const aims = ["left", "center", "right"] as const;

type Leg = Readonly<{ origin: RallyPoint; velocity: RallyPoint }>;
type Impact = Readonly<{ at: number; ball: RallyPoint }>;
type Bounce = Impact & Readonly<{ leg: Leg }>;
type Receive = Readonly<{ opens: number; ideal: number; closes: number; target: RallyTarget }>;
type Flight = Readonly<{
  leg: Leg;
  hitter: RallyTarget;
  bounce?: Bounce;
  receive?: Receive;
  end: Impact & { reason: RallyPointResult["reason"] };
}>;
export type RallyState = Readonly<{
  mode: RallyMode;
  practiceSide: RallySide;
  server: RallySide;
  phase: "ready" | "flight" | "point";
  point: number;
  age: number;
  hits: number;
  best: number;
  score: Readonly<Record<RallySide, number>>;
  stroke?: RallyStroke;
  flight?: Flight;
  lastPoint?: RallyPointResult;
}>;
export type RallyFrame = Readonly<{
  phase: RallyState["phase"];
  timing: "serve" | "approaching" | "swing" | "waiting";
  ball: RallyPoint;
  turn?: RallySide;
  hitter?: RallyTarget;
  receiver?: RallyTarget;
  serving?: RallyTarget;
  window?: Readonly<{ progress: number; sweet: boolean }>;
  stroke?: RallyStroke;
  score: RallyState["score"];
  hits: number;
  best: number;
  lastPoint?: RallyPointResult;
}>;

const ms = (time: number) => Math.round(1000 * time);
const other = (side: RallySide): RallySide => (side === 1 ? -1 : 1);
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

function ballAt(leg: Leg, t: number): RallyPoint {
  const { origin, velocity } = leg;
  return {
    u: origin.u + velocity.u * t,
    v: origin.v + velocity.v * t,
    y: origin.y + velocity.y * t - (gravity * t * t) / 2,
  };
}

function contactTime(start: number, end: number, intersects: (t: number) => boolean) {
  for (let i = 0; i < 13; i++) {
    const t = (start + end) / 2;
    if (intersects(t)) end = t;
    else start = t;
  }
  return end;
}

function floorContact(court: RallyCourt, leg: Leg): Impact {
  const touches = (t: number) => {
    const { u, v, y } = ballAt(leg, t);
    return y - rallyBallRadius <= court.floor(u, v);
  };
  // Scan the authored surface, then solve contact within the first interval
  // that crosses it. Each leg is computed once, independent of frame rate.
  let at = 4;
  for (let step = 1; step <= 240; step++) {
    if (!touches(step / 60)) continue;
    at = contactTime((step - 1) / 60, step / 60, touches);
    break;
  }
  const ball = ballAt(leg, at);
  return { at, ball: { ...ball, y: court.floor(ball.u, ball.v) + rallyBallRadius } };
}

function netContact(court: RallyCourt, leg: Leg, before: number): Impact | undefined {
  const extent = tapeHalfDepth + rallyBallRadius;
  const middle = -leg.origin.v / leg.velocity.v;
  const halfDuration = extent / Math.abs(leg.velocity.v);
  const enter = Math.max(0, middle - halfDuration);
  const exit = Math.min(before, middle + halfDuration);
  if (enter > exit) return;
  const touches = (t: number) => {
    const { u, v, y } = ballAt(leg, t);
    return (
      Math.hypot(
        Math.max(0, Math.abs(u) - court.netHalfWidth),
        Math.max(0, Math.abs(v) - tapeHalfDepth),
        Math.max(0, court.netBottom - y, y - court.netTop),
      ) <= rallyBallRadius
    );
  };
  const sections = 8;
  for (let step = 0; step <= sections; step++) {
    const t = enter + ((exit - enter) * step) / sections;
    if (!touches(t)) continue;
    const at = step ? contactTime(t - (exit - enter) / sections, t, touches) : t;
    return { at, ball: ballAt(leg, at) };
  }
}

function target(court: RallyCourt, side: RallySide, contact: RallyPoint): RallyTarget {
  const u = clamp(contact.u, -court.halfWidth + 0.25, court.halfWidth - 0.25);
  const v = contact.v + side * 0.38;
  return { side, u, v, y: court.floor(u, v), contact };
}

function held(court: RallyCourt, side: RallySide): RallyPoint {
  const v = side * Math.min(strikeDistance, court.halfLength * 0.62);
  return { u: 0, v, y: court.floor(0, v) + 1.16 };
}

function flightFor(
  court: RallyCourt,
  stroke: RallyStroke,
  origin: RallyPoint,
  error: number,
): Flight {
  const { side, aim } = stroke;
  const receiver = other(side);
  const lane = aim === "left" ? -1 : aim === "right" ? 1 : 0;
  const u = side * lane * court.halfWidth * 0.5;
  const v = receiver * (error >= longAfter ? court.halfLength + 1.4 : court.halfLength * 0.36);
  const duration = error <= lowBefore ? 0.67 : 1.16;
  const y = court.floor(u, v) + rallyBallRadius;
  const leg = {
    origin,
    velocity: {
      u: (u - origin.u) / duration,
      v: (v - origin.v) / duration,
      y: (y - origin.y) / duration + (gravity * duration) / 2,
    },
  };
  const floor = floorContact(court, leg);
  const hitter = target(court, side, origin);
  const net = netContact(court, leg, floor.at);
  if (net) return { leg, hitter, end: { ...net, reason: "net" } };
  if (
    receiver * floor.ball.v <= 0 ||
    Math.abs(floor.ball.v) > court.halfLength + halfLine ||
    Math.abs(floor.ball.u) > court.halfWidth + halfLine
  )
    return { leg, hitter, end: { ...floor, reason: "out" } };

  const rebound = {
    origin: floor.ball,
    velocity: {
      u: leg.velocity.u * 0.78,
      v: leg.velocity.v * 0.78,
      y: (gravity * floor.at - leg.velocity.y) * 0.72,
    },
  };
  const second = floorContact(court, rebound);
  const ideal = ms(
    floor.at +
      clamp(
        (receiver * Math.min(strikeDistance, court.halfLength * 0.62) - floor.ball.v) /
          rebound.velocity.v,
        second.at * 0.25,
        second.at * 0.68,
      ),
  );
  const bounce = { ...floor, leg: rebound };
  return {
    leg,
    hitter,
    bounce,
    receive: {
      opens: Math.max(Math.ceil(floor.at * 1000), ideal - 180),
      ideal,
      closes: Math.min(Math.floor((floor.at + second.at) * 1000), ideal + 190),
      target: target(court, receiver, ballAt(rebound, ideal / 1000 - floor.at)),
    },
    end: { at: floor.at + second.at, ball: second.ball, reason: "miss" },
  };
}

function flightBall(flight: Flight, age: number): RallyPoint {
  if (age >= flight.end.at) return flight.end.ball;
  if (flight.bounce && age >= flight.bounce.at)
    return ballAt(flight.bounce.leg, age - flight.bounce.at);
  return ballAt(flight.leg, age);
}

export function createRally(mode: RallyMode, server: RallySide = -1): RallyState {
  return {
    mode,
    server,
    practiceSide: server,
    phase: "ready",
    point: 0,
    age: 0,
    hits: 0,
    best: 0,
    score: { [-1]: 0, [1]: 0 },
  };
}

function nextServer(state: RallyState) {
  return state.mode === "practice" ? state.practiceSide : other(state.server);
}

function finish(state: RallyState): RallyState {
  const { flight, stroke } = state;
  if (!flight || !stroke || state.phase !== "flight") return state;
  const reason = flight.end.reason;
  const winner = reason === "miss" ? stroke.side : other(stroke.side);
  return {
    ...state,
    phase: "point",
    score: { ...state.score, [winner]: state.score[winner] + 1 },
    lastPoint: { point: state.point, winner, reason, hits: state.hits },
  };
}

function strokeValue(value: unknown): RallyStroke | undefined {
  if (!value || typeof value !== "object") return;
  const { point, index, side, aim, at } = value as Partial<RallyStroke>;
  if (
    typeof point !== "number" ||
    !Number.isSafeInteger(point) ||
    point < 0 ||
    typeof index !== "number" ||
    !Number.isSafeInteger(index) ||
    index < 0 ||
    (side !== -1 && side !== 1) ||
    !aim ||
    !aims.includes(aim) ||
    typeof at !== "number" ||
    !Number.isSafeInteger(at) ||
    at < 0
  )
    return;
  return { point, index, side, aim, at };
}

function serve(state: RallyState, stroke: RallyStroke, court: RallyCourt): RallyState {
  if (stroke.at !== 0) return state;
  const first = state.phase === "ready";
  const server = first ? state.server : nextServer(state);
  if (stroke.side !== server || stroke.point !== state.point + (first ? 0 : 1)) return state;
  // A peer may send its next serve just before this client displays the
  // previous point. Its deterministic end is already known in that case.
  if (!first && state.phase === "flight") {
    const flight = state.flight!;
    if (state.age + serveGrace < flight.end.at || ms(state.age) <= (flight.receive?.closes ?? -1))
      return state;
  }
  const settled = finish(state);
  return {
    ...settled,
    phase: "flight",
    point: stroke.point,
    server,
    age: 0,
    stroke,
    hits: 1,
    best: Math.max(1, state.best),
    flight: flightFor(court, stroke, held(court, server), 0),
    lastPoint: undefined,
  };
}

export function rallyApply(state: RallyState, value: unknown, court: RallyCourt): RallyState {
  const stroke = strokeValue(value);
  if (!stroke) return state;
  if (stroke.index === 0) return serve(state, stroke, court);
  const { flight, stroke: previous } = state;
  const receive = flight?.receive;
  if (
    !flight ||
    !receive ||
    !previous ||
    stroke.point !== state.point ||
    stroke.index !== previous.index + 1 ||
    stroke.side !== receive.target.side ||
    stroke.at < receive.opens ||
    stroke.at > receive.closes
  )
    return state;
  // A timely return can arrive after the observer has provisionally called
  // the miss. Rewind that point once; stale strokes from past points fail above.
  const undone = state.phase === "point" ? state.lastPoint : undefined;
  const score = undone
    ? { ...state.score, [undone.winner]: state.score[undone.winner] - 1 }
    : state.score;
  const hits = state.hits + 1;
  return {
    ...state,
    phase: "flight",
    age: 0,
    hits,
    best: Math.max(state.best, hits),
    flight: flightFor(
      court,
      stroke,
      flightBall(flight, stroke.at / 1000),
      stroke.at - receive.ideal,
    ),
    stroke,
    score,
    lastPoint: undone ? undefined : state.lastPoint,
  };
}

export function rallyStep(state: RallyState, seconds: number, court: RallyCourt): RallyState {
  if (!Number.isFinite(seconds) || seconds <= 0 || state.phase === "ready") return state;
  const flight = state.flight!;
  const age = state.age + seconds;
  const receive = flight.receive;
  if (
    state.mode === "practice" &&
    state.phase === "flight" &&
    receive &&
    receive.target.side !== state.practiceSide &&
    ms(age) >= receive.ideal
  ) {
    const index = state.stroke!.index + 1;
    const aim = aims[Math.floor(index / 2) % aims.length]!;
    const stroke = { point: state.point, index, side: receive.target.side, aim, at: receive.ideal };
    return rallyStep(rallyApply(state, stroke, court), age - receive.ideal / 1000, court);
  }
  const elapsed = Math.min(age, flight.end.at + serveGrace);
  if (elapsed === state.age) return state;
  const next = { ...state, age: elapsed };
  return age >= flight.end.at ? finish(next) : next;
}

function action(state: RallyState): Pick<RallyFrame, "timing" | "turn"> {
  if (state.phase === "ready") return { timing: "serve", turn: state.server };
  const flight = state.flight!;
  if (state.phase === "point")
    return {
      timing: state.age >= flight.end.at + serveGrace ? "serve" : "waiting",
      turn: nextServer(state),
    };
  const receive = flight.receive;
  if (!receive) return { timing: "waiting" };
  const when = ms(state.age);
  const timing =
    when < receive.opens ? "approaching" : when <= receive.closes ? "swing" : "waiting";
  return { timing, turn: receive.target.side };
}

export function rallyStrike(state: RallyState, side: RallySide, aim: RallyAim, court: RallyCourt) {
  if (state.mode === "practice" && side !== state.practiceSide) return { state };
  const { timing, turn } = action(state);
  if (side !== turn || (timing !== "serve" && timing !== "swing")) return { state };
  const stroke: RallyStroke =
    timing === "serve"
      ? { point: state.point + (state.phase === "point" ? 1 : 0), index: 0, side, aim, at: 0 }
      : { point: state.point, index: state.stroke!.index + 1, side, aim, at: ms(state.age) };
  const next = rallyApply(state, stroke, court);
  return next === state ? { state } : { state: next, stroke };
}

export function rallyFrame(state: RallyState, court: RallyCourt): RallyFrame {
  const { phase, flight, score, stroke, hits, best, lastPoint } = state;
  const server =
    phase === "ready" ? state.server : phase === "point" ? nextServer(state) : undefined;
  const serving = server === undefined ? undefined : target(court, server, held(court, server));
  const nextAction = action(state);
  const atServe = nextAction.timing === "serve";
  const ball = atServe ? serving!.contact : flightBall(flight!, state.age);
  const receive = phase === "flight" ? flight?.receive : undefined;
  const when = ms(state.age);
  const window = receive && {
    progress: clamp((when - receive.opens) / Math.max(1, receive.closes - receive.opens), 0, 1),
    sweet: when > receive.ideal + lowBefore && when < receive.ideal + longAfter,
  };
  return {
    phase,
    ball,
    score,
    stroke,
    hits,
    best,
    lastPoint,
    ...nextAction,
    hitter: atServe ? serving : flight?.hitter,
    receiver: receive?.target,
    serving,
    window,
  };
}
