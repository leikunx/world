import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const prefix = "services/world-xmu/";
const extensions = /\.[cm]?[jt]sx?$/;
const testFile = /[._](test|spec)\.[cm]?[jt]sx?$/;

function changes(service: string, base: string) {
  if (!base.trim()) throw new Error("Expected a Git revision after --base");
  const cwd = resolve(service, "../..");
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" });
  const commit = git("rev-parse", "--verify", "--end-of-options", base + "^{commit}").trim();
  const paths = [
    prefix,
    "services-libraries/",
    "package.json",
    "bun.lock",
    "tsconfig.json",
    "bunfig.toml",
    ":(exclude)" + prefix + "not-code/reviewer_reports/",
  ];
  // Include both sides of a rename and files Git has not started tracking yet.
  const tracked = git("diff", "--no-renames", "--name-only", "-z", commit, "--", ...paths);
  const added = git("ls-files", "-z", "--others", "--exclude-standard", "--", ...paths);
  return (tracked + added).split("\0").filter(Boolean);
}

function moduleKey(path: string) {
  return path
    .split(/[?#]/, 1)[0]!
    .replace(extensions, "")
    .replace(/\/index$/, "");
}

function reverseImports(service: string, files: string[]) {
  // Bun erases type-only imports. Following them would connect unrelated scenes via Game.
  const ts = new Bun.Transpiler({ loader: "ts" });
  const tsx = new Bun.Transpiler({ loader: "tsx" });
  const importers = new Map<string, Set<string>>();
  for (const file of files) {
    const source = readFileSync(join(service, file), "utf8");
    const scanner = file.endsWith("x") ? tsx : ts;
    const dependencies = scanner.scanImports(source).map((ref) => ref.path);
    // Workers and tests that read the source directly use new URL() instead of an import.
    for (const match of source.matchAll(/["'\x60](\.\.?\/[^"'\x60\n]+?\.[cm]?[jt]sx?)[?#"'\x60]/g))
      dependencies.push(match[1]!);
    for (const path of dependencies) {
      if (!path.startsWith(".")) continue;
      const key = moduleKey(join(dirname(file), path));
      if (!importers.has(key)) importers.set(key, new Set());
      importers.get(key)!.add(file);
    }
  }
  return importers;
}

function sourceFiles(service: string) {
  const glob = new Bun.Glob("source-code/**/*.{ts,tsx,js,jsx,mjs,mts,cjs,cts}");
  return [...glob.scanSync({ cwd: service })];
}

export function testFiles(service: string, files = sourceFiles(service)) {
  const tests = files.filter((file) => testFile.test(file)).sort();
  if (!tests.length) throw new Error("No world-xmu test files found");
  return tests;
}

export function changedTests(service: string, base: string) {
  return testsForPaths(service, changes(service, base), base);
}

export function testsForPaths(service: string, paths: string[], base: string) {
  if (!paths.length)
    return {
      full: false,
      tests: [],
      reason: `No world-xmu changes since ${base}. Use --base HEAD^ for the latest commit.`,
    };

  const files = sourceFiles(service);
  const tests = testFiles(service, files);
  const full = (path: string) => ({
    full: true,
    tests,
    reason: `Running all world-xmu tests. Cannot safely narrow changes to ${path}.`,
  });
  const changed = new Set<string>();
  const known = new Set(files);
  for (const path of paths) {
    const file = path.slice(prefix.length);
    if (!path.startsWith(prefix) || !known.has(file) || /\.(config|d)\.[cm]?[jt]sx?$/.test(file))
      return full(path);
    changed.add(file);
  }

  const importers = reverseImports(service, files);
  const selected = new Set<string>();
  for (const file of changed) {
    const affected = new Set([file]);
    let covered = false;
    for (const item of affected) {
      if (testFile.test(item)) {
        selected.add(item);
        covered = true;
      }
      for (const parent of importers.get(moduleKey(item)) ?? []) affected.add(parent);
    }
    // One covered change must never mask a second change with no known consumers.
    if (!covered) return full(file);
  }
  return {
    full: false,
    tests: [...selected].sort(),
    reason: `Selected ${selected.size}/${tests.length} world-xmu test files (changes since ${base}).`,
  };
}
