// Playwright enables focus emulation in its own session. To exercise an actual
// hidden tab use a disposable Chrome profile and a private pipe to that child.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { preview } from "./site.mjs";

const { site, stop, out } = await preview();
assert(["127.0.0.1", "localhost"].includes(new URL(site).hostname));
const profile = await mkdtemp(resolve(tmpdir(), "minhang-tab-"));
const exe =
  process.env.CHROME_PATH ||
  (process.platform === "darwin"
    ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    : "google-chrome");
const chrome = spawn(
  exe,
  [
    "--remote-debugging-pipe",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-sync",
    "--disable-background-networking",
    "--window-size=1280,800",
    "--user-data-dir=" + profile,
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] },
);
const closed = once(chrome, "exit").catch(() => {});
let fragment = "",
  id = 0;
const callbacks = new Map();
chrome.stdio[4].setEncoding("utf8").on("data", (data) => {
  const packets = (fragment + data).split("\0");
  fragment = packets.pop();
  for (const packet of packets) {
    const response = JSON.parse(packet);
    if (response.id) callbacks.get(response.id)?.(response);
  }
});
const send = (method, params = {}, sessionId) =>
  new Promise((ok, fail) => {
    const n = ++id;
    const timeout = setTimeout(() => {
      callbacks.delete(n);
      fail(Error("No response " + method));
    }, 50000);
    callbacks.set(n, ({ result, error }) => {
      clearTimeout(timeout);
      callbacks.delete(n);
      if (error) fail(Error(error.message));
      else ok(result);
    });
    chrome.stdio[3].write(JSON.stringify({ method, params, id: n, sessionId }) + "\0");
  });
async function tab(path) {
  console.log("Testing background visibility", path);
  const { targetId } = await send("Target.createTarget", {
    url: site + path,
    newWindow: false,
    background: false,
  });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send(
      "Runtime.evaluate",
      { expression, returnByValue: true },
      sessionId,
    );
    if (exceptionDetails)
      throw Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  };
  const wait = async (condition) => {
    for (let i = 0; i < 200; i++) {
      if (await evaluate(condition)) return;
      await delay(140);
    }
    throw Error("Tab did not reach " + condition);
  };
  const key = (code, down) =>
    send(
      "Input.dispatchKeyEvent",
      {
        type: down ? "keyDown" : "keyUp",
        key: code,
        code: "Key" + code.toUpperCase(),
        windowsVirtualKeyCode: code.toUpperCase().charCodeAt(0),
      },
      sessionId,
    );
  const read = () =>
    evaluate(
      "({hidden:document.hidden,position:[sjtuStats().x,sjtuStats().y],camera:sjtuStats().camera,events:window.tabHistory,frames:window.framesSinceHide,actor:document.body.dataset.actor})",
    );
  const active = () => send("Target.activateTarget", { targetId });
  const close = () => send("Target.closeTarget", { targetId });
  await active();
  await wait(
    "!!(document.body?.dataset.ready && window.sjtuStats && !document.hidden && !sjtuStats().pending && !sjtuStats().queue.length)",
  );
  await evaluate(`{
   window.tabHistory=[];window.framesSinceHide=0
   const raf=window.requestAnimationFrame.bind(window)
   window.requestAnimationFrame=f=>raf(t=>{if(document.hidden)window.framesSinceHide++;f(t)})
   document.addEventListener('visibilitychange',()=>window.tabHistory.push([document.visibilityState,performance.now()]))
 }`);
  const walk = path.startsWith("/?");
  if (walk) {
    await wait("document.body.dataset.actor==='changfeng'");
    await key("w", true);
    await wait("sjtuStats().pace>0.25");
  } else await evaluate("document.querySelector('[aria-label=放大]').click()");
  const cover = (
    await send("Target.createTarget", { url: "about:blank", newWindow: false, background: false })
  ).targetId;
  await send("Target.activateTarget", { targetId: cover });
  await wait("document.hidden");
  const hidden = await read();
  await delay(1750);
  const still = await read();
  assert.deepEqual(still, hidden);
  assert.equal(still.frames, 0);
  await active();
  await wait("!document.hidden");
  await delay(480);
  const resumed = await read();
  assert.equal(resumed.events.at(-2)[0], "hidden");
  assert.equal(resumed.events.at(-1)[0], "visible");
  if (walk) {
    await key("w", false);
    assert.deepEqual(still.position, resumed.position);
    await key("s", true);
    await delay(490);
    await key("s", false);
    await wait("sjtuStats().speed===0");
    assert(Math.hypot(...(await read()).position.map((n, i) => n - resumed.position[i])) > 0.12);
  } else {
    assert.equal(still.camera, resumed.camera);
    await evaluate("document.querySelector('[aria-label=缩小]').click()");
    await wait("sjtuStats().camera!==" + JSON.stringify(resumed.camera));
  }
  const action = await read();
  await send("Target.closeTarget", { targetId: cover });
  await close();
  return { path, hidden, resumed, action };
}
try {
  const log = [];
  console.log((await send("Browser.getVersion")).product);
  for (const path of ["/?inspect", "/sky-view?inspect", "/sky-view?mode=sandbox&inspect"]) {
    const record = await tab(path);
    console.log(JSON.stringify(record));
    log.push(record);
  }
  await writeFile(resolve(out, "background.json"), JSON.stringify(log, null, 2));
} finally {
  if (chrome.exitCode === null && chrome.pid) {
    await send("Browser.close").catch(() => {});
    const forced = setTimeout(() => chrome.kill(), 8000);
    await closed;
    clearTimeout(forced);
  }
  await stop();
  await rm(profile, { recursive: true, force: true, maxRetries: 4 });
}
