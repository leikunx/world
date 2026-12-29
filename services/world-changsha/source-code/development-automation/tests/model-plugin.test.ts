import { expect, test } from "bun:test";
import { resolve } from "node:path";
import { kit } from "../../sculta/compile";
import { cityAssets } from "../assets";

test("the city manifest watches its kit, survey and embedded textures before preparing models", async () => {
  const root = resolve(import.meta.dir, "../../..");
  const { name, resolveId, load } = cityAssets(root);
  expect(name).toBe("changsha-city-assets");
  if (typeof resolveId !== "function" || typeof load !== "function")
    throw Error("Missing model hooks");
  const id = "virtual:changsha-models";
  expect(Reflect.apply(resolveId, {}, [id])).toBe("\0" + id);
  expect(Reflect.apply(resolveId, {}, [id + "?raw"])).toBeUndefined();

  const watched: string[] = [];
  const stop = Error("stop before model compilation");
  const hooks = {
    addWatchFile(path: string) {
      watched.push(path);
      if (path === resolve(root, "data/survey/buildings.ndjson")) throw stop;
    },
  };
  await expect(Reflect.apply(load, hooks, ["\0" + id])).rejects.toBe(stop);
  expect(watched).toEqual([
    kit,
    resolve(root, "data/survey/west.json"),
    resolve(root, "models/kenney/Textures/colormap.png"),
    ...["building-d", "building-k", "building-skyscraper-a", "building-skyscraper-c"].map((name) =>
      resolve(root, "models/kenney", name + ".glb"),
    ),
    resolve(root, "data/survey/streets.ndjson"),
    resolve(root, "data/survey/buildings.ndjson"),
  ]);
});
