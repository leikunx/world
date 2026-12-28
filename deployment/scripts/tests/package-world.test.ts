import { expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { worldPlan } from "../package-world";
import { checkoutRelease, runReleaseChecks } from "../package-release";
import { buildPlan, root } from "../inventory";

const args = ["--revision", "a".repeat(40), "--output", tmpdir()];

test("a clean checkout keeps selected datasets, all service sources and shared files", () => {
  const home = mkdtempSync(join(tmpdir(), "world-checkout-"));
  const git = (...args: string[]) =>
    execFileSync("git", ["-c", "core.hooksPath=/dev/null", ...args], {
      cwd: home,
      env: { PATH: process.env.PATH, HOME: home },
      encoding: "utf8",
      stdio: "pipe",
    }).trim();
  try {
    const sites = ["world-xmu", "world-ujs", "world-sjtu"];
    git("init", "-q");
    for (const name of sites) {
      const directory = join(home, "services", name);
      mkdirSync(join(directory, "test/dataset"), { recursive: true });
      writeFileSync(join(directory, "test/dataset/index.json"), "{}");
      writeFileSync(join(directory, "source.ts"), "");
    }
    mkdirSync(join(home, "services-libraries"));
    writeFileSync(join(home, "services-libraries/shared.ts"), "");
    git("add", ".");
    git(
      "-c",
      "user.name=Test",
      "-c",
      "user.email=test@localhost",
      "commit",
      "--no-gpg-sign",
      "-qm",
      "fixture",
    );
    const revision = git("rev-parse", "HEAD");
    const selected = ["world-ujs", "world-xmu"] as const;
    const all = [...worldPlan([...args, "--all"]).releases.keys()];
    for (const owners of [selected, all]) {
      const checkout = join(home, "clone-" + owners.length);
      git("clone", "--quiet", "--shared", "--no-checkout", "--", home, checkout);
      checkoutRelease(checkout, revision, owners);
      for (const name of sites) {
        const directory = join(checkout, "services", name);
        expect(existsSync(join(directory, "test/dataset/index.json"))).toBe(
          owners.some((owner) => owner === name),
        );
        expect(existsSync(join(directory, "source.ts"))).toBe(true);
      }
      expect(existsSync(join(checkout, "services-libraries/shared.ts"))).toBe(true);
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("release installs and one root verification follow the exact pending owners", () => {
  for (const selection of [
    ["--service", "world-xmu"],
    ["--service", "world-suzhou", "--service", "world-changsha"],
    ["--all"],
  ]) {
    const owners = [...worldPlan([...args, ...selection]).releases.keys()];
    const calls: string[][] = [];
    runReleaseChecks(root, owners, (cwd, ...command) => calls.push([cwd, ...command]));
    expect(calls).toEqual([
      ...owners.map((name) => [
        join(root, "services", name),
        "install",
        "--frozen-lockfile",
        "--ignore-scripts",
      ]),
      [root, "run", "build:dev", ...owners.flatMap((name) => ["--service", name])],
    ]);
  }
});

test("release checks reject empty or repeated owners and stop at a failed install", () => {
  const calls: string[] = [];
  const fail = (cwd: string) => {
    calls.push(cwd);
    throw new Error("Install failed");
  };
  expect(() => runReleaseChecks(root, [], fail)).toThrow("Select at least one");
  expect(() => runReleaseChecks(root, ["world-xmu", "world-xmu"], fail)).toThrow("Duplicate");
  expect(calls).toEqual([]);
  expect(() => runReleaseChecks(root, ["world-xmu", "world-suzhou"], fail)).toThrow(
    "Install failed",
  );
  expect(calls).toEqual([join(root, "services", "world-xmu")]);
});

test("batch packaging requires an explicit scope and preserves service order", () => {
  expect<string[]>([...worldPlan([...args, "--all"]).releases.keys()]).toEqual(
    buildPlan().map((s) => s.name),
  );
  const chosen = ["world-suzhou", "world-xmu", "world-xmu-zhangzhou"];
  expect<string[]>([
    ...worldPlan([...args, ...chosen.flatMap((s) => ["--service", s])]).releases.keys(),
  ]).toEqual(chosen);
  for (const extra of [
    [],
    ["--all", "--service", "world-xmu"],
    ["--service", "world-issues"],
    ["--service", "world-xmu", "--service", "world-xmu"],
  ])
    expect(() => worldPlan([...args, ...extra])).toThrow();
  expect(() => worldPlan(["--revision", "a".repeat(40), "--output", root, "--all"])).toThrow();
});

test("each selected site gets exactly its own optional previous build", () => {
  const home = mkdtempSync(join(tmpdir(), "world-plan-"));
  try {
    mkdirSync(join(home, "dist/client/assets"), { recursive: true });
    writeFileSync(join(home, "package.json"), JSON.stringify({ name: "world-xmu" }));
    const prev = ["--previous", "world-xmu=" + home];
    const plan = worldPlan([...args, "--all", ...prev]);
    expect([...plan.releases.entries()].filter(([, value]) => value).map(([name]) => name)).toEqual(
      ["world-xmu"],
    );
    expect(() => worldPlan([...args, "--all", ...prev, ...prev])).toThrow();
    expect(() => worldPlan([...args, "--service", "world-suzhou", ...prev])).toThrow();
    expect(() => worldPlan([...args, "--all", "--previous", "world-suzhou=" + home])).toThrow();
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
