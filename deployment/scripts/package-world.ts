// Give every selected service its own archive, previous tree, and digest.
// The clean checkout, installs and root build:dev gate run exactly once.
import assert from "node:assert/strict";
import { lstatSync, realpathSync } from "node:fs";
import { resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { buildPlan, root } from "./inventory";
import { releaseContents, withReleaseBuild, readReleaseFile } from "./package-release";
import { zhangzhouContents } from "./package-zhangzhou";
import { cityContents } from "./package-city";
import { mingdeContents } from "./package-mingde";
import { releaseNames, writeArchive, type ReleaseName } from "./release-archive";

export function worldPlan(args: string[]) {
  const { values } = parseArgs({
    args,
    options: {
      revision: { type: "string" },
      output: { type: "string" },
      all: { type: "boolean" },
      service: { type: "string", multiple: true },
      previous: { type: "string", multiple: true },
    },
  });
  const { revision, output } = values;
  assert(revision && /^[0-9a-f]{40}$/.test(revision) && output, "Pass --revision and --output");
  assert(Boolean(values.all) !== Boolean(values.service), "Select --all or --service NAME");
  const inventory = buildPlan().map(({ name }) => name);
  const names = values.all ? inventory : values.service!;
  assert(names.length && new Set(names).size === names.length, "Duplicate service");
  const releases = new Map<ReleaseName, string | undefined>();
  for (const name of names) {
    assert(inventory.includes(name), "Unregistered service");
    assert(
      releaseNames.some((service) => service === name),
      "No reviewed collector for " + name,
    );
    releases.set(name as ReleaseName, undefined);
  }
  // The operator supplies a fresh directory outside the checkout.
  const out = realpathSync(resolve(output));
  const base = realpathSync(root);
  assert(
    out !== base && !out.startsWith(base + sep) && lstatSync(out).isDirectory(),
    "Use an external output directory",
  );
  for (const binding of values.previous ?? []) {
    const index = binding.indexOf("=");
    const name = binding.slice(0, index) as ReleaseName;
    const path = binding.slice(index + 1);
    assert(
      index > 0 && path && releases.has(name) && !releases.get(name),
      "Bad --previous service=path",
    );
    assert(lstatSync(path).isDirectory(), "Use a previous service directory");
    const service = realpathSync(path);
    assert(
      JSON.parse(readReleaseFile(service, "package.json").toString()).name === name,
      "Previous release belongs to another service",
    );
    const assets = resolve(service, "dist/client/assets");
    assert(
      realpathSync(assets) === assets && lstatSync(assets).isDirectory(),
      "Missing previous assets",
    );
    releases.set(name, service);
  }
  return { revision, out, releases };
}

export async function packageWorld(plan: ReturnType<typeof worldPlan>) {
  const { revision, out, releases } = plan;
  return withReleaseBuild(revision, async (source, epoch) => {
    const rows = [];
    for (const [name, previous] of releases) {
      const content =
        name === "world-xmu"
          ? releaseContents(source, revision, epoch)
          : name === "world-xmu-zhangzhou"
            ? zhangzhouContents(source, revision, epoch)
            : name === "world-changsha-mingde"
              ? mingdeContents(source, revision, epoch)
              : cityContents(source, name, revision, epoch);
      const archive = await writeArchive(content, epoch, out, revision, previous, name);
      rows.push({ name, ...archive, bytes: Bun.file(archive.archive).size });
    }
    return rows;
  });
}

if (import.meta.main) {
  console.log(JSON.stringify(await packageWorld(worldPlan(process.argv.slice(2)))));
}
