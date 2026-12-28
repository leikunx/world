// Local real-time route test. The frame is the unchanged built game, launched
// from its public deep link. The parent can observe the DOM but never moves
// the player, sets the camera, changes the clock, or supplies a waypoint.
import { courtCrossing } from "./courtyard-controls.mjs";
import { edition, editionQuery, previousGround, revisedGround } from "../../src/edition";
import { createApp } from "../../../backend-service/index.ts";
import { routes, simulate, itinerary } from "./routes.mjs";
import { reviewDirectory } from "../../../sculta/tests/compare-dataset.mjs";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { clientDigest, digest } from "./client-digest.mjs";

const libraryQuery = new URLSearchParams(editionQuery).get("library");
const readingMdReal1 = process.env.MINGDE_READ_MD_REAL_1 === "1";
if (readingMdReal1 && (!previousGround || libraryQuery !== null))
  throw Error("MD-REAL-1 originals require the md-real-1.mjs preload");
const groundInReload = previousGround && !readingMdReal1;
export const replayEdition = groundInReload ? "ground8" : edition || "photo";
export const replayExperiment = libraryQuery === null ? undefined : `library=${libraryQuery}`;

function restoredAtArrival(end, resume) {
  if (!end || end[7] !== "walk" || resume?.type !== "reload" || resume.mode !== "walk")
    return false;
  const url = new URL(resume.url, "http://localhost");
  if (
    url.pathname !== "/" ||
    url.searchParams.getAll("library").length !== Number(libraryQuery !== null) ||
    url.searchParams.get("library") !== libraryQuery ||
    (url.searchParams.get("edition") ?? "") !== edition ||
    url.searchParams.getAll("ground").length !== Number(groundInReload) ||
    (groundInReload && url.searchParams.get("ground") !== "8") ||
    [...url.searchParams.keys()].some(
      (key) => !["view", "prefetch", "edition", "ground", "library"].includes(key),
    )
  )
    return false;
  const [x, z, altitude] = resume.position;
  return (
    altitude === 0 &&
    Math.hypot(x - end[1], z - end[2]) <= 0.01 &&
    resume.level === end[4] &&
    Math.abs(resume.rise - end[5]) <= 0.04 &&
    Math.abs(resume.surface + resume.rise - end[6] - end[5]) <= 0.04
  );
}

export function judge(route, reverse, live) {
  const { path, levels } = itinerary(route, reverse);
  const id = route.编号 + (reverse ? "-返" : "-往");
  const { samples } = live;
  const simulateResult = simulate(route, reverse);
  let maxMove = 0,
    total = 0,
    previous,
    started = false,
    ended = false;
  const stations = [],
    timestamps = [],
    seen = new Set();
  let maxDrift = 0,
    maxRise = 0;
  for (const [t, x, z, alt, level, rise, base, mode, where, zones] of samples) {
    if (![t, x, z, alt, level, rise, base].every(Number.isFinite))
      throw Error(id + " invalid telemetry");
    if (previous && t < previous[0]) throw Error(id + " non-monotone time");
    if (t < 0 || t > live.ms || ended) throw Error(id + " invalid sample range");
    const i = stations.length;
    if (i < path.length) {
      const d = Math.hypot(x - path[i][0], z - path[i][1]);
      // A near pass alone does not count. The stepper lands at the
      // actual control and reports it to the nearest centimetre.
      if (d <= 0.01) {
        const error = Math.max(Math.abs(rise + base - levels[i][0]), Math.abs(rise - levels[i][1]));
        maxDrift = Math.max(maxDrift, d);
        maxRise = Math.max(maxRise, error);
        stations.push({ i, t, x, z, level, base, rise, where, zones, error, d });
      }
    }
    if (previous) {
      const step = Math.hypot(x - previous[1], z - previous[2]);
      maxMove = Math.max(maxMove, step);
      total += step;
      if (mode === "guided" && t > previous[0]) timestamps.push(t - previous[0]);
    }
    if (mode === "guided") started = true;
    if (mode === "walk" && started) ended = true;
    if (alt !== 0 || !["walk", "guided"].includes(mode))
      throw Error(id + " unexpected travel mode");
    seen.add(where);
    previous = [t, x, z];
  }
  const last = path.at(-1);
  const endError = previous ? Math.hypot(previous[1] - last[0], previous[2] - last[1]) : null;
  timestamps.sort((a, b) => a - b);
  const pass =
    started &&
    ended &&
    stations.length === path.length &&
    maxMove <= 0.7 &&
    endError <= 0.3 &&
    timestamps.length > 0 &&
    live.ms >= (1000 * route.里程米) / 7 &&
    Math.abs(total - route.里程米) < Math.max(0.3, route.里程米 * 0.01) &&
    !live.errors.length &&
    live.ms <= 1000 * route.超时秒 &&
    live.visible;
  return {
    id,
    pass,
    space: pass && maxRise <= 0.04,
    restored: restoredAtArrival(samples.at(-1), live.resume),
    stations,
    maxMove,
    maxDrift,
    maxRise,
    endError,
    started,
    ended,
    distance: total,
    expected: route.里程米,
    frames: samples.length,
    ms: live.ms,
    P95: timestamps[Math.floor(0.95 * timestamps.length)],
    maxFrame: timestamps.at(-1),
    seen: [...seen],
    errors: live.errors,
    visible: live.visible,
    agent: live.agent,
    viewport: live.viewport,
    resources: live.resources,
    physics: simulateResult,
  };
}

async function browserRun(queue) {
  const status = document.querySelector("output"),
    frame = document.querySelector("iframe");
  const sleepFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  for (const [i, job] of queue.entries()) {
    status.textContent = i + 1 + " / " + queue.length + " · " + job.id + " · " + job.name;
    status.dataset.job = job.id;
    const start = performance.now(),
      samples = [],
      errors = [];
    let active = false,
      visible = true,
      windowRef;
    document.onvisibilitychange = () => {
      if (document.hidden) visible = false;
    };
    await new Promise((resolve) => {
      frame.onload = resolve;
      frame.src =
        "/?route=" +
        job.route +
        "&reverse=" +
        Number(job.reverse) +
        "&time=day&view=first&prefetch=0" +
        job.editionQuery;
    });
    const doc = frame.contentDocument;
    windowRef = frame.contentWindow;
    windowRef.addEventListener("error", (e) => errors.push(e.message || "resource"));
    windowRef.addEventListener("unhandledrejection", (e) => errors.push(String(e.reason)));
    const canvas = doc.querySelector("#world");
    canvas?.addEventListener("webglcontextlost", () => errors.push("context lost"));
    while (performance.now() - start < 1000 * job.timeout) {
      await sleepFrame();
      if (document.hidden || doc.hidden) visible = false;
      const d = canvas?.dataset;
      if (!d?.position || !d.mode || doc.getElementById("boot")) {
        if (performance.now() - start > 18000) {
          errors.push("loading");
          break;
        }
        continue;
      }
      samples.push([
        Math.round(performance.now() - start),
        ...d.position.split(",").map(Number),
        +d.level,
        +d.rise,
        +d.surface,
        d.mode,
        d.place,
        d.zones,
        +d.heading,
        doc.querySelector("#place")?.textContent,
      ]);
      if (d.mode === "guided") active = true;
      else if (active) break;
      if (!active && performance.now() - start > 18000) {
        errors.push("no guide");
        break;
      }
    }
    const live = {
      samples,
      errors,
      visible,
      ms: Math.round(performance.now() - start),
      viewport: [frame.clientWidth, frame.clientHeight],
      resources: windowRef.performance
        .getEntriesByType("resource")
        .map((e) => [new URL(e.name).pathname, e.transferSize, e.duration]),
      agent: navigator.userAgent,
    };
    // Reload the address left by the game. Supplying a place or a route here
    // would hide a bad save. Keep the reload out of the walking stopwatch.
    if (active && samples.at(-1)?.[7] === "walk") {
      const reloadStart = performance.now();
      windowRef.location.reload();
      while (performance.now() - reloadStart < 18000) {
        await sleepFrame();
        const next = frame.contentDocument;
        if (!next || next === doc || next.getElementById("boot")) continue;
        const d = next.getElementById("world")?.dataset;
        if (!d?.position || !d.mode) continue;
        live.resume = {
          type: windowRef.performance.getEntriesByType("navigation")[0]?.type,
          url: next.location.pathname + next.location.search,
          position: d.position.split(",").map(Number),
          mode: d.mode,
          level: +d.level,
          rise: +d.rise,
          surface: +d.surface,
          ms: Math.round(performance.now() - reloadStart),
        };
        break;
      }
    }
    const res = await fetch("/review/result/" + job.id, {
      method: "POST",
      body: JSON.stringify(live),
    });
    if (!res.ok) throw Error(await res.text());
  }
  frame.remove();
  document.onvisibilitychange = null;
  status.textContent = "已完成 " + queue.length + " 段。结果见本机报告。";
  await fetch("/review/finished", { method: "POST" });
}

async function run() {
  const dir = reviewDirectory(process.argv[2]);
  if (existsSync(dir)) throw Error("Use a new private directory");
  const root = resolve(process.argv[3] ?? "dist/client");
  const game = await createApp(root);
  const hash = digest(readFileSync(join(root, "index.html")));
  const build = clientDigest(root);
  const port = Number(process.env.MINGDE_REPLAY_PORT || 55738);
  const origin = "http://127.0.0.1:" + port;
  const ids = process.argv[4]?.split(",");
  const journeys =
    revisedGround && ids?.some((id) => id.startsWith("N014-"))
      ? [...routes, courtCrossing]
      : routes;
  const queue = journeys
    .flatMap((route) =>
      [false, true].map((reverse) => ({
        id: route.编号 + (reverse ? "-back" : "-out"),
        name: route.名称,
        route: route.编号,
        editionQuery,
        reverse,
        timeout: route.超时秒,
      })),
    )
    .filter((t) => !ids || ids.includes(t.id));
  if (!queue.length) throw Error("No routes selected");
  mkdirSync(dir, { recursive: true });
  const results = [],
    failures = [],
    remaining = new Set(queue.map((t) => t.id));
  const html =
    '<!doctype html><meta charset=utf-8><title>明德中学 · 校园漫游实测</title><link rel=icon href="data:,"><style>body{margin:0;background:#152f26;color:white;font:16px/42px system-ui}main{width:min(100vw,960px);margin:auto}iframe{border:0;width:100%;aspect-ratio:16/9;background:#e5e4d6}button{font:inherit;padding:0 14px}</style><main><output>实测校园双向路线 </output><button>开始步行</button><iframe title="校园漫游"></iframe></main><script type="module" src="/review/client"></script>';
  const client =
    "const run=" +
    browserRun.toString() +
    ';const b=document.querySelector("button");b.onclick=()=>{b.remove();run(' +
    JSON.stringify(queue) +
    ').catch(e=>{document.querySelector("output").textContent=e.message;console.error(e)})}';
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port,
    maxRequestBodySize: 8 * 1024 * 1024,
    async fetch(req) {
      const u = new URL(req.url);
      if (u.origin !== origin || (req.method === "POST" && req.headers.get("origin") !== origin))
        return new Response("Forbidden", { status: 403 });
      if (u.pathname === "/review/test")
        return new Response(html, {
          headers: { "Content-Type": "text/html;charset=utf-8", "Cache-Control": "no-store" },
        });
      if (u.pathname === "/review/client")
        return new Response(client, {
          headers: { "Content-Type": "text/javascript;charset=utf-8", "Cache-Control": "no-store" },
        });
      if (u.pathname === "/review/finished" && req.method === "POST" && !remaining.size) {
        const passed = results.filter((r) => r.pass && r.space && r.restored).length;
        console.log("COMPLETE", passed, "/", queue.length);
        writeFileSync(
          join(dir, "replay.json"),
          JSON.stringify(
            {
              hash,
              build,
              edition: replayEdition,
              experiment: replayExperiment,
              results,
              failures,
            },
            null,
            2,
          ) + "\n",
        );
        setTimeout(() => {
          server.stop(true);
          process.exitCode = Number(passed !== queue.length);
        }, 500);
        return new Response("ok");
      }
      const job = queue.find((t) => "/review/result/" + t.id === u.pathname);
      if (job && req.method === "POST" && remaining.has(job.id)) {
        const bytes = await req.text();
        writeFileSync(join(dir, job.id + ".json.gz"), gzipSync(bytes), { flag: "wx" });
        try {
          const result = judge(
            journeys.find((r) => r.编号 === job.route),
            job.reverse,
            JSON.parse(bytes),
          );
          console.log(
            new Date().toISOString(),
            job.id,
            result.pass,
            result.space,
            result.frames,
            result.ms,
            result.maxRise,
            result.maxMove,
            result.stations.length,
            JSON.stringify(result.errors),
            result.restored ? "restored" : "reload failed",
          );
          results.push(result);
          writeFileSync(join(dir, job.id + ".json"), JSON.stringify(result, null, 2) + "\n");
        } catch (e) {
          console.error(job.id, e);
          failures.push([job.id, String(e)]);
        }
        remaining.delete(job.id);
        return new Response("ok");
      }
      const response = await game(req);
      if (response.status >= 400) console.error(response.status, u.pathname);
      return response;
    },
  });
  console.log("READY", origin + "/review/test", hash, queue.length);
}
if (import.meta.main) {
  if (readingMdReal1) throw Error("Use the historical measurement checkout to capture MD-REAL-1");
  await run();
}
