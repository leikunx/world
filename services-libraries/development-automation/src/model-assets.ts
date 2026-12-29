// Only the hooks used here are required. Each site checks the result against its Vite plugin type.
type Middleware = (
  request: { url?: string },
  response: { setHeader(name: string, value: string): void; end(data: Buffer): void },
  next: () => void,
) => void;
type Output = { fileName: string } & (
  | { type: "chunk"; code: string }
  | { type: "asset"; source: string | Uint8Array }
);
type Context = {
  addWatchFile(path: string): void;
  emitFile(asset: { type: "asset"; fileName: string; source: Uint8Array }): unknown;
};

export function modelAssets(
  name: string,
  virtualId: string,
  split: (key: string, data: Uint8Array) => readonly { filename: string; chunk: Uint8Array }[],
  prepare: (watch: (path: string) => void) => Promise<ReadonlyMap<string, Uint8Array>>,
) {
  const files = new Map<string, Uint8Array>();
  let dev = false;
  return {
    name,
    configResolved(config: { command: string }) {
      dev = config.command === "serve";
    },
    resolveId(source: string) {
      if (source === virtualId) return "\0" + source;
    },
    async load(this: Context, id: string) {
      if (id !== "\0" + virtualId) return;
      const paths: Record<string, [string, number][]> = {};
      const assets = await prepare((path) => this.addWatchFile(path));
      for (const [key, data] of assets) {
        paths[key] = split(key, data).map(({ filename, chunk }) => {
          if (dev) files.set("/" + filename, chunk);
          else this.emitFile({ type: "asset", fileName: filename, source: chunk });
          return ["/" + filename, chunk.byteLength];
        });
      }
      return "export default " + JSON.stringify(paths);
    },
    configureServer(server: { middlewares: { use(handler: Middleware): unknown } }) {
      server.middlewares.use((req, res, next) => {
        const url = req.url ?? "";
        const bytes = files.get(url);
        if (!bytes) return next();
        res.setHeader(
          "Content-Type",
          url.endsWith(".glb") ? "model/gltf-binary" : "application/octet-stream",
        );
        res.end(Buffer.from(bytes));
      });
    },
    generateBundle(_options: unknown, bundle: Record<string, Output>) {
      for (const file of Object.values(bundle)) {
        const size = Buffer.byteLength(file.type === "chunk" ? file.code : file.source);
        if (size >= 100_000) throw Error(file.fileName + " exceeds 100 KB (" + size + ")");
      }
    },
  };
}
