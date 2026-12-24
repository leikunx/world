import { expect, test } from "bun:test";
import { runInNewContext } from "node:vm";

const source = new Bun.Transpiler({ loader: "ts" }).transformSync(
  (await Bun.file(new URL("../src/index.ts", import.meta.url)).text()).replace(
    "export function",
    "function",
  ),
);
function scripts(url: string, doNotTrack = "0") {
  const appended: HTMLScriptElement[] = [];
  const context = {
    location: new URL(url),
    navigator: { doNotTrack },
    document: {
      querySelector: (selector: string) =>
        selector === "script[data-lx-telemetry]" && appended[0]?.dataset.lxTelemetry,
      createElement: (name: string) => {
        expect(name).toBe("script");
        return { dataset: {} };
      },
      head: { append: (script: HTMLScriptElement) => appended.push(script) },
    },
  };
  runInNewContext(source, context);
  expect(appended).toHaveLength(0);
  const ready = 'startTelemetry("world-suzhou", ["/", "/map", "/sky-view"])';
  runInNewContext(ready + ";" + ready, context);
  return appended;
}

test("ready views share one low-priority script without private parameters", () => {
  for (const path of ["/?place=private#pin", "/map?area=6", "/sky-view?mode=sandbox"]) {
    const entry = scripts("https://world-suzhou.leikunx.com" + path);
    expect(entry).toHaveLength(1);
    expect(entry[0]).toMatchObject({
      src: "/_telemetry/client.js",
      async: true,
      fetchPriority: "low",
      referrerPolicy: "no-referrer",
      dataset: { lxTelemetry: "true" },
    });
    expect(scripts("https://world-suzhou.leikunx.com" + path, "1")).toEqual([]);
  }
});

test("previews, other hosts, files, APIs and unmatched routes have no collector", () => {
  for (const url of [
    "http://localhost:5308/",
    "http://world-suzhou.leikunx.com/",
    "https://world-issues.leikunx.com/",
    "https://world-suzhou.leikunx.com.evil.test/",
    "https://world-suzhou.leikunx.com:8443/map",
    ...["/api/save", "/assets/app.js", "/_telemetry/config", "/404.html", "/other"].map(
      (path) => "https://world-suzhou.leikunx.com" + path,
    ),
  ])
    expect(scripts(url)).toEqual([]);
});
