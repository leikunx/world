// Offline only. Resolve the requested routes before testing package support.
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { parseArgs } from "node:util";
import inventory from "../../../../nginx-routing/production.json";
import { worldPlan } from "../../../../deployment/scripts/package-world";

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
  const args = names.flatMap((name) => ["--service", name]);
  const { releases } = worldPlan(["--revision", "0".repeat(40), "--output", tmpdir(), ...args]);
  assert.deepEqual([...releases.keys()], names, "Batch selection differs from the request");
  return "package-world.ts";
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
