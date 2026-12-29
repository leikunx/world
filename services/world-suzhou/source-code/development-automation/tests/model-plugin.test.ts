import { expect, test } from "bun:test";
import { resolve } from "node:path";
import { ceramics, kit } from "../../sculta/compile";
import { cityAssets } from "../assets";

test("the model plugin watches both kits and leaves survey modules alone", async () => {
  const { name, resolveId, load } = cityAssets(resolve(import.meta.dir, "../../.."));
  expect(name).toBe("suzhou-architecture");
  if (typeof resolveId !== "function" || typeof load !== "function")
    throw Error("Missing model hooks");
  const id = "virtual:suzhou-models";
  expect(Reflect.apply(resolveId, {}, [id])).toBe("\0" + id);
  const survey = "virtual:suzhou-survey-blocks";
  expect(Reflect.apply(resolveId, {}, [survey])).toBeUndefined();
  const watched: string[] = [];
  const stop = Error("stop before model compilation");
  const hooks = {
    addWatchFile(path: string) {
      watched.push(path);
      if (path === ceramics) throw stop;
    },
  };
  expect(await Reflect.apply(load, hooks, ["\0" + survey])).toBeUndefined();
  expect(watched).toEqual([]);
  await expect(Reflect.apply(load, hooks, ["\0" + id])).rejects.toBe(stop);
  expect(watched).toEqual([kit, ceramics]);
});
