import { copyFile, mkdir, stat, readdir, rm } from "node:fs/promises";
import { gzipSync, gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
export async function build() {
  await mkdir("dist/client", { recursive: true });
  async function pack(file: string, prefix: string, input?: Uint8Array) {
    const source = Buffer.from(input ?? (await Bun.file(file).arrayBuffer()));
    const compressed = gzipSync(source);
    const chunks: string[] = [];
    for (let i = 0; i < compressed.length; i += 90000) {
      const bytes = compressed.subarray(i, i + 90000);
      const path =
        "/" + prefix + "-" + createHash("sha256").update(bytes).digest("hex").slice(0, 24) + ".bin";
      await Bun.write("dist/client" + path, bytes);
      chunks.push(path);
    }
    const stored = await Promise.all(
      chunks.map(async (path) => Buffer.from(await Bun.file("dist/client" + path).arrayBuffer())),
    );
    if (stored.some((b) => b.length >= 100000) || !gunzipSync(Buffer.concat(stored)).equals(source))
      throw Error(file + " reconstruction failed");
    return chunks;
  }
  await copyFile("source-code/frontend-web-ux/index.html", "dist/client/index.html");
  const campus = await pack("models/campus.glb", "base");
  await copyFile("models/bench.glb", "dist/client/bench.glb");
  const textures: Record<string, string[]> = {};
  for (const name of await readdir("models/materials"))
    if (name.endsWith(".jpg")) textures[name] = await pack("models/materials/" + name, "texture");
  const result = await Bun.build({
    entrypoints: ["source-code/frontend-web-ux/campus.ts"],

    define: {
      CAMPUS_PARTS: JSON.stringify(campus),
      TEXTURE_PARTS: JSON.stringify(textures),
      KUNLUAN_BASE:JSON.stringify(await pack("models/Kunluan-white.glb","base")),
      DEWANG_V4: JSON.stringify(await pack("models/Dewang-v4-white.glb", "dewang")),
      MUSIC_PETAL: JSON.stringify([
        await pack("models/music-petal.glb", "petal"),
        await pack("models/petal-v2.glb", "petal"),
      ]),
      LANDMARK_PARTS: JSON.stringify(
        Object.fromEntries(
          await Promise.all(
            ["lin", "pool", "aiqiu", "siyuan", "stadium", "observatory", "jingfeng", "Kunluan"].map(async (id) => [
              id,
              [
                await pack("models/" + id + (["lin", "pool", "aiqiu"].includes(id) ? "-facade.glb":"-detail.glb"), id === "Kunluan" ? "base" : id),
                ...(id === "lin" || id === "pool" || id === "aiqiu" || id === "observatory" || id === "jingfeng" || id==="Kunluan" ? [] : [await pack("models/" + id + "-v2.glb", id)]),
              ],
            ]),
          ),
        ),
      ),
    },
    minify: true,
  });
  if (!result.success) throw new AggregateError(result.logs);
  const urls = await pack(
    "campus.js",
    "module",
    new Uint8Array(await result.outputs[0].arrayBuffer()),
  );
  await Bun.write(
    "dist/client/campus.js",
    `
    const urls=${JSON.stringify(urls)};
    const chunks=await Promise.all(urls.map(async url=>{
      const r=await fetch(url);
      if(!r.ok) throw Error(url);
      return r.arrayBuffer();
    }));
    const stream=new Blob(chunks).stream().pipeThrough(new DecompressionStream("gzip"));
    const url=URL.createObjectURL(new Blob([await new Response(stream).arrayBuffer()],{type:"text/javascript"}));
    try { await import(url); } finally { URL.revokeObjectURL(url); }
  `,
  );
  await rm("dist/client/campus.glb", { force: true });
  for (const name of Object.keys(textures))
    await rm("dist/client/materials/" + name, { force: true });
  for (const name of await readdir("dist/client", { recursive: true }))
    if ((await stat("dist/client/" + name)).size >= 100000) throw Error("Oversize " + name);
}
if (import.meta.main) await build();
