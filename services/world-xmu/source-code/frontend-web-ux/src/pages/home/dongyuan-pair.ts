import type { RallySide, RallyStroke } from "./dongyuan-rally";

type Position = { x: number; z: number };
type Session = { id: string; side: RallySide };
type Options = {
  position: () => Position;
  wake?: () => void;
  onError?: (reason: string) => void;
};
type Message = { token: string } & (
  | { action: "join"; consent: true; position: Position }
  | { action: "poll"; since: number }
  | { action: "stroke"; id: string; stroke: RallyStroke }
  | { action: "leave" }
);
type Attempt = {
  token: string;
  controller: AbortController;
  deadline?: ReturnType<typeof setTimeout>;
  cursor: number;
  session?: Session;
  incoming: RallyStroke[];
  outgoing: RallyStroke[];
};

const inviteTime = 60000;
const requestTime = 8500;
const pollInterval = 180;
const queueLimit = 64;

class BadResponse extends Error {}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new BadResponse();
  return value as Record<string, unknown>;
}

function count(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function strokeValue(value: unknown): RallyStroke {
  const { point, index, side, aim, at } = record(value);
  if (
    !count(point) ||
    !count(index) ||
    !count(at) ||
    (side !== -1 && side !== 1) ||
    (aim !== "left" && aim !== "center" && aim !== "right")
  )
    throw new BadResponse();
  return { point, index, side, aim, at };
}

async function post(body: Message, signal?: AbortSignal, keepalive = false) {
  const response = await fetch("/api/tennis", {
    method: "POST",
    mode: "same-origin",
    credentials: "omit",
    redirect: "error",
    cache: "no-store",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
    keepalive,
  });
  if (!response.ok) throw new BadResponse();
  const value: unknown = await response.json();
  return record(value);
}

function delay(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

async function request(attempt: Attempt, body: Message) {
  const signal = attempt.controller.signal;
  // Join, cursor poll and identical stroke replays are idempotent.
  for (let retry = 0; ; retry++) {
    signal.throwIfAborted();
    const deadline = new AbortController();
    const cancel = () => deadline.abort();
    signal.addEventListener("abort", cancel, { once: true });
    const timer = setTimeout(cancel, requestTime);
    try {
      return await post(body, deadline.signal);
    } catch (error) {
      if (retry || signal.aborted || error instanceof BadResponse || error instanceof SyntaxError)
        throw error;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
    }
  }
}

export function createDongyuanPair(options: Options) {
  let current: Attempt | undefined;
  let issue: string | undefined;

  function announce(reason: string) {
    issue = reason;
    options.onError?.(reason);
    options.wake?.();
  }

  function finish(attempt: Attempt, reason?: string) {
    if (current !== attempt) return;
    current = undefined;
    clearTimeout(attempt.deadline);
    attempt.controller.abort();
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("pagehide", hidden);
    // The server also expires an abandoned token when a network is unavailable.
    void post({ action: "leave", token: attempt.token }, undefined, true).catch(() => {});
    if (reason) announce(reason);
    else options.wake?.();
  }

  function hidden() {
    if (current) finish(current, "页面已离开，双人约球结束。");
  }

  function visibility() {
    if (document.hidden) hidden();
  }

  function receive(attempt: Attempt, value: Record<string, unknown>) {
    const { status, id, side, cursor, strokes } = value;
    if (status === "closed") {
      finish(attempt, "本次约球已结束，可以重新发起。");
      return;
    }
    if (!count(cursor) || cursor < attempt.cursor || !Array.isArray(strokes))
      throw new BadResponse();
    if (status === "waiting" && !attempt.session && cursor === 0 && !strokes.length) return;
    if (
      status !== "paired" ||
      typeof id !== "string" ||
      !id ||
      id.length > 128 ||
      (side !== -1 && side !== 1) ||
      strokes.length + attempt.incoming.length > queueLimit
    )
      throw new BadResponse();
    const currentSession = attempt.session;
    if (currentSession && (id !== currentSession.id || side !== currentSession.side))
      throw new BadResponse();
    let last = attempt.cursor;
    for (const event of strokes) {
      const { seq, stroke } = record(event);
      if (!count(seq) || seq <= last || seq > cursor) throw new BadResponse();
      const next = strokeValue(stroke);
      if (next.side === side) throw new BadResponse();
      attempt.incoming.push(next);
      last = seq;
    }
    attempt.cursor = cursor;
    if (!currentSession) {
      clearTimeout(attempt.deadline);
      attempt.session = { id, side };
    }
    if (!currentSession || strokes.length) options.wake?.();
  }

  async function monitor(attempt: Attempt, position: Position) {
    try {
      let reply = await request(attempt, {
        action: "join",
        token: attempt.token,
        consent: true,
        position,
      });
      while (current === attempt) {
        receive(attempt, reply);
        await delay(pollInterval);
        if (current !== attempt) return;
        reply = await request(attempt, {
          action: "poll",
          token: attempt.token,
          since: attempt.cursor,
        });
      }
    } catch {
      finish(attempt, "无法连接双人约球，可以重试或单人练习。");
    }
  }

  function invite() {
    if (current || document.hidden) return;
    issue = undefined;
    if (navigator.onLine === false) {
      announce("当前离线，可以单人练习。");
      return;
    }
    const { x, z } = options.position();
    if (!Number.isFinite(x) || !Number.isFinite(z) || !crypto.randomUUID) {
      announce("无法发起双人约球，可以单人练习。");
      return;
    }
    const attempt: Attempt = {
      token: crypto.randomUUID(),
      controller: new AbortController(),
      cursor: 0,
      incoming: [],
      outgoing: [],
    };
    current = attempt;
    attempt.deadline = setTimeout(
      () => finish(attempt, "暂时没有球友，可以重新发起或单人练习。"),
      inviteTime,
    );
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", hidden);
    void monitor(attempt, { x, z });
    options.wake?.();
  }

  async function flush(attempt: Attempt, id: string) {
    try {
      while (current === attempt && attempt.outgoing.length) {
        const reply = await request(attempt, {
          action: "stroke",
          token: attempt.token,
          id,
          stroke: attempt.outgoing[0]!,
        });
        if (reply.status !== "accepted") throw new BadResponse();
        attempt.outgoing.shift();
      }
    } catch {
      finish(attempt, "挥拍同步中断，可以重新发起约球。");
    }
  }

  return {
    invite,
    leave() {
      if (current) finish(current);
    },
    session: () => current?.session,
    pending: () => !!current && !current.session,
    send(stroke: RallyStroke) {
      const attempt = current;
      const paired = attempt?.session;
      if (!attempt || !paired || stroke.side !== paired.side) return;
      if (attempt.outgoing.length >= queueLimit) {
        finish(attempt, "挥拍同步中断，可以重新发起约球。");
        return;
      }
      attempt.outgoing.push(strokeValue(stroke));
      if (attempt.outgoing.length === 1) void flush(attempt, paired.id);
    },
    drain: (): readonly RallyStroke[] => current?.incoming.splice(0) ?? [],
    error: () => issue,
  };
}
