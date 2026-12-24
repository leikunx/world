// Offline only. Resolve the requested routes before testing package support.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import inventory from "../../../../nginx-routing/production.json";
import { root } from "../../../../deployment/scripts/inventory";

type Inventory = {
  services: Record<string, { hostname: string }>;
  frontends: { hostname: string; service: string }[];
};

export function select(args: string[], source: Inventory = inventory) {
  const { values } = parseArgs({
    args,
    options: {
      all: { type: "boolean" },
      "check-packages": { type: "boolean" },
      service: { type: "string", multiple: true },
    },
  });
  assert(Boolean(values.all) !== Boolean(values.service), "Use --service NAME or explicit --all");
  const names = Object.keys(source.services);
  const owners = new Map<string, string>();
  const routes = new Map<string, string[]>();
  function register(key: string, name: string) {
    assert(key && !owners.has(key), "Ambiguous inventory entry: " + key);
    owners.set(key, name);
  }
  for (const name of names) {
    const host = source.services[name]!.hostname;
    register(name, name);
    register(host, name);
    routes.set(name, [host]);
  }
  for (const { hostname, service } of source.frontends) {
    assert(routes.has(service), "Unknown frontend owner: " + service);
    register(hostname, service);
    routes.get(service)!.push(hostname);
  }
  const requested = values.all ? names : values.service!;
  assert(requested.length && new Set(requested).size === requested.length, "Empty or repeated target");
  const targets = new Set<string>();
  for (const key of requested) {
    const name = owners.get(key);
    assert(name, "Unknown service or hostname: " + key);
    targets.add(name);
  }
  return [...targets].map((name) => ({ name, hosts: routes.get(name)! }));
}

// Ask the reviewed packager to parse the exact selection without starting a build.
// Marker values are only used by the argument parsers, never as release pins.
export async function checkPackages(names: string[]) {
  assert(names.length && new Set(names).size === names.length, "Empty or repeated owner");
  const scripts = join(root, "deployment/scripts");
  const batch = join(scripts, "package-world.ts");
  const revision = "0".repeat(40);
  const output = tmpdir();
  if (existsSync(batch)) {
    const { worldPlan } = await import(batch);
    const args = names.flatMap((name) => ["--service", name]);
    const { releases } = worldPlan(["--revision", revision, "--output", output, ...args]);
    assert.deepEqual([...releases.keys()], names, "Batch selection differs from the request");
    return "package-world.ts";
  }
  const { releaseContents, withReleaseBuild } = await import(join(scripts, "package-release.ts"));
  const { zhangzhouContents } = await import(join(scripts, "package-zhangzhou.ts"));
  const { cityContents, cityPackageOptions } = await import(join(scripts, "package-city.ts"));
  assert(typeof withReleaseBuild === "function", "Missing clean release build");
  const unsupported = names.filter((name) => {
    if (name === "world-xmu") return typeof releaseContents !== "function";
    if (name === "world-xmu-zhangzhou") return typeof zhangzhouContents !== "function";
    if (typeof cityContents !== "function") return true;
    // Before cityPackageOptions, only the two original city layouts were supported.
    if (!cityPackageOptions) return !["world-suzhou", "world-changsha"].includes(name);
    try {
      const { cities } = cityPackageOptions([revision, output, name]);
      return cities.length !== 1 || cities[0] !== name;
    } catch {
      return true;
    }
  });
  assert(!unsupported.length, "No reviewed shared collector for " + unsupported.join(", "));
  return "withReleaseBuild";
}

if (import.meta.main) {
  try {
    const args = process.argv.slice(2);
    const targets = select(args);
    const packager = args.includes("--check-packages")
      ? await checkPackages(targets.map((s) => s.name))
      : undefined;
    console.log(JSON.stringify({ targets, packager }, null, 2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
