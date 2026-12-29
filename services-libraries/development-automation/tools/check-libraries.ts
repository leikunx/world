import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

type Dependencies = Record<string, string>;
type Manifest = {
  name: string;
  version: string;
  dependencies?: Dependencies;
  devDependencies?: Dependencies;
  optionalDependencies?: Dependencies;
  peerDependencies?: Dependencies;
  exports?: string | Dependencies;
  files?: string[];
};
type Lock = {
  workspaces: { "": Manifest };
  packages: Record<string, [string, unknown, ...unknown[]]>;
};

const localPath = (file: string) =>
  file.startsWith("./") &&
  file
    .slice(2)
    .split("/")
    .every((part) => part && !["..", ".", "node_modules"].includes(part) && !part.includes("*"));
const local = (name: string) => name.startsWith("@libraries/");
const manifest = (dir: string): Manifest =>
  JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));

function links(data: Manifest) {
  const result = new Map<string, [string, string]>();
  for (const kind of ["dependencies", "devDependencies", "optionalDependencies"] as const) {
    for (const [name, ref] of Object.entries(data[kind] ?? {})) {
      if (!local(name)) continue;
      assert(!result.has(name), name + " declared twice");
      result.set(name, [kind, ref]);
    }
  }
  return result;
}

// A file: dependency can have fresh entry points but stale lazy modules or CSS.
function checkSources(name: string, source: string, copy: string, paths: Dependencies) {
  const glob = new Bun.Glob("src/**/*.{ts,css}");
  const files = (cwd: string) => {
    const result = new Set<string>();
    // Bun can link individual files. Include them without walking linked directories.
    for (const file of glob.scanSync({ cwd, onlyFiles: false, followSymlinks: false })) {
      if (statSync(join(cwd, file), { throwIfNoEntry: false })?.isFile()) result.add(file);
    }
    return result;
  };
  const expected = files(source);
  const installed = files(copy);
  const entries = new Set(Object.values(paths));
  for (const file of expected) {
    assert(installed.has(file), name + " missing installed " + file);
    if (entries.has("./" + file)) continue;
    assert(
      readFileSync(join(copy, file)).equals(readFileSync(join(source, file))),
      name + " installed file differs for " + file,
    );
  }
  for (const file of installed) {
    assert(expected.has(file), name + " unexpected installed " + file);
  }
}

// A case-insensitive checkout can resolve a path that will be missing on a build host.
function exportFile(
  root: string,
  file: string,
  entry: string,
  directories: Map<string, Set<string>>,
) {
  const target = join(root, file);
  assert(statSync(target, { throwIfNoEntry: false })?.isFile(), entry + " missing " + file);
  let dir = root;
  for (const part of file.slice(2).split("/")) {
    let names = directories.get(dir);
    if (!names) {
      names = new Set(readdirSync(dir));
      directories.set(dir, names);
    }
    assert(names.has(part), entry + " incorrect path casing for " + file);
    dir = join(dir, part);
  }
  return target;
}

// Inspect files only. Even the installed check must not import a service or its libraries.
export function checkLibraries(service: string, installed = false) {
  const data = manifest(service);
  const lock = Bun.JSONC.parse(readFileSync(join(service, "bun.lock"), "utf8")) as Lock;
  const declared = links(data);
  const modules = join(service, "node_modules");
  const entries: string[] = [];
  const directories = new Map<string, Set<string>>();
  assert.deepEqual(links(lock.workspaces[""]), declared, "bun.lock dependency sections differ");
  assert.deepEqual(
    Object.keys(lock.packages).filter(local).sort(),
    [...declared.keys()].sort(),
    "bun.lock local packages differ",
  );

  for (const [name, [, ref]] of declared) {
    assert(/^@libraries\/[a-z0-9-]+$/.test(name), "Invalid library name " + name);
    const folder = "../../services-libraries/" + name.slice("@libraries/".length);
    assert.equal(ref, "file:" + folder, name + " must reference " + folder);
    const dir = resolve(service, folder);
    const pkg = manifest(dir);
    assert.equal(pkg.name, name, name + " package name differs");
    const record = lock.packages[name]!;
    assert.equal(record[0], name + "@" + ref, "bun.lock reference differs for " + name);
    const info = record[1] as { peerDependencies?: Dependencies } | undefined;
    assert.deepEqual(
      info?.peerDependencies ?? {},
      pkg.peerDependencies ?? {},
      "bun.lock peers differ for " + name,
    );
    if (installed) {
      const copy = join(modules, name);
      assert(existsSync(join(copy, "package.json")), "Install " + name + " in the service");
      assert.deepEqual(manifest(copy), pkg, name + " installed manifest differs");
    }

    for (const [peer, range] of Object.entries(pkg.peerDependencies ?? {})) {
      const kind = data.dependencies?.[peer] ? "dependencies" : "devDependencies";
      const spec = data[kind]?.[peer];
      assert.equal(
        lock.workspaces[""][kind]?.[peer],
        spec,
        "bun.lock declaration differs for " + peer,
      );
      const id = lock.packages[peer]?.[0];
      const version = id?.slice(peer.length + 1);
      assert(
        spec &&
          id?.startsWith(peer + "@") &&
          version &&
          Bun.semver.satisfies(version, spec) &&
          Bun.semver.satisfies(version, range),
        name + " requires " + peer + " " + range,
      );
      if (installed)
        assert.equal(
          manifest(join(modules, peer)).version,
          version,
          name + " installed " + peer + " differs from bun.lock",
        );
    }

    const paths = typeof pkg.exports === "string" ? { ".": pkg.exports } : pkg.exports;
    assert(paths && Object.keys(paths).length, name + " has no exports");
    for (const [key, file] of Object.entries(paths)) {
      const entry = name + key.slice(1);
      assert(key === "." || localPath(key), name + " invalid export " + key);
      assert(typeof file === "string" && localPath(file), entry + " needs a local file export");
      const source = exportFile(dir, file, entry, directories);
      if (installed) {
        exportFile(join(modules, name), file, entry, directories);
        const resolved = Bun.resolveSync(entry, service);
        assert(
          readFileSync(resolved).equals(readFileSync(source)),
          entry + " installed file differs",
        );
      }
      entries.push(entry);
    }
    if (installed && pkg.files?.includes("src"))
      checkSources(name, dir, join(modules, name), paths);
  }
  return entries;
}

if (import.meta.main) {
  const root = resolve(import.meta.dir, "../../../services");
  const sites = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.startsWith("world-"))
    .map((entry) => entry.name)
    .sort();
  const args = process.argv.slice(2);
  const requested = args.filter((arg) => arg !== "--installed");
  for (const site of requested.length ? new Set(requested) : sites) {
    try {
      assert(sites.includes(site), "Unknown world service");
      const entries = checkLibraries(join(root, site), args.includes("--installed"));
      const names = new Set(entries.map((entry) => entry.split("/")[1]));
      console.log(site, entries.length, "exports from", ...names);
    } catch (error) {
      console.error(site, error instanceof Error ? error.message : error);
      process.exitCode = 1;
    }
  }
}
