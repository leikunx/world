// Use the built local client and the same Web Audio decoder as the HUD.
// Fetch every section in order without running 33 minutes of audible sound.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:5298/");
assert(["127.0.0.1", "localhost"].includes(origin.hostname));
const assets = new URL("../../../dist/client/assets/", import.meta.url);
const lists = readdirSync(assets).filter(
  (name) =>
    name.startsWith("rec-") &&
    name.endsWith(".part") &&
    readFileSync(new URL(name, assets))[0] === 123,
);
assert.equal(lists.length, 3);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  await page.goto(new URL("robots.txt", origin).href);
  for (const file of lists) {
    for (const rate of [48000, 44100]) {
      const stats = await page.evaluate(
        async ({ file, rate }) => {
          const context = new OfflineAudioContext(2, rate, rate);
          const response = await fetch("/assets/" + file);
          const { parts, sizes, seconds } = await response.json();
          let played = 0,
            peak = 0,
            worstDelta = 0,
            greatestDrift = 0;
          const tail = [0, 0];
          for (const [i, url] of parts.entries()) {
            const res = await fetch(url);
            const bytes = await res.arrayBuffer();
            if (!res.ok || bytes.byteLength !== sizes[i]) throw Error("Missing bytes at " + url);
            const audio = await context.decodeAudioData(bytes);
            const skip = i ? Math.round(rate * 0.192) : 0;
            const count = Math.round(Math.min(seconds - i * 4.8, 4.8) * rate);
            greatestDrift = Math.max(greatestDrift, Math.abs(skip + count - audio.length));
            if (audio.numberOfChannels !== 2 || skip + count > audio.length + 1)
              throw Error("Missing samples at " + url);
            for (let channel = 0; channel < 2; channel++) {
              const samples = audio.getChannelData(channel);
              if (i) worstDelta = Math.max(worstDelta, Math.abs(samples[skip] - tail[channel]));
              for (let k = skip; k < Math.min(skip + count, audio.length); k += 29)
                peak = Math.max(peak, Math.abs(samples[k]));
              tail[channel] = samples[Math.min(skip + count, audio.length) - 1];
            }
            played += count;
          }
          return {
            file,
            rate,
            sections: parts.length,
            seconds,
            played: played / rate,
            peak,
            worstDelta,
            greatestDrift,
          };
        },
        { file, rate },
      );
      console.log(JSON.stringify(stats));
      assert(stats.greatestDrift <= 1);
      assert(Math.abs(stats.played - stats.seconds) < 0.001);
      assert(stats.peak > 0.05 && Number.isFinite(stats.worstDelta));
    }
  }
} finally {
  await browser.close();
}
