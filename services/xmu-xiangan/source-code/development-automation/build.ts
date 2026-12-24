import sharp from "sharp";
import { mkdir, stat, readdir, rm } from "node:fs/promises";
import { brotliCompressSync, gzipSync, gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
export async function build() {
  const origin = "https://xmu-xiangan.leikunx.com/";
  const client = "dist/client/";
  await rm(client, { recursive: true, force: true });
  await mkdir(client + "assets", { recursive: true });
  const manifest: { name: string; hash: string; urls: string[]; preview: boolean }[] = [];
  const hash = (data: Uint8Array) => createHash("sha256").update(data).digest("base64url");
  const write = async (prefix: string, data: Buffer, ext: string) => {
    const digest = hash(data);
    const path = "assets/" + prefix + "-" + digest.slice(8, 20) + "-" + digest.slice(0, 8) + ext;
    await Bun.write(client + path, data);
    return "/" + path;
  };
  async function pack(file: string, prefix: string, input?: Uint8Array) {
    const source = Buffer.from(input ?? (await Bun.file(file).arrayBuffer()));
    const compressed = gzipSync(source);
    compressed[9] = 3;
    const chunks: string[] = [];
    for (let i = 0; i < compressed.length; i += 90000)
      chunks.push(await write(prefix, compressed.subarray(i, i + 90000), ".bin"));
    const stored = await Promise.all(
      chunks.map(async (path) => Buffer.from(await Bun.file("dist/client" + path).arrayBuffer())),
    );
    if (!chunks.length || !gunzipSync(Buffer.concat(stored)).equals(source))
      throw Error(file + " reconstruction failed");
    manifest.push({
      name: file.split("/").pop()!,
      hash: hash(compressed),
      urls: chunks.map((x) => x.slice(1)),
      preview: false,
    });
    return chunks;
  }
  const bench = await pack("models/bench.glb", "bench");
  const campus = await pack("models/campus.glb", "base");
  const textures: Record<string, string[]> = {};
  const ranges: Record<string, [number, number]> = {};
  const previews: Buffer[] = [];
  let offset = 0;
  for (const name of (await readdir("models/materials")).sort()) {
    if (!name.endsWith(".jpg")) continue;
    const path = "models/materials/" + name;
    textures[name] = await pack(path, "texture");
    // The forest and lake already request their textures only at close range.
    if (name.startsWith("wood_table_") || name.startsWith("forest_leaves_")) continue;
    const preview = await sharp(path).resize(128, 128).jpeg({ quality: 80 }).toBuffer();
    ranges[name] = [offset, offset + preview.length];
    offset += preview.length;
    previews.push(preview);
  }
  const texturePreview = await pack("overview.jpgs", "preview", Buffer.concat(previews));
  const result = await Bun.build({
    entrypoints: ["source-code/frontend-web-ux/campus.ts"],
    splitting: true,
    naming: { entry: "[name].js", chunk: "[name]-[hash].js" },

    define: {
      TEXTURE_PREVIEW: JSON.stringify({ parts: texturePreview, ranges }),
      BENCH_PARTS: JSON.stringify(bench),
      CAMPUS_PARTS: JSON.stringify(campus),
      TEXTURE_PARTS: JSON.stringify(textures),
      KUNLUAN_BASE: JSON.stringify(await pack("models/Kunluan-white.glb", "base")),
      DEWANG_V4: JSON.stringify(await pack("models/Dewang-v4-white.glb", "dewang")),
      MUSIC_PETAL: JSON.stringify([
        await pack("models/music-petal.glb", "petal"),
        await pack("models/petal-v2.glb", "petal"),
      ]),
      LANDMARK_PARTS: JSON.stringify(
        Object.fromEntries(
          await Promise.all(
            ["lin", "pool", "aiqiu", "siyuan", "stadium", "observatory", "jingfeng", "Kunluan"].map(
              async (id) => [
                id,
                [
                  await pack(
                    "models/" +
                      id +
                      (["lin", "pool", "aiqiu"].includes(id) ? "-facade.glb" : "-detail.glb"),
                    id === "Kunluan" ? "base" : id,
                  ),
                  ...(id === "lin" ||
                  id === "pool" ||
                  id === "aiqiu" ||
                  id === "observatory" ||
                  id === "jingfeng" ||
                  id === "Kunluan"
                    ? []
                    : [await pack("models/" + id + "-v2.glb", id)]),
                ],
              ],
            ),
          ),
        ),
      ),
    },
    minify: true,
  });
  if (!result.success) throw new AggregateError(result.logs);
  // Bun shares Three.js through the entry module. Keep optional code out of that
  // module's initial download, including the local-only survey camera.
  const entry = result.outputs.find((output) => output.path === "./campus.js");
  if (!entry) throw Error("Missing campus entry");
  let source = await entry.text();
  const scanner = new Bun.Transpiler({ loader: "js" });
  for (const output of result.outputs) {
    if (output === entry) continue;
    const imports = scanner.scanImports(await output.text());
    const specifier = "import(" + JSON.stringify(output.path) + ")";
    if (!source.includes(specifier) || imports.some((dep) => dep.path !== entry.path))
      throw Error("Unexpected module graph: " + output.path);
    const urls = await pack(
      output.path,
      output.path.split("/").pop()!.split("-")[0]!,
      new Uint8Array(await output.arrayBuffer()),
    );
    source = source.replaceAll(specifier, "loadCampusFeature(" + JSON.stringify(urls) + ")");
  }
  if (scanner.scanImports(source).length) throw Error("Unresolved campus import");
  const loader = await Bun.file("source-code/frontend-web-ux/feature-loader.js").text();
  const modules = await pack("campus.js", "module", Buffer.from(loader + "\n" + source));
  const resultBoot = await Bun.build({
    entrypoints: ["source-code/frontend-web-ux/boot.ts"],
    define: { MODULE_PARTS: JSON.stringify(modules) },
    minify: true,
  });
  if (!resultBoot.success) throw new AggregateError(resultBoot.logs);
  const bytes = Buffer.from(await resultBoot.outputs[0]!.arrayBuffer());
  const script = await write("campus", bytes, ".js");
  const gz = gzipSync(bytes);
  gz[9] = 3;
  await Bun.write("dist/client" + script + ".gz", gz);
  await Bun.write("dist/client" + script + ".br", brotliCompressSync(bytes));
  const page = await Bun.file("source-code/frontend-web-ux/index.html").text();
  await Bun.write(
    client + "index.html",
    page.replace("/campus.js", script).replace("%ORIGIN%", origin),
  );
  await Bun.write(
    client + "robots.txt",
    "User-agent: *\nAllow: /\nSitemap: " + origin + "sitemap.xml\n",
  );
  await Bun.write(
    client + "favicon.svg",
    await Bun.file("source-code/frontend-web-ux/favicon.svg").text(),
  );
  const pages = ["", "campus", "campus?mode=sandbox", "sky-view", "sky-view?mode=sandbox"];
  await Bun.write(
    client + "sitemap.xml",
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      pages.map((path) => "<url><loc>" + origin + path + "</loc></url>").join("") +
      "</urlset>\n",
  );
  await Bun.write(
    "dist/resources.json",
    JSON.stringify(manifest.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))),
  );
  for (const name of await readdir(client, { recursive: true })) {
    const info = await stat(client + name);
    if (info.isFile() && (!info.size || info.size >= 100000)) throw Error("Invalid size " + name);
  }
}
if (import.meta.main) await build();
