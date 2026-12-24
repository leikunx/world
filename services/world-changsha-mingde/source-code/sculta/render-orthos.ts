// Generate review plates on a temporary loopback-only Vite server. The web
// service serves the results on demand without a second WebGL context on phones.
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import { join, resolve } from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import sharp from "sharp";
import type { overview } from "./overview";
import type { detailedCampus, hallFittings } from "./detailed";
import type { plate } from "./orthographic";
import { assembly } from "./assemblies";
import { ids } from "./package";
import { auditClearance } from "./clearance";
import { whiteAssembly } from "./white-assembly";

const root = resolve(import.meta.dir, "../..");
const cache = await mkdtemp(join(tmpdir(), "mingde-plates-"));
const server = await createServer({
  root,
  cacheDir: cache,
  appType: "custom",
  optimizeDeps: {
    include: ["three", "three/addons/loaders/GLTFLoader.js", "three/addons/objects/Reflector.js"],
  },
  configFile: false,
  envFile: false,
  server: { host: "127.0.0.1", port: 0, hmr: false, fs: { allow: [root, cache] } },
});
async function render(checkOnly: boolean) {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.route("**/review.html", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">',
      }),
    );
    await page.goto(new URL("review.html", server.resolvedUrls!.local[0]!).href);
    const files = new Map<string, Buffer | string>();
    const fronts: Record<string, { x: number; y: number }> = {};
    for (const id of ids) {
      const result = await page.evaluate(async (id) => {
        const entry = "/source-code/sculta/orthographic.ts";
        const mod: { plate: typeof plate } = await import(entry);
        return mod.plate(id);
      }, id);
      if (errors.length) throw Error(errors.join("\n"));
      const { png, metres, parts, scale } = result;
      fronts[id] = result.front;
      const buffer = Buffer.from(png.split(",")[1]!, "base64");
      const image = sharp(buffer);
      const info = await image.metadata();
      if (info.width !== 2400 || info.height !== 1440 || !metres.every((n) => n > 5) || !parts)
        throw Error("Empty plate " + id);
      const webp = await image.webp({ quality: 94, effort: 5 }).toBuffer();
      files.set("source-code/frontend-web-ux/src/assets/ortho-" + id + ".webp", webp);
      if (checkOnly) continue;
      const { code, glb, maxError } = await assembly(id, result.components);
      if (result.components.length !== parts) throw Error("Assembly count mismatch: " + id);
      console.log(
        "Sculta assembly",
        id,
        code.length,
        "characters",
        glb.length,
        "GLB bytes; max transform error",
        maxError.toExponential(3),
      );
      files.set("dist/sculta/" + id + ".sculta", code);
      files.set("dist/sculta/" + id + ".glb", Buffer.from(glb));
      console.log(
        id,
        parts,
        "parts",
        metres.map((n) => n.toFixed(2)),
        "m ·",
        scale.toFixed(2),
        "px/m ·",
        webp.byteLength,
        "bytes",
      );
    }
    files.set(
      "source-code/frontend-web-ux/src/plate-centers.json",
      JSON.stringify(fronts, null, 2) + "\n",
    );
    if (checkOnly) {
      // Compare only the viewer inputs. A clean checkout has no dist/sculta.
      const changed: string[] = [];
      for (const [path, bytes] of files) {
        const target = Bun.file(resolve(root, path));
        if (!(await target.exists()) || !Buffer.from(bytes).equals(await target.bytes()))
          changed.push(path);
      }
      if (changed.length)
        throw Error(
          "Stale Sculta drawings or zoom centres. Run bun run projections and review:\n" +
            changed.join("\n"),
        );
      console.log("Verified all four Sculta projections and zoom centres.");
      return;
    }
    const campus = await whiteAssembly();
    console.log(
      "Sculta white campus",
      campus.count,
      "instances",
      campus.glb.length,
      "GLB bytes; max transform error",
      campus.maxError.toExponential(3),
    );
    files.set("dist/sculta/campus.sculta", campus.code);
    files.set("dist/sculta/campus.glb", Buffer.from(campus.glb));
    const components = await page.evaluate(async () => {
      const path = "/source-code/sculta/detailed.ts";
      const mod: { detailedCampus: typeof detailedCampus } = await import(path);
      return mod.detailedCampus();
    });
    if (errors.length) throw Error(errors.join("\n"));
    console.log("Assembling", components.length, "coloured campus instances");
    const samples = auditClearance(components);
    if (!samples) throw Error("Missing upright solids");
    console.log("Checked walking, landing and flight at", samples, "sampled positions");
    const detailed = await assembly("detailed", components);
    console.log(
      "Sculta detailed campus",
      detailed.code.length,
      "characters",
      detailed.glb.length,
      "GLB bytes; max transform error",
      detailed.maxError.toExponential(3),
    );
    files.set("dist/sculta/detailed.sculta", detailed.code);
    files.set("dist/sculta/detailed.glb", Buffer.from(detailed.glb));
    const fittings = await page.evaluate(async () => {
      const path = "/source-code/sculta/detailed.ts";
      const mod: { hallFittings: typeof hallFittings } = await import(path);
      return mod.hallFittings();
    });
    if (errors.length) throw Error(errors.join("\n"));
    const interiors = await assembly("interiors", fittings);
    const layers: Record<string, number> = {};
    for (const { zone } of fittings) {
      if (!zone) throw Error("Interior missing a room group");
      layers[zone] = (layers[zone] ?? 0) + 1;
    }
    const manifest = {
      scale: "m",
      axes: "Sculta East North Up",
      source: "world-changsha-mingde",
      maxTransformError: interiors.maxError,
      instances: fittings.length,
      layers,
    };
    files.set("dist/sculta/interiors/interiors.sculta", interiors.code);
    files.set("dist/sculta/interiors/interiors.glb", Buffer.from(interiors.glb));
    files.set("dist/sculta/interiors/layers.json", JSON.stringify(manifest, null, 2) + "\n");
    console.log("Sculta interior overlay", manifest);
    for (const name of ["campus", "detailed"] as const) {
      const data = name === "campus" ? campus.glb : detailed.glb;
      await page.route("**/inspection/" + name + ".glb", (route) =>
        route.fulfill({ contentType: "model/gltf-binary", body: Buffer.from(data) }),
      );
      const result = await page.evaluate(async (name) => {
        const path = "/source-code/sculta/overview.ts";
        const mod: { overview: typeof overview } = await import(path);
        return mod.overview(name);
      }, name);
      if (errors.length) throw Error(errors.join("\n"));
      const [width, height, depth] = result.dimensions;
      if (
        result.count !== (name === "campus" ? campus.count : components.length) ||
        !(width > 300 && width < 400 && height > 20 && height < 50 && depth > 300 && depth < 400)
      )
        throw Error("Unexpected campus bounds: " + JSON.stringify(result.dimensions));
      console.log(
        name,
        "opened",
        result.count,
        "instances",
        result.dimensions.map((x) => x.toFixed(2)),
        "m",
      );
      files.set("dist/sculta/" + name + ".png", Buffer.from(result.png.split(",")[1]!, "base64"));
    }
    for (const [path, bytes] of files) {
      const target = Bun.file(resolve(root, path));
      if (!(await target.exists()) || !Buffer.from(bytes).equals(await target.bytes()))
        await Bun.write(target, bytes);
    }
  } finally {
    await browser.close();
  }
}
try {
  await server.listen();
  await render(process.argv.includes("--check"));
} finally {
  await server.close();
  await rm(cache, { recursive: true, force: true });
}
