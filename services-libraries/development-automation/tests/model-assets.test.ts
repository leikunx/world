import { expect, test } from "bun:test";
import { modelParts } from "../src/asset-parts";
import { modelAssets } from "../src/model-assets";

const id = "virtual:pieces";
const data = new Uint8Array(96_006).fill(41);
const samples = new Map([
  ["large", data.subarray(4, 96_005)],
  ["small", data.subarray(2, 4)],
]);
function plugin(command: "serve" | "build") {
  const result = modelAssets("models", id, modelParts, async (watch) => {
    watch("model");
    return samples;
  });
  result.configResolved({ command });
  return result;
}

test("build resolves one virtual entry and emits the same ordered pieces it advertises", async () => {
  const p = plugin("build");
  const steps: string[] = [];
  const ctx = {
    addWatchFile(path: string) {
      steps.push(path);
    },
    emitFile(file: { type: "asset"; fileName: string; source: Uint8Array }) {
      expect(file.type).toBe("asset");
      expect(file.source.buffer).toBe(data.buffer);
      steps.push(file.fileName);
    },
  };
  expect(p.resolveId(id + "?view")).toBeUndefined();
  expect(p.resolveId(id)).toBe("\0" + id);
  expect(await p.load.call(ctx, id)).toBeUndefined();
  expect(steps).toEqual([]);
  const value = await p.load.call(ctx, "\0" + id);
  const parts = Array.from(samples).flatMap(([key, bytes]) => modelParts(key, bytes));
  expect(steps).toEqual(["model", ...parts.map((part) => part.filename)]);
  const urls = parts.map(({ filename, chunk }) => ["/" + filename, chunk.byteLength]);
  expect(value).toBe(
    "export default " + JSON.stringify({ large: urls.slice(0, 2), small: urls.slice(2) }),
  );
});

test("dev serves exact paths and returns a fresh buffer from its own plugin instance", async () => {
  const p = plugin("serve");
  function connect(server: typeof p) {
    type Reply = { headers: Record<string, string>; body: Buffer | undefined; passed: number };
    let get!: (url: string) => Reply;
    server.configureServer({
      middlewares: {
        use(request) {
          get = (url) => {
            const headers: Record<string, string> = {};
            let body: Buffer | undefined,
              passed = 0;
            request(
              { url },
              {
                setHeader(name, value) {
                  headers[name] = value;
                },
                end(bytes) {
                  body = bytes;
                },
              },
              () => {
                passed++;
              },
            );
            return { headers, body, passed };
          };
        },
      },
    });
    return get;
  }
  const get = connect(p);
  const other = connect(plugin("serve"));
  const paths = Array.from(samples).flatMap(([key, bytes]) =>
    modelParts(key, bytes).map((part) => "/" + part.filename),
  );
  const binary = paths[1]!,
    model = paths[2]!;
  expect(get(model).passed).toBe(1);
  await p.load.call(
    {
      addWatchFile() {},
      emitFile() {
        throw Error("Unexpected emission");
      },
    },
    "\0" + id,
  );
  expect(other(model).passed).toBe(1);
  expect(get(model + "?v=1").passed).toBe(1);
  const first = get(model);
  expect(first.headers["Content-Type"]).toBe("model/gltf-binary");
  expect(first.passed).toBe(0);
  first.body!.fill(0);
  expect(get(model).body).toEqual(Buffer.from([41, 41]));
  expect(get(binary).headers["Content-Type"]).toBe("application/octet-stream");
  expect(get(binary).body).toEqual(Buffer.from([41]));
});

test("the final budget check counts UTF-8 bytes and rejects exactly 100 KB", () => {
  const p = plugin("build");
  const code = "界".repeat(33_333);
  const js = { type: "chunk", fileName: "scene.js", code } as const;
  p.generateBundle({}, { js });
  expect(() => p.generateBundle({}, { js: { ...js, code: code + "!" } })).toThrow(
    "scene.js exceeds 100 KB (100000)",
  );
  const a = { type: "asset", fileName: "object.bin", source: new Uint8Array(100_000) } as const;
  expect(() => p.generateBundle({}, { js, a })).toThrow("object.bin exceeds 100 KB (100000)");
});

test("watch, prepare and emit failures stop the load at the original error", async () => {
  const sequence = ["watch", "prepare", "emit", "emit"];
  for (const failAt of [0, 1, 3]) {
    const reason = Error(sequence[failAt]);
    const calls: string[] = [];
    function record(event: string) {
      if (calls.push(event) === failAt + 1) throw reason;
    }
    const p = modelAssets("models", id, modelParts, async (watch) => {
      watch("model");
      record("prepare");
      return samples;
    });
    const context = {
      addWatchFile() {
        record("watch");
      },
      emitFile() {
        record("emit");
      },
    };
    await expect(p.load.call(context, "\0" + id)).rejects.toBe(reason);
    expect(calls).toEqual(sequence.slice(0, failAt + 1));
  }
});

test("the service's splitter owns names, views and errors", async () => {
  const calls: string[] = [];
  const reason = Error("invalid service key");
  const p = modelAssets(
    "models",
    id,
    (name, bytes) => {
      calls.push(name);
      expect(bytes).toBe(samples.get(name)!);
      if (name === "small") throw reason;
      return [{ filename: "assets/local.bin", chunk: bytes.subarray(0, 2) }];
    },
    async () => samples,
  );
  const ctx = {
    addWatchFile() {},
    emitFile(asset: { fileName: string; source: Uint8Array }) {
      calls.push(asset.fileName);
      expect(asset.source.buffer).toBe(data.buffer);
      expect(asset.source.byteOffset).toBe(4);
      expect(asset.source.byteLength).toBe(2);
    },
  };
  await expect(p.load.call(ctx, "\0" + id)).rejects.toBe(reason);
  expect(calls).toEqual(["large", "assets/local.bin", "small"]);
});
