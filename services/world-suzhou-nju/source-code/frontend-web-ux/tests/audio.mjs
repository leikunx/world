import assert from "node:assert/strict";
import { exercise, scene, keys } from "./browser.mjs";

// Observe real audio clocks and completed oscillator callbacks in an isolated browser.
// A silent but running Web Audio graph still wakes the audio process every few ms.
await exercise(async ({ open, base }) => {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  const p = await open();
  await p.addInitScript(() => {
    const sessions = (window.audioSessions = []);
    window.AudioContext = class extends AudioContext {
      ends = 0;
      constructor(...args) {
        super(...args);
        sessions.push(this);
      }
      createOscillator() {
        const source = super.createOscillator();
        source.addEventListener("ended", () => this.ends++);
        return source;
      }
    };
  });
  const silent = async (n) => {
    await p.waitForFunction(
      (min) => {
        const current = window.audioSessions.at(-1);
        return current?.ends >= min && current.state === "suspended";
      },
      n,
      { timeout: 3500 },
    );
    const time = () => p.evaluate(() => window.audioSessions.at(-1).currentTime);
    const a = await time();
    await p.waitForTimeout(400);
    assert(a > 0);
    assert.equal(await time(), a);
  };
  await p.goto("/?prefetch=0");
  await scene(p, "game");
  assert.equal(await p.evaluate(() => audioSessions.length), 0);
  await p.click("#sound");
  await silent(2);
  await p.keyboard.press("Space");
  await silent(3);
  await keys(p, "w", 1300);
  await silent(5);
  await p.keyboard.press("Space");
  await p.waitForFunction(() => audioSessions[0].state === "running");
  await p.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })),
  );
  await p.waitForFunction(() => audioSessions[0].state === "suspended", null, { timeout: 1000 });
  await p.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
  );
  await p.click("#map");
  await scene(p, "sandbox");
  await silent(5);
  await p.keyboard.press("m");
  await scene(p, "game");
  await p.click("#sound");
  await p.waitForFunction(() => audioSessions[0].state === "closed");
  await p.evaluate(() => {
    for (let i = 0; i < 3; i++) document.getElementById("sound").click();
  });
  await silent(2);
  assert.deepEqual(await p.evaluate(() => audioSessions.map((c) => c.state)), [
    "closed",
    "closed",
    "suspended",
  ]);
  await p.click("#sound");
  await p.waitForFunction(() => audioSessions.every((c) => c.state === "closed"));
  console.log(
    "Audio sleeps after chimes, jumping, footsteps and hiding. Mute releases every context.",
  );
});

// A slow optional module must not keep a hidden tab's audio hardware awake.
await exercise(async ({ open, base }) => {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  const p = await open(true);
  await p.addInitScript(() => {
    window.AudioContext = class extends AudioContext {
      constructor(...args) {
        super(...args);
        window.pendingAudio = this;
      }
    };
  });
  let release;
  const moduleGate = new Promise((resolve) => {
    release = resolve;
  });
  await p.route("**/assets/sound-*.js", async (route) => {
    await moduleGate;
    await route.continue();
  });
  await p.goto("/?prefetch=0");
  await scene(p, "game");
  try {
    await Promise.all([p.waitForRequest("**/assets/sound-*.js"), p.tap("#sound")]);
    await p.waitForFunction(() => pendingAudio.state === "running");
    await p.evaluate(() =>
      window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })),
    );
    await p.waitForFunction(() => pendingAudio.state === "suspended", null, { timeout: 1500 });
  } finally {
    release();
  }
  await p.locator('#sound[aria-pressed="true"]').waitFor({ state: "attached" });
  assert.equal(await p.evaluate(() => pendingAudio.state), "suspended");
  await p.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
  );
  const previous = await p.evaluate(() => pendingAudio.currentTime);
  await p.tap("#jump");
  await p.waitForFunction(
    (time) => pendingAudio.currentTime > time + 0.1 && pendingAudio.state === "suspended",
    previous,
  );
  await p.tap("#sound");
  await p.waitForFunction(() => pendingAudio.state === "closed");
  console.log("Touch audio loading across pagehide, pageshow, jump and mute passed.");
});
