// Workstation only. The child is the actual Bun server, so the cost of
// running hundreds of test clients is excluded from the one-second samples.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { startCampus } from "../../backend-service/social-server";
import type { Down, Motion } from "@libraries/xmu-multiplayer/protocol";
import { legacySites } from "../../backend-service/social-sites";
const second = 1000;
const actors = Number(process.argv[2] ?? 20);
const duration = Number(process.argv[3] ?? 15);
// Drive the real pressure guard after all handshakes. Never change the
// production clock, expose a debug route or force a rate on the clients.
const ceiling = Number(process.argv[4] ?? 5);
const privateChat = process.argv[5] === "private";
const chat = privateChat || process.argv[5] === "chat";
assert([1, 2, 3, 5].includes(ceiling));
assert(actors >= 2 && actors <= 500 && duration >= 5);
if (chat) assert(actors % 2 === 0, "Chat exercise requires pairs of players");
if (process.env.XMU_SAMPLE_CHILD === "1") {
  let total = 0,
    busy = 0;
  let room: ReturnType<typeof startCampus>["campus"] | undefined;
  const app = startCampus({
    port: 0,
    directory: process.env.WORLD_XMU_DATA_DIRECTORY!,
    sample: () => {
      total += 100;
      if (room?.active.size === actors)
        busy += ceiling === 1 ? 51 : ceiling === 2 ? 41 : ceiling === 3 ? 31 : 0;
      return { busy, total };
    },
  });
  room = app.campus;
  process.send!({ origin: app.server.url.origin });
  let used = process.cpuUsage(),
    start = performance.now();
  const interval = setInterval(() => {
    const now = performance.now(),
      value = process.cpuUsage();
    const cpu = (value.user + value.system - used.user - used.system) / (now - start) / 10;
    process.send!({
      players: app.campus.active.size,
      cpu: Number(cpu.toFixed(2)),
      rss: Math.ceil(process.memoryUsage().rss / 1048576),
      hz: app.campus.hz,
    });
    used = value;
    start = now;
  }, second);
  process.on("message", async () => {
    clearInterval(interval);
    await app.stop();
    process.exit(0);
  });
  process.on("disconnect", () => process.exit(1));
} else {
  const directory = mkdtempSync(join(tmpdir(), "siming-load-"));
  const rates: number[] = [],
    rss: number[] = [];
  let observedHz = 0,
    received = 0,
    bytes = 0,
    max = 0,
    min = Infinity,
    who = 0,
    rank = 0,
    total = 0,
    stamps = 0,
    closed = 0,
    connected = 0;
  let ready!: (origin: string) => void;
  const listener = new Promise<string>((resolve) => {
    ready = resolve;
  });
  const child = Bun.spawn(
    [
      process.execPath,
      "--no-install",
      "--smol",
      import.meta.path,
      String(actors),
      String(duration),
      String(ceiling),
    ],
    {
      stdout: "inherit",
      stderr: "inherit",
      env: { ...process.env, WORLD_XMU_DATA_DIRECTORY: directory, XMU_SAMPLE_CHILD: "1" },
      ipc(m) {
        if (m.origin) return ready(m.origin);
        if (m.players === actors) {
          observedHz = m.hz;
          rates.push(m.cpu);
          rss.push(m.rss);
        }
        console.log(JSON.stringify({ ...m, frames: received, bytes }));
        received = bytes = 0;
      },
    },
  );
  // This service also type-checks the DOM, whose constructor omits Bun's options.
  const Socket = WebSocket as typeof WebSocket & {
    new (url: string, options: Bun.WebSocketOptions): WebSocket;
  };
  const pool: WebSocket[] = [];
  const pairs: { id: string; socket: WebSocket; audience: string[] }[] = [];
  let messages = 0,
    receipts = 0,
    delivered = 0,
    viewed = 0,
    deliveries = 0,
    replies = 0,
    refused = 0;
  const timers = new Set<ReturnType<typeof setInterval>>();
  try {
    const origin = await Promise.race([
      listener,
      Bun.sleep(10000).then(() => {
        throw Error("Server unavailable");
      }),
    ]);
    const send = async (i: number) => {
      const r = await fetch(origin + "/api/campus/session", {
        method: "POST",
        headers: { origin },
      });
      assert(r.ok);
      const socket = new Socket(origin.replace(/^http/, "ws") + "/api/campus/live", {
        headers: { Origin: origin, Cookie: r.headers.get("set-cookie")!.split(";")[0]! },
      });
      pool.push(socket);
      const guest = { id: "", socket, audience: [] as string[] };
      const pending = new Map<string, "delivered" | "viewed">();
      const joined = Promise.withResolvers<void>();
      const timeout = setTimeout(() => joined.reject(Error("Missing campus hello: " + i)), 15000);
      let seen = false;
      const pose: Motion = {
        x: -753,
        y: 4,
        z: -517,
        yaw: 0,
        speed: 2,
        mode: "foot",
        avatar: "changfeng",
        electric: false,
        skin: i % 3,
      };
      const tell = (m: unknown) => {
        if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(m));
      };
      let step = i * 7;
      const move = () => {
        step++;
        pose.x = -753 + Math.round(390 * Math.sin(0.07 * step)) * 0.01;
        pose.z = -517 + Math.round(390 * Math.cos(0.07 * step)) * 0.01;
        tell({ type: "move", pose });
      };
      let interval: ReturnType<typeof setInterval> | undefined;
      let rate = 0;
      const setRate = (hz: number) => {
        if (rate === hz) return;
        if (interval) {
          clearInterval(interval);
          timers.delete(interval);
        }
        if (hz) {
          interval = setInterval(move, second / hz);
          timers.add(interval);
        }
        rate = hz;
      };
      socket.onclose = (e) => {
        closed++;
        if (interval) clearInterval(interval);
        joined.reject(Error("Socket closed before hello: " + e.code));
      };
      socket.onmessage = ({ data }) => {
        bytes += Buffer.byteLength(data);
        received++;
        const m: Down = JSON.parse(data);
        if (m.type === "hello") {
          connected++;
          joined.resolve();
          guest.id = m.me.id;
          pairs.push(guest);
          tell({ type: "choose", list: { pins: [], hidden: [] }, pause: true, chat: "ready" });
          move();
          tell({ type: "visit", site: legacySites[0] });
          setRate(m.hz);
        }
        if (m.type === "peers") {
          if (!seen) {
            seen = true;
            who++;
          }
          max = Math.max(max, m.actors.length);
          if (connected === actors) min = Math.min(min, m.actors.length);
        }
        if (m.type === "ranking") rank++;
        if (m.type === "mark") stamps++;
        if (m.type === "audience") guest.audience = privateChat ? (m.direct ?? []) : m.ids;
        if (m.type === "chatError") refused++;
        if (m.type === "receipt") {
          assert.equal(pending.get(m.id), m.state);
          if (m.state === "delivered") {
            delivered++;
            pending.set(m.id, "viewed");
          } else {
            viewed++;
            pending.delete(m.id);
          }
        }
        if (m.type === "chat") {
          if (privateChat) {
            assert(m.id);
            const peer = pairs[pairs.indexOf(guest) ^ 1]!;
            assert.equal(m.direct?.peer.id, peer.id);
            if (m.sent) {
              assert.equal(m.sent, 1);
              pending.set(m.id, "delivered");
            } else {
              assert.equal(m.from.id, peer.id);
              tell({ type: "receipt", state: "delivered", ids: [m.id] });
              tell({ type: "receipt", state: "viewed", ids: [m.id] });
            }
          }
          if (m.sent) {
            receipts++;
            deliveries += m.sent;
          } else replies++;
        }
        if (m.type === "total") {
          setRate(m.hz);
          total = m.count;
        }
      };
      // A successful session POST precedes the WebSocket upgrade. Pace
      // batches by the actual hello, even on a busy test workstation.
      await joined.promise.finally(() => clearTimeout(timeout));
    };
    for (let n = 0; n < actors; n += 10) {
      await Promise.all(Array.from({ length: Math.min(10, actors - n) }, (_, i) => send(n + i)));
      await Bun.sleep(65);
    }
    if (chat) {
      // Mutual pins keep one known recipient while the other nine slots
      // rotate as the crowd moves. Use only the audience the server displayed.
      pairs.forEach(({ socket }, i) =>
        socket.send(
          JSON.stringify({
            type: "choose",
            list: { pins: [pairs[i ^ 1]!.id], hidden: [] },
            pause: true,
            chat: "open",
            direct: privateChat,
          }),
        ),
      );
    }
    await Bun.sleep(2000);
    // A burst of user actions, simultaneous with ongoing motion.
    for (const ws of pool) {
      ws.send(JSON.stringify({ type: "list", q: "", offset: 0 }));
      ws.send(JSON.stringify({ type: "stamp", site: legacySites[0] }));
      ws.send(JSON.stringify({ type: "rank", board: "all" }));
      ws.send(JSON.stringify({ type: "rank", board: "today" }));
      await Bun.sleep(2);
    }
    const until = performance.now() + duration * second;
    while (chat && performance.now() < until - 2000) {
      for (const [i, guest] of pairs.entries()) {
        assert(guest.audience.includes(pairs[i ^ 1]!.id));
        assert(guest.audience.length <= 10);
        guest.socket.send(
          JSON.stringify(
            privateChat
              ? {
                  type: "whisper",
                  text: "芙蓉湖见 🌿",
                  to: pairs[i ^ 1]!.id,
                  wave: messages < actors,
                }
              : { type: "chat", text: "芙蓉湖见 🌿", to: guest.audience },
          ),
        );
        messages++;
      }
      await Bun.sleep(4000);
    }
    await Bun.sleep(Math.max(0, until - performance.now()));
    console.log(
      "RESULT " +
        JSON.stringify({
          actors,
          ceiling,
          observedHz,
          connected,
          who,
          total,
          closed,
          max,
          min,
          stamps,
          rank,
          ...(chat ? { messages, receipts, deliveries, replies, refused } : {}),
          ...(privateChat ? { delivered, viewed } : {}),
          peakCPU: Math.max(...rates),
          meanCPU: Number((rates.reduce((a, b) => a + b, 0) / rates.length).toFixed(2)),
          peakRSS: Math.max(...rss),
        }),
    );
    assert.equal(observedHz, Math.min(ceiling, actors >= 300 ? 2 : actors >= 100 ? 3 : 5));
    assert.equal(connected, actors);
    assert.equal(total, actors);
    assert.equal(who, actors);
    assert.equal(max, Math.min(10, actors - 1));
    assert.equal(closed, 0);
    assert.equal(stamps, actors);
    assert.equal(rank, 2 * actors);
    if (chat) {
      assert(messages >= actors);
      assert.equal(receipts, messages);
      assert.equal(refused, 0);
      assert.equal(deliveries, replies);
      assert(deliveries >= messages && deliveries <= 10 * messages);
      if (privateChat) {
        assert.equal(delivered, messages);
        assert.equal(viewed, messages);
      }
    }
    assert(rates.length >= duration - 1);
  } finally {
    timers.forEach((t) => clearInterval(t));
    pool.forEach((s) => {
      s.onmessage = null;
      s.close();
    });
    child.send("stop");
    await child.exited;
    rmSync(directory, { recursive: true, force: true });
  }
}
