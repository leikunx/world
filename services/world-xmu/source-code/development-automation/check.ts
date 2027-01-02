import { $ } from "bun";

// Wait for both diagnostics even if one check fails.
const [types, formatting] = await Promise.all([
  $`bun --bun tsc --noEmit`.nothrow(),
  $`bun --bun prettier --check source-code package.json tsconfig.json not-code/README.md`.nothrow(),
]);
process.exitCode = types.exitCode || formatting.exitCode;
