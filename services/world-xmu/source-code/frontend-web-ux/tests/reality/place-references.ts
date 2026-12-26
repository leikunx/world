import { readdir } from "node:fs/promises";
import { basename, join } from "node:path";

const dataset = join(import.meta.dir, "../../../../test/dataset");
const model = join(import.meta.dir, "../../public/assets/siming.glb");
const cameraRoute = /^\/camera\/(35[0-4]|37[0-9]|38[0-6])\/([1-5])$/;

// Bun keeps build artifacts in memory when no output directory is specified.
const buildOptions = {
  entrypoints: [join(import.meta.dir, "place-viewer.ts")],
  target: "browser" as const,
  minify: true,
  write: false,
};
const { outputs } = await Bun.build(buildOptions);
const [viewer] = outputs;
if (!viewer) throw new Error("浏览器渲染脚本编译失败");

const page = `<!doctype html>
<html lang="zh-Hans">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>厦大思明模型机位</title>
<style>
  body { margin: 1rem; background: #212629; color: #e9eae6; font: 1rem system-ui, sans-serif; }
  canvas { display: block; max-width: 100%; height: auto; }
</style>
<p id="status" aria-live="polite">等待选择地点与机位。</p>
<canvas id="view" aria-label="游戏模型静态渲染"></canvas>
<script type="module" src="/place-viewer.js"></script>
</html>`;

async function cameraResponse(place: string, view: string) {
  try {
    const index: { 地点: { 编号: string; 目录: string }[] } = await Bun.file(
      join(dataset, "增补索引.json"),
    ).json();
    const directory = index.地点.find(({ 编号 }) => 编号 === place)?.目录;
    if (!directory?.startsWith(`${place}-`) || basename(directory) !== directory)
      return new Response(`未登记地点 ${place}`, { status: 404 });

    const root = join(dataset, directory, "02-标准视图");
    const prefix = `${view.padStart(2, "0")}-`;
    const names = (await readdir(root, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory() && entry.name.startsWith(prefix))
      .map((entry) => entry.name);
    const [name] = names;
    if (!name || names.length !== 1)
      return new Response(`地点 ${place} 找不到唯一机位 ${view}`, { status: 404 });

    const camera = await Bun.file(join(root, name, "相机参数.json")).json();
    return Response.json({ camera, label: `${directory} · ${name}` });
  } catch (error) {
    return new Response(`${place}/${view} 机位读取失败\n${String(error)}`, { status: 500 });
  }
}

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: Number(Bun.argv[2] ?? 8773),
  fetch(request) {
    if (request.method !== "GET") return new Response(null, { status: 405 });
    const { pathname } = new URL(request.url);
    switch (pathname) {
      case "/":
        return new Response(page, { headers: { "Content-Type": "text/html; charset=utf-8" } });
      case "/place-viewer.js":
        return new Response(viewer, { headers: { "Content-Type": "text/javascript" } });
      case "/assets/siming.glb":
        return new Response(Bun.file(model), { headers: { "Content-Type": "model/gltf-binary" } });
    }
    const match = cameraRoute.exec(pathname);
    if (match) return cameraResponse(match[1]!, match[2]!);
    return new Response(null, { status: 404 });
  },
});

console.log(`${server.url}?place=350&view=1`);
