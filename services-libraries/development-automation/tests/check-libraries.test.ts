import { expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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
