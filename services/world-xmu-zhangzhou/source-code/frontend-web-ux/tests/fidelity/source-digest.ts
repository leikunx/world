// Hash the game inputs independently of test data, reports and Git metadata.
// A release must bind the locally assessed tree to the final checkout.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve, relative } from "node:path";
import { hash, service } from "./dataset";

export function sourceDigest(root = service) {
  const paths: string[] = [];
  function include(p: string) {
    if (statSync(p).isDirectory()) {
      for (const name of readdirSync(p))
        if (
          name !== ".DS_Store" &&
          name !== "node_modules" &&
          name !== "tests" &&
          name !== "__pycache__"
        )
          include(join(p, name));
    } else paths.push(p);
  }
  for (const folder of [
    "source-code/frontend-web-ux",
    "source-code/backend-service",
    "source-code/development-automation",
    "package.json",
    "bun.lock",
    "tsconfig.json",
    "data/survey",
  ])
    include(join(root, folder));
  for (const pkg of ["telemetry", "xmu-campus-switch", "development-automation"]) {
    const library = resolve(root, "../../services-libraries", pkg);
    include(join(library, "package.json"));
    include(join(library, "src"));
  }
  const rows = paths.map((p) => relative(root, p) + "\t" + hash(readFileSync(p))).sort();
  return { revision: hash(rows.join("\n") + "\n"), rows };
}
if (import.meta.main)
  console.log(
    JSON.stringify(sourceDigest(process.argv[2] ? resolve(process.argv[2]) : service), null, 2),
  );
