import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { worldPlan } from "../package-world";
import { buildPlan, root } from "../inventory";

const args = ["--revision", "a".repeat(40), "--output", tmpdir()];

test("batch packaging requires an explicit scope and preserves service order", () => {
  expect([...worldPlan([...args, "--all"]).releases.keys()]).toEqual(
    buildPlan().map((s) => s.name),
  );
  const chosen = ["world-suzhou", "world-xmu", "world-xmu-zhangzhou"];
  expect([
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
