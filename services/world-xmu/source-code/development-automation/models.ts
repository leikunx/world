import { openingAreas } from "./opening-areas";
import { landmarkFiles } from "./landmark-files";
import { characters } from "../backend-service/characters";
import { lanyuGameModel } from "../frontend-web-ux/src/pages/home/model-transfer";
import { avatarLod, liteAvatars } from "./avatar-lod";
import { packHero } from "./hero";
import { packChangfeng } from "./changfeng";
import { unpackChangfeng } from "../frontend-web-ux/src/pages/home/changfeng-transfer";
import { unpackHero } from "../frontend-web-ux/src/pages/home/hero-transfer";
import { resolve } from "node:path";
import { decompress } from "fzstd";
import { packPilot, unpackPilot } from "../frontend-web-ux/src/shared/pilot-transfer";
import { packGeometry, unpackGeometry } from "../frontend-web-ux/src/shared/geometry-transfer";
import { partBytes, type ModelParts } from "../frontend-web-ux/src/shared/parts";
import { packSite, unpackSite } from "../frontend-web-ux/src/campus/site-transfer";
import {
  districtTransfer,
  simingTransfer,
} from "../frontend-web-ux/src/pages/home/siming-transfer";
import { splitCampus } from "./split-campus";
import { campusOverview } from "./campus-overview";

// The welcome script chooses just one of these models from the validated save.
// Full-detail Lanyu belongs to the fitting room. The original hero is archival.
export const openingAvatars = [
  "egret",
  ...Object.keys(characters).map((name) => (name === "lanyu" ? lanyuGameModel : name)),
];

function digest(bytes: Uint8Array) {
  return new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
}

// Verify every byte of the geometry transform before shipping it.
function packedModel(
  name: string,
  data: ArrayBuffer,
  encode: (data: ArrayBuffer) => ArrayBuffer,
  decode: (data: ArrayBuffer) => ArrayBuffer,
) {
  const bytes = new Uint8Array(data);
  const before = digest(bytes);
  decode(encode(data));
  if (digest(bytes) !== before) throw Error("Transfer did not restore " + name + " exactly");
  return new Uint8Array(encode(data));
}

export async function prepareModels(web: string) {
  const source = resolve(web, "public/assets");
  const generated = new Map<string, Uint8Array>();
  // Compress the whole layer before cutting it. This preserves long runs
  // across boundaries and avoids hundreds of tiny requests for the terrain.
  function parts(
    name: string,
    data: Uint8Array,
    level = 19,
    suffix: ".bin" | ".part" = ".bin",
  ): ModelParts {
    const frame = Bun.zstdCompressSync(data, { level });
    const restored = decompress(frame);
    if (digest(restored) !== digest(data)) throw Error("Model compression changed " + name);
    const files: string[] = [];
    for (let offset = 0; offset < frame.byteLength; offset += partBytes) {
      const part = frame.subarray(offset, offset + partBytes);
      const path = "assets/" + name + "-" + digest(part).slice(0, 16) + suffix;
      generated.set(path, part);
      files.push("/" + path);
    }
    return { bytes: frame.byteLength, raw: data.byteLength, files };
  }
  const paths: Record<string, ModelParts> = {};
  for (const name of [
    "hero",
    "egret",
    ...Object.keys(characters),
    ...liteAvatars,
    "transit",
    "watersports",
    "kayak",
    "sup",
    "campus-white",
    "campus-overview",
    "luxun",
    "chen-jiageng",
    ...landmarkFiles,
  ]) {
    const lite = liteAvatars.includes(name);
    // The bus kit lives beside the renderer, outside the public asset tree.
    const path =
      name === "transit"
        ? resolve(web, "src/pages/home/transit.glb")
        : resolve(source, (lite ? name.slice(0, -5) : name) + ".glb");
    const data =
      name === "campus-overview"
        ? new Uint8Array(await campusOverview()).buffer
        : await Bun.file(path).arrayBuffer();
    paths["/assets/" + name + ".bin"] = parts(
      name,
      name === "hero" || name === "egret"
        ? packedModel(name, data, packHero, unpackHero)
        : name === "changfeng"
          ? packedModel(name, data, packChangfeng, unpackChangfeng)
          : name === lanyuGameModel
            ? packedModel(name, await avatarLod(data), packPilot, unpackPilot)
            : packedModel(
                name,
                lite ? await avatarLod(data, "preview") : data,
                packGeometry,
                unpackGeometry,
              ),
    );
  }
  const { gate, district } = await splitCampus(resolve(source, "siming.glb"));
  for (const [file, bytes] of [
    [simingTransfer, gate],
    [districtTransfer, district],
  ] as const)
    paths["/assets/" + file] = parts(file.slice(0, -4), new Uint8Array(bytes));
  Bun.gc(true);
  const terrain = await Bun.file(resolve(source, "campus-site.glb")).arrayBuffer();
  const site = parts("campus-site", packedModel("campus-site.glb", terrain, packSite, unpackSite));

  const areas = openingAreas((name, bytes) => {
    const part = parts(name, bytes, 9, ".part");
    return { bytes: part.bytes, files: part.files };
  });
  async function write(client: string) {
    for (const [name, bytes] of generated) await Bun.write(resolve(client, name), bytes);
    generated.clear();
    // Build verification reads the exact manifest compiled into the loader.
    await Bun.write(resolve(client, "../models.json"), JSON.stringify({ paths, site }));
  }
  return { paths, site, areas, write };
}
