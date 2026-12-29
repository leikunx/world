import { resolve } from "node:path";

type Resolution = {
  preserveSymlinks?: boolean;
  dedupe?: string[];
  alias?: { find: string | RegExp; replacement: string }[];
};

// Vite mutates the config during resolution. Give each call its own options.
export function threePages(root: string, { alias = [], ...options }: Resolution = {}) {
  if (options.dedupe) options.dedupe = [...options.dedupe];
  return {
    root: resolve(root, "source-code/frontend-web-ux"),
    configFile: false as const,
    envFile: false as const,
    appType: "mpa" as const,
    resolve: {
      ...options,
      alias: [
        { find: /^three$/, replacement: resolve(root, "node_modules/three/src/Three.js") },
        ...alias.map((rule) => ({ ...rule })),
      ],
    },
  };
}

export function clientBuildOptions(outDir: string) {
  return {
    outDir,
    emptyOutDir: true,
    target: "es2022",
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 99,
  };
}

type EntryHandler = (request: { url?: string }, response: unknown, next: () => void) => void;

export function mapPageEntry(name: string, site: string) {
  return {
    name,
    transformIndexHtml: (html: string) => html.replaceAll("%ORIGIN%", site),
    configureServer(server: { middlewares: { use(handler: EntryHandler): unknown } }) {
      server.middlewares.use((req, _res, next) => {
        if (req.url && /^\/map(?:\.html)?(?:\?|$)/.test(req.url))
          req.url = req.url.replace(/^\/map(?:\.html)?/, "/index.html");
        if (req.url && /^\/sky-view\/?(?:\?|$)/.test(req.url))
          req.url = req.url.replace(/^\/sky-view\/?/, "/white.html");
        next();
      });
    },
  };
}
