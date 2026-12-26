import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { Matrix4, Vector3 } from "three";

export function addressOf(address, revision) {
  const site = new URL(address);
  assert(["127.0.0.1", "localhost", "world-xmu.leikunx.com"].includes(site.hostname));
  const live = site.hostname === "world-xmu.leikunx.com";
  if (live) assert.equal(site.origin, "https://world-xmu.leikunx.com");
  assert.match(revision, /^[0-9a-f]{40}$/);
  assert(!site.username && !site.password);
  return site;
}
export async function checkRevision(site, revision, page) {
  if (site.hostname !== "world-xmu.leikunx.com") return;
  if (page) {
    // A long tunnel crossing can outlive an idle HTTPS connection. Retry
    // ONLY a timed-out version read. Never retry a mismatch, a response
    // with an error status, or any part of an actual walk.
    const id = await page.evaluate(async () => {
      for (let attempt = 0; ; attempt++) {
        try {
          const response = await fetch("/api/version", {
            cache: "no-store",
            credentials: "omit",
            redirect: "error",
            signal: AbortSignal.timeout(20000),
          });
          if (!response.ok) throw Error("Version check HTTP " + response.status);
          return (await response.json()).commitId;
        } catch (error) {
          if (attempt || error?.name !== "TimeoutError") throw error;
        }
      }
    });
    assert.equal(id, revision);
    return;
  }
  const response = execFileSync(
    "curl",
    [
      "-q",
      "--fail",
      "--silent",
      "--show-error",
      "--connect-timeout",
      "7",
      "--retry",
      "2",
      "--max-time",
      "20",
      "--header",
      "Cache-Control: no-cache",
      new URL("/api/version", site).href,
    ],
    { encoding: "utf8" },
  );
  assert.equal(JSON.parse(response).commitId, revision);
}

export function observe(input) {
  const seed = typeof input === "number" ? input : input.seed;
  // Use the player's single-person setting in the isolated, empty browser.
  // Camera tests must not join a public group or record other visitors.
  if (window === window.top && /^https?:$/.test(location.protocol)) {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    localStorage.setItem("siming.nickname.v1", "校园取景");
  }
  // No scene, save, position or movement input is assigned.
  Object.defineProperty(navigator, "doNotTrack", { value: "1" });
  let n = seed;
  Math.random = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
  const locations = new WeakMap();
  const states = new WeakMap();
  const p = WebGL2RenderingContext.prototype;
  // A low-tier frame may end with the lake reflection, which has a
  // perfectly valid perspective matrix but a reflected eye. In the
  // single-pass phone profile take the default draw buffer only.
  const direct = input.direct;
  const offscreen = new WeakMap();
  if (direct) {
    const bind = p.bindFramebuffer;
    p.bindFramebuffer = function (target, fb) {
      if (target !== this.READ_FRAMEBUFFER) offscreen.set(this, !!fb);
      return bind.call(this, target, fb);
    };
  }
  const get = p.getUniformLocation,
    set = p.uniformMatrix4fv;
  p.getUniformLocation = function (program, name) {
    const location = get.call(this, program, name);
    if (location && (name === "projectionMatrix" || name === "viewMatrix")) {
      locations.set(location, { program, name });
      if (!states.has(program)) states.set(program, {});
    }
    return location;
  };
  p.uniformMatrix4fv = function (...args) {
    const loc = locations.get(args[0]);
    if (loc && this.canvas.id === "world") {
      const state = states.get(loc.program);
      const start = args[3] ?? 0;
      state[loc.name] = Array.from(args[2].slice(start, start + 16));
      if (!offscreen.get(this) && state.viewMatrix && state.projectionMatrix?.[11] === -1) {
        window.__framePose = { ...state, stamp: performance.now() };
      }
    }
    return set.apply(this, args);
  };
}
export function pose({ projectionMatrix: projection, viewMatrix: view }, viewport) {
  const matrix = new Matrix4().fromArray(view).invert();
  const eye = new Vector3().setFromMatrixPosition(matrix);
  const aim = new Vector3(0, 0, -1).applyMatrix4(matrix);
  const up = new Vector3(0, 1, 0).transformDirection(matrix);
  const fov = (360 / Math.PI) * Math.atan(1 / projection[5]);
  const near = projection[14] / (projection[10] - 1),
    far = projection[14] / (projection[10] + 1);
  assert(near > 0 && far > near && fov > 0 && fov < 180);
  assert(Math.abs(projection[5] / projection[0] - viewport.width / viewport.height) < 0.005);
  return {
    position: eye.toArray(),
    target: aim.toArray(),
    up: up.toArray(),
    fov,
    near,
    far,
    view,
    projection,
  };
}
