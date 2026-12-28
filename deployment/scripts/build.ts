import assert from "node:assert/strict";
import { parseArgs } from "node:util";
import { buildPlan, root } from "./inventory";
import { requireLocalBuild } from "./local-build";

const { values } = parseArgs({
  options: {
    plan: { type: "boolean" },
    verify: { type: "boolean" },
    service: { type: "string", multiple: true },
    "prepare-siming": { type: "string" },
    "previous-service": { type: "string" },
    revision: { type: "string" },
  },
});
const plan = buildPlan(values.service);
const task = values.verify ? "build:dev" : "build";
const pending = values["prepare-siming"];
const previous = values["previous-service"];
if ([pending, previous, values.revision].some((flag) => flag !== undefined)) {
  assert(
    values.verify &&
      !values.plan &&
      pending &&
      previous &&
      values.revision &&
      plan.length === 1 &&
      plan[0]!.name === "world-xmu",
    "Only a verified, single Siming release can prepare an archive",
  );
  requireLocalBuild(root);
  const { prepareSiming } = await import("./prepare-siming");
  await prepareSiming(values.revision, pending, previous);
} else if (values.plan) {
  console.log(
    JSON.stringify(
      plan.map(({ name, directory, origin }) => ({ name, directory, origin, task })),
      null,
      2,
    ),
  );
} else {
  requireLocalBuild(root);
  for (const service of plan) {
    console.log(service.name, task, service.origin);
    const child = Bun.spawn([process.execPath, "run", task], {
      cwd: service.directory,
      env: { ...process.env, [service.originVariable]: service.origin },
      stdin: "inherit",
      stdout: "inherit",
      stderr: "inherit",
    });
    const code = await child.exited;
    if (code !== 0) process.exit(code);
  }
}
