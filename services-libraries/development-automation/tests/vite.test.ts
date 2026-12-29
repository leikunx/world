import { expect, test } from "bun:test";
import { resolve } from "node:path";
import { clientBuildOptions, threePages } from "../src/vite";

const root = resolve("example service");
const web = resolve(root, "source-code/frontend-web-ux");
const entry = resolve(root, "node_modules/three/src/Three.js");

test("pages use only the service's explicit Vite configuration", () => {
  const options = threePages(root);
  expect(options).toEqual({
    root: web,
    configFile: false,
    envFile: false,
    appType: "mpa",
    resolve: { alias: [{ find: /^three$/, replacement: entry }] },
  });
  const first = options.resolve.alias[0]!;
  expect(String(first.find)).toBe("/^three$/");
  expect(first.replacement).toBe(entry);
});

test("resolution keeps extra aliases after the bare Three.js import", () => {
  const addons = { find: "three/addons", replacement: resolve(root, "local addons") };
  const alias = [addons];
  const dedupe = ["three"];
  const custom = threePages(root, { preserveSymlinks: true, dedupe, alias });
  expect(custom.resolve).toEqual({
    preserveSymlinks: true,
    dedupe: ["three"],
    alias: [{ find: /^three$/, replacement: entry }, addons],
  });
  custom.resolve.dedupe!.push("other");
  custom.resolve.alias[1]!.replacement = "other";
  expect(dedupe).toEqual(["three"]);
  expect(alias).toEqual([{ find: "three/addons", replacement: resolve(root, "local addons") }]);
  expect(threePages(root, { preserveSymlinks: true }).resolve).toEqual({
    preserveSymlinks: true,
    alias: [{ find: /^three$/, replacement: entry }],
  });
  expect(threePages(root, { dedupe: ["three"] }).resolve).toEqual({
    dedupe: ["three"],
    alias: [{ find: /^three$/, replacement: entry }],
  });
});

test("separate builds can modify their config without changing other roots", () => {
  const before = threePages(root);
  const after = threePages(resolve("another"));
  before.resolve.alias[0]!.replacement = "other";
  before.resolve.alias.pop();
  expect(after.root).toBe(resolve("another/source-code/frontend-web-ux"));
  expect(after.resolve.alias).toEqual([
    { find: /^three$/, replacement: resolve("another/node_modules/three/src/Three.js") },
  ]);
  expect(threePages(root).resolve.alias[0]!.replacement).toBe(entry);
});

test("client output options keep the supplied directory and disable asset inlining", () => {
  const outDir = resolve(root, "output");
  const build = clientBuildOptions(outDir);
  expect(build).toEqual({
    outDir,
    emptyOutDir: true,
    target: "es2022",
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 99,
  });
  build.target = "esnext";
  expect(clientBuildOptions(outDir).target).toBe("es2022");
  expect(clientBuildOptions("other").outDir).toBe("other");
});
