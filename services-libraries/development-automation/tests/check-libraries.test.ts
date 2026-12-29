import { expect, test } from "bun:test";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkLibraries } from "../tools/check-libraries";

const name = "@libraries/example";
const ref = "file:../../services-libraries/example";
const peerDependencies = { three: "0.187.0" };

function fixture(run: (service: string, library: string) => void) {
  const root = mkdtempSync(join(tmpdir(), "world-libraries-"));
  try {
    const service = join(root, "services/world-example");
    const library = join(root, "services-libraries/example");
    mkdirSync(library, { recursive: true });
    mkdirSync(service, { recursive: true });
    writeFileSync(
      join(library, "package.json"),
      JSON.stringify({
        name,
        peerDependencies,
        exports: { ".": "./main.ts", "./map.css": "./map.css" },
      }),
    );
    writeFileSync(join(library, "main.ts"), 'throw Error("must never run")');
    writeFileSync(join(library, "map.css"), "body {}");
    writeFileSync(join(service, "package.json"), JSON.stringify(manifest));
    writeFileSync(join(service, "bun.lock"), JSON.stringify(lock, null, 2).replace(/\n}$/, ",\n}"));
    run(service, library);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const manifest = { dependencies: { three: "0.187.0" }, devDependencies: { [name]: ref } };
const lock = {
  workspaces: { "": manifest },
  packages: { [name]: [name + "@" + ref, { peerDependencies }], three: ["three@0.187.0", "", {}] },
};

test("read the service lock and source exports without an install or running modules", () => {
  fixture((service, library) => {
    expect(checkLibraries(service)).toEqual([name, name + "/map.css"]);
    writeFileSync(
      join(library, "package.json"),
      JSON.stringify({ name, peerDependencies, exports: "./main.ts" }),
    );
    expect(checkLibraries(service)).toEqual([name]);
    expect(() => checkLibraries(service, true)).toThrow(name);
  });
});

test("keep the dependency section, package address and lock entry in sync", () => {
  fixture((service) => {
    const check = () => checkLibraries(service);
    const put = (data: unknown) => writeFileSync(join(service, "bun.lock"), JSON.stringify(data));
    for (const entry of [
      { dependencies: { ...manifest.dependencies, [name]: ref } },
      { ...manifest, dependencies: { three: "0.180.0" } },
      { ...manifest, devDependencies: { [name]: "file:../other" } },
      { ...manifest, optionalDependencies: { "@libraries/old": ref } },
    ]) {
      put({ ...lock, workspaces: { "": entry } });
      expect(check).toThrow("bun.lock");
    }
    for (const packages of [
      {},
      { ...lock.packages, [name]: [name + "@file:../other", { peerDependencies }] },
      { ...lock.packages, "@libraries/old": [] },
      { ...lock.packages, [name]: [name + "@" + ref, {}] },
    ]) {
      put({ ...lock, packages });
      expect(check).toThrow("bun.lock");
    }
  });
});

test("reject a misdirected file reference, duplicate declaration or incompatible peer", () => {
  fixture((service) => {
    for (const data of [
      { ...manifest, devDependencies: { [name]: "file:../other" } },
      { ...manifest, dependencies: { ...manifest.dependencies, [name]: ref } },
      { ...manifest, dependencies: { three: "0.186.0" } },
      { ...manifest, dependencies: {} },
    ]) {
      writeFileSync(join(service, "package.json"), JSON.stringify(data));
      const packages = {
        ...lock.packages,
        [name]: [name + "@" + data.devDependencies[name], { peerDependencies }],
      };
      writeFileSync(
        join(service, "bun.lock"),
        JSON.stringify({ packages, workspaces: { "": data } }),
      );
      expect(() => checkLibraries(service)).toThrow(name);
    }
  });
});

test("the locked peer must satisfy both the service and the library", () => {
  fixture((service) => {
    const data = { ...manifest, dependencies: { three: ">=0.180.0" } };
    writeFileSync(join(service, "package.json"), JSON.stringify(data));
    for (const id of ["three@0.186.0", "other@0.187.0"]) {
      const packages = { ...lock.packages, three: [id, "", {}] };
      writeFileSync(
        join(service, "bun.lock"),
        JSON.stringify({ workspaces: { "": data }, packages }),
      );
      expect(() => checkLibraries(service)).toThrow(name + " requires three");
    }
  });
});

test("require a named package with explicit local file exports", () => {
  fixture((service, library) => {
    for (const data of [
      { name: "@libraries/different", exports: "./main.ts" },
      { name, exports: {} },
      { name, exports: { styles: "./map.css" } },
      { name, exports: { "./../private": "./main.ts" } },
      { name, exports: { "./main": { import: "./main.ts" } } },
      { name, exports: { "./style": "./missing.css" } },
      { name, exports: { "./style": "./../../services/world-example/package.json" } },
    ]) {
      writeFileSync(join(library, "package.json"), JSON.stringify({ ...data, peerDependencies }));
      expect(() => checkLibraries(service)).toThrow(name);
    }
  });
});

test("resolve installed code and styles in the consumer and notice stale copies", () => {
  fixture((service, library) => {
    const modules = join(service, "node_modules");
    cpSync(library, join(modules, name), { recursive: true });
    mkdirSync(join(modules, "three"));
    writeFileSync(join(modules, "three/package.json"), JSON.stringify({ version: "0.187.0" }));
    const check = () => checkLibraries(service, true);
    expect(check()).toEqual([name, name + "/map.css"]);
    writeFileSync(join(library, "map.css"), "body { color: red; }");
    expect(check).toThrow(name + "/map.css");
    writeFileSync(join(library, "map.css"), "body {}");
    writeFileSync(
      join(modules, name, "package.json"),
      JSON.stringify({ name, exports: "./main.ts" }),
    );
    expect(check).toThrow(name + " installed manifest");
    cpSync(join(library, "package.json"), join(modules, name, "package.json"));
    writeFileSync(join(modules, "three/package.json"), JSON.stringify({ version: "0.186.0" }));
    expect(check).toThrow("three");
  });
});

function sourceCopy(
  run: (check: () => string[], source: string, copy: string, service: string) => void,
) {
  fixture((service, source) => {
    const copy = join(service, "node_modules", name);
    writeFileSync(
      join(source, "package.json"),
      JSON.stringify({
        name,
        peerDependencies,
        files: ["src"],
        exports: "./src/main.ts",
      }),
    );
    mkdirSync(join(source, "src/nested"), { recursive: true });
    writeFileSync(
      join(source, "src/main.ts"),
      'import "./nested/menu.css"; export const start = () => import("./move");',
    );
    writeFileSync(join(source, "src/move.ts"), 'throw Error("must never run")');
    writeFileSync(join(source, "src/nested/menu.css"), "body {}");
    cpSync(source, copy, { recursive: true });
    mkdirSync(join(service, "node_modules/three"));
    writeFileSync(
      join(service, "node_modules/three/package.json"),
      JSON.stringify({ version: "0.187.0" }),
    );
    run(() => checkLibraries(service, true), source, copy, service);
  });
}

test("check the spelling of every export component even on a case-insensitive volume", () => {
  sourceCopy((check, source, copy, service) => {
    for (const root of [source, copy]) {
      for (const path of ["src/main.ts", "src"]) {
        const original = join(root, path);
        const changed = join(root, path === "src" ? "Src" : "src/Main.ts");
        renameSync(original, changed);
        if (root === source) expect(() => checkLibraries(service)).toThrow(name);
        else expect(() => checkLibraries(service)).not.toThrow();
        expect(check).toThrow(name);
        renameSync(changed, original);
        expect(check()).toEqual([name]);
      }
    }
  });
});

test("check installed root exports even when the library has no src directory", () => {
  fixture((service, library) => {
    const modules = join(service, "node_modules");
    const copy = join(modules, name);
    cpSync(library, copy, { recursive: true });
    mkdirSync(join(modules, "three"));
    writeFileSync(join(modules, "three/package.json"), JSON.stringify({ version: "0.187.0" }));
    renameSync(join(copy, "map.css"), join(copy, "Map.css"));
    expect(() => checkLibraries(service, true)).toThrow(name + "/map.css");
  });
});

test("notice stale private TypeScript and nested styles without running the package", () => {
  sourceCopy((check, source, copy, service) => {
    expect(check()).toEqual([name]);
    for (const file of ["src/move.ts", "src/nested/menu.css"]) {
      const at = join(copy, file);
      writeFileSync(at, "old bytes");
      expect(() => checkLibraries(service)).not.toThrow();
      expect(check).toThrow(file);
      rmSync(at);
      expect(check).toThrow(file);
      cpSync(join(source, file), at);
      expect(check()).toEqual([name]);
    }
  });
});

test("detect added and removed sources without treating other directories as runtime code", () => {
  sourceCopy((check, source, copy) => {
    writeFileSync(join(source, "local.ts"), "export {}");
    writeFileSync(join(copy, "debug.ts"), "export {}");
    expect(check).not.toThrow();
    const path = "src/nested/extra.ts";
    writeFileSync(join(copy, path), "export {}");
    expect(check).toThrow(path);
    cpSync(join(copy, path), join(source, path));
    expect(check).not.toThrow();
    const style = "src/new.css";
    writeFileSync(join(source, style), ".icon {}");
    expect(check).toThrow(style);
  });
});

test("limit the comparison to the package's declared src tree and TS or CSS files", () => {
  sourceCopy((check, source, copy) => {
    writeFileSync(join(source, "src/private.json"), "{}");
    writeFileSync(join(copy, "src/extra.txt"), "local note");
    expect(check).not.toThrow();
    for (const dir of [source, copy]) {
      writeFileSync(
        join(dir, "package.json"),
        JSON.stringify({
          name,
          peerDependencies,
          files: ["src/main.ts"],
          exports: "./src/main.ts",
        }),
      );
    }
    rmSync(join(copy, "src/move.ts"));
    expect(check).not.toThrow();
  });
});

test("accept Bun's per-file links and compare their targets without scanning linked directories", () => {
  sourceCopy((check, source, copy) => {
    const file = "src/move.ts";
    const target = join(copy, file);
    rmSync(target);
    symlinkSync(join(source, file), target);
    mkdirSync(join(copy, "src/directory.ts"));
    symlinkSync(join(source, "src/nested"), join(copy, "src/alias"), "dir");
    expect(check).not.toThrow();
    rmSync(target);
    symlinkSync(join(source, "src/main.ts"), target);
    expect(check).toThrow(file);
    rmSync(target);
    symlinkSync(join(source, "removed.ts"), target);
    expect(check).toThrow(file);
  });
});
