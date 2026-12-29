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
