import { expect, test } from "bun:test";
import { join } from "node:path";
import { buildPlan, root } from "../../../../deployment/scripts/inventory";
import { checkPackages, select } from "../scripts/plan";

const fixture = {
  services: {
    a: { hostname: "a.test" },
    b: { hostname: "b.test" },
    c: { hostname: "c.test" },
  },
  frontends: [{ hostname: "board.test", service: "a" }],
};

test("a named group preserves user order and excludes unselected owners", async () => {
  const group = select(["--service", "world-changsha", "--service", "world-suzhou.leikunx.com"]);
  const names = group.map((s) => s.name);
  expect(names).toEqual(["world-changsha", "world-suzhou"]);
  expect(await checkPackages(names)).toBeTruthy();
  expect(select(["--service", "world-changsha"])).toEqual(group.slice(0, 1));
});

test("a second domain is a route, never another archive or activation", () => {
  const one = [{ name: "a", hosts: ["a.test", "board.test"] }];
  expect(select(["--service", "board.test", "--service", "a"], fixture)).toEqual(one);
  expect(select(["--service", "a.test"], fixture)).toEqual(one);
  expect(select(["--all"], fixture).map((s) => s.name)).toEqual(["a", "b", "c"]);
  expect(() => select(["--all"], { ...fixture, frontends: [{ hostname: "b.test", service: "a" }] })).toThrow();
  expect(() => select(["--all"], { ...fixture, frontends: [{ hostname: "d.test", service: "d" }] })).toThrow();
});

test("invalid or ambiguous scope never defaults to all", () => {
  for (const args of [
    [], ["--service", "a", "--all"], ["--service", "a", "--service", "a"],
    ["--service", "a", "--service", "missing"], ["--service", "a.*"], ["--activate"],
  ]) expect(() => select(args, fixture)).toThrow();
});

test("the full inventory matches the build and flags every missing collector", async () => {
  const names = select(["--all"]).map((s) => s.name);
  expect(names).toEqual(buildPlan().map((s) => s.name));
  const missing: string[] = [];
  for (const name of names) {
    try {
      await checkPackages([name]);
    } catch {
      missing.push(name);
    }
  }
  // These sites have no shared collector in their respective inventories.
  // A new gap or newly available collector needs an explicit review here.
  const exceptions = ["world-ujs", "world-changsha-mingde"];
  const city = await import(join(root, "deployment/scripts/package-city.ts"));
  if (!city.cityPackageOptions) exceptions.push("world-xmu-malaysia");
  expect(missing).toEqual(names.filter((name) => exceptions.includes(name)));
  if (missing.length) await expect(checkPackages(names)).rejects.toThrow();
  else expect(await checkPackages(names)).toBeTruthy();
  expect(await checkPackages(names.filter((name) => !missing.includes(name)))).toBeTruthy();
  await expect(checkPackages(["world-xmu", "world-unreviewed"])).rejects.toThrow();
});

test("the offline CLI checks only the pending owners, including a one-site retry", () => {
  const script = join(import.meta.dir, "../scripts/plan.ts");
  const run = (...args: string[]) =>
    Bun.spawnSync([process.execPath, "--no-env-file", script, ...args], { cwd: root });
  const scope = run("--all");
  expect(scope.exitCode).toBe(0);
  expect(JSON.parse(scope.stdout.toString()).targets).toEqual(select(["--all"]));
  const retry = run("--check-packages", "--service", "world-suzhou");
  expect(retry.exitCode).toBe(0);
  expect(JSON.parse(retry.stdout.toString()).targets.map((s: { name: string }) => s.name))
    .toEqual(["world-suzhou"]);
  const invalid = run("--service", "world-suzhou", "--service", "unknown", "--check-packages");
  expect(invalid.exitCode).not.toBe(0);
  expect(invalid.stdout.length).toBe(0);
  expect(run("--check-packages").exitCode).not.toBe(0);
});
