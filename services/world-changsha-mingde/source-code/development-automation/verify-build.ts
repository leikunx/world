import { decodeChangfeng } from "../frontend-web-ux/src/changfeng-transfer";
import { mapData, notices } from "./notices";
import { deepStrictEqual, strictEqual, ok } from "node:assert";
import { readdir, readFile } from "node:fs/promises";
import { resolve, relative } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { client, site, web } from "./config";
import { digest, limit, split, type Asset } from "./parts";

function verifyWalkPreloads(html: string, files: Set<string>, assets: Asset[]) {
  const json = html.match(/<script id="sky-preload">[^<]*?const walk = (\{[^<]+?\});/)?.[1];
  ok(json, "Missing walk preloads");
  const layers: Record<string, string[]> = JSON.parse(json);
  for (const name of Object.values(layers).flat()) {
    ok(files.has(name), "Missing walk dependency " + name);
    ok(
      !/^assets\/(sports|lakeside|lake|panels|album|guided|aerial|mingde|streets|white|sandbox-layer|massing-layer|walkers|postcards|bicycle|cart)-/.test(
        name,
      ),
      name,
    );
  }
  const { game, scene, person, egret, lanyu, changfeng } = layers;
  ok(game && scene && person && egret && lanyu && changfeng);
  for (const name of game)
    ok(
      !/^assets\/(three|geometry-reader|load-actor|load-changfeng|scene|architecture)-/.test(name),
      name,
    );
  ok(scene.some((n) => n.startsWith("assets/scene-")));
  ok(person.some((n) => n.startsWith("assets/load-actor-")));
  ok(scene.some((n) => n.startsWith("assets/sculta-solids-")));
  ok(
    !scene.some((n) => /^assets\/(load-actor|load-changfeng|geometry-reader|cycle-pose)-/.test(n)),
  );
  const parts = (id: string) => assets.find((row) => row.source === id + ".glb")!.files;
  ok(changfeng.some((n) => n.startsWith("assets/load-changfeng-")));
  ok(!changfeng.some((n) => n.startsWith("assets/load-actor-")));
  ok(!person.some((n) => n.startsWith("assets/load-changfeng-")));
  deepStrictEqual(
    changfeng.filter((n) => n.endsWith(".bin")),
    parts("changfeng"),
  );
  strictEqual(parts("changfeng").length, 2);
  deepStrictEqual(egret, parts("egret-lite"));
  deepStrictEqual(lanyu, parts("lanyu-lite"));
  deepStrictEqual(
    Object.values(layers)
      .flat()
      .filter((n) => !/\.(js|css)$/.test(n))
      .sort(),
    [...parts("architecture"), ...egret, ...lanyu, ...parts("changfeng")].sort(),
  );
  for (const actor of [[...person, ...egret], [...person, ...lanyu], changfeng]) {
    const path: string[] = [...game, ...scene, ...actor];
    strictEqual(path.length, new Set(path).size, "Duplicate walk preload");
  }
}

function verifyStudyPreloads(html: string, files: Set<string>, assets: Asset[]) {
  const json = html.match(/<script id="sky-preload">[^<]*?const photos = (\{[^<]+?\});/)?.[1];
  ok(json, "Missing study preloads");
  const { base, field, lake, foyer, cast } = JSON.parse(json) as Record<string, string[]>;
  ok(base && field && lake && foyer && cast);
  const expectLayers = (layers: string[][], models: string[]) => {
    const route = [...base, ...layers.flat()];
    strictEqual(route.length, new Set(route).size, "Duplicate study dependency");
    for (const file of route) {
      ok(files.has(file), "Missing study dependency " + file);
      ok(
        !/^assets\/(game|scene|hud|walkers|load-actor|load-changfeng|player|atlas|massing-layer|sandbox-layer)-/.test(
          file,
        ),
        "Unrelated study dependency " + file,
      );
    }
    const required = ["architecture", ...models].flatMap(
      (model) => assets.find((item) => item.source === model + ".glb")!.files,
    );
    deepStrictEqual(route.filter((file) => /\.(bin|glb)$/.test(file)).sort(), required.sort());
  };
  expectLayers([field], ["sports"]);
  expectLayers([lake], ["lakeside"]);
  expectLayers([foyer], []);
  expectLayers([foyer, cast], ["gallery-cast"]);
}

function verifySkyPreloads(html: string, files: Set<string>, assets: Asset[]) {
  const json = html.match(/<script id="sky-preload">[^<]*?const plan = (\{[^<]+?\});/)?.[1];
  ok(json, "Missing conditional sky preloads");
  const plan: Record<"shared" | "white" | "sandbox" | "streets" | "entry", string[]> =
    JSON.parse(json);
  for (const prefix of ["streets", "urban-height", "plan"]) {
    strictEqual(
      plan.streets.filter((file) => file.startsWith("assets/" + prefix + "-")).length,
      1,
      prefix,
    );
  }
  ok(
    plan.entry.some((file) => file.startsWith("assets/entry-")),
    "Missing entry figures",
  );
  for (const file of [...plan.streets, ...plan.entry]) {
    ok(files.has(file) && file.endsWith(".js"), "Unexpected street preload " + file);
    ok(!/^assets\/(game|lake|album|walk|panels|aerial|guided|relief)-/.test(file), file);
  }
  for (const mode of ["white", "sandbox"] as const) {
    const names = [...plan.shared, ...plan[mode]];
    strictEqual(names.length, new Set(names).size, "Duplicate preload in " + mode);
    const models = mode === "white" ? ["mingde.glb"] : ["architecture.glb", "sports.glb"];
    const parts = assets.filter((a) => models.includes(a.source)).flatMap((a) => a.files);
    deepStrictEqual(names.filter((n) => !/\.(js|css)$/.test(n)).sort(), parts.sort());
    for (const name of names) {
      ok(files.has(name), "Unknown preload " + name);
      ok(
        !/^assets\/(game|lake|album|walk|panels|aerial|guided|streets|relief|geometry-reader|load-actor|load-changfeng)-/.test(
          name,
        ),
        name,
      );
      const other =
        mode === "white" ? /\/(sandbox-layer|campus|sports)-/ : /\/(massing-layer|white)-/;
      ok(!other.test(name), "Unrelated layer " + name);
    }
  }
}

export async function verifyBuild(directory = client, assets = resolve(web, "src/assets")) {
  const resources = new Set<string>(),
    files = new Set<string>();
  const read = (path: string) => readFile(resolve(directory, path));
  let largest = 0,
    compressed = 0;
  for (const item of await readdir(directory, { recursive: true, withFileTypes: true })) {
    if (!item.isFile()) continue;
    const path = relative(directory, resolve(item.parentPath, item.name)).replaceAll("\\", "/");
    const bytes = await read(path);
    ok(
      bytes.length > 0 && bytes.length < limit,
      "Size violation " + path + " (" + bytes.length + ")",
    );
    largest = Math.max(largest, bytes.length);
    const plain = path.replace(/\.(br|gz)$/, "");
    if (plain !== path) {
      ok(/\.(js|css|glb|bin)$/.test(plain), path);
      const result = path.endsWith(".gz") ? gunzipSync(bytes) : brotliDecompressSync(bytes);
      ok(result.equals(await read(plain)), path + " does not reconstruct");
      compressed++;
    } else if (path.startsWith("assets/")) {
      ok(/^assets\/[\w-]+-[\w-]{8}\.(js|css|glb|bin|webp)$/.test(path), "No content hash " + path);
      if (!/\.(js|css)$/.test(path)) resources.add(path);
    } else
      ok(
        [
          "index.html",
          "white.html",
          "robots.txt",
          "sitemap.xml",
          "favicon.svg",
          "map-data.json",
        ].includes(path),
        "Unrecognized file " + path,
      );
    files.add(path);
  }
  for (const path of files) {
    if (/\.(js|css|glb|bin)$/.test(path)) {
      for (const ext of [".br", ".gz"]) ok(files.has(path + ext), "Missing " + path + ext);
    }
  }
  const scripts = (
    await Promise.all(
      [...files].filter((x) => x.endsWith(".js")).map(async (x) => (await read(x)).toString()),
    )
  ).join("\n");
  const expected = new Set((await readdir(assets)).filter((f) => !f.startsWith(".")));
  const list: Asset[] = JSON.parse((await read("../parts.json")).toString());
  for (const row of list) {
    ok(expected.delete(row.source), "Unknown or duplicate source " + row.source);
    const original = await readFile(resolve(assets, row.source));
    strictEqual(row.sha256, digest(original));
    strictEqual(row.length, original.length);
    deepStrictEqual(
      row.files,
      split(original, row.source).map((part) => part.file),
    );
    for (const name of row.files) {
      ok(resources.delete(name), "Missing or reused " + name);
      ok(scripts.includes("/" + name), "Unused asset " + name);
    }
    const reconstructed = Buffer.concat(await Promise.all(row.files.map(read)));
    const bytes =
      row.source === "changfeng.glb" ? Buffer.from(decodeChangfeng(reconstructed)) : reconstructed;
    ok(original.equals(bytes), "Different contents " + row.source);
  }
  deepStrictEqual([...resources], []);
  deepStrictEqual([...expected], []);
  for (const page of ["index.html", "white.html"]) {
    const html = (await read(page)).toString();
    // Production serves plain text/html. The complete declaration must fit
    // inside the first 1024 bytes, before any script can start loading models.
    const prefix = Buffer.from(html)
      .subarray(0, 1024)
      .toString()
      .split(/<script\b/i)[0]!;
    ok(/<meta\s+charset=["']utf-8["']\s*\/?>/i.test(prefix), "Late or missing charset in " + page);
    ok(html.includes(notices), "Missing runtime notices in " + page);
    ok(html.includes("长沙市明德中学") && !html.includes("%ORIGIN%") && !html.includes("/src/"));
    for (const [, url] of html.matchAll(/(?:src|href)="\/(assets\/[^"]+|favicon.svg)"/g))
      ok(files.has(url!), url);
    if (page === "index.html") {
      ok(html.includes('href="' + site + '/"'));
      ok(!html.includes("/assets/white-"));
      verifyWalkPreloads(html, files, list);
      verifyStudyPreloads(html, files, list);
      verifySkyPreloads(html, files, list);
    } else ok(!html.includes("/assets/walk-") && !html.includes("sky-preload"));
    ok(
      !/\/assets\/(?:sports|lake|album|guided|panels|aerial)-/.test(html),
      "Preloaded an optional route",
    );
  }
  strictEqual((await read("map-data.json")).toString(), mapData());
  ok((await read("sitemap.xml")).includes(site + "/sky-view</loc>"));
  ok((await read("robots.txt")).includes(site + "/sitemap.xml"));
  return { files: files.size, verifiedSources: list.length, compressed, largest };
}
if (import.meta.main) console.log("Mingde build", await verifyBuild());
