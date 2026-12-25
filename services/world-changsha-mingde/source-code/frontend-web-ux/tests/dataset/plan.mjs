// Run the same checks on the separately accessible initial campus. Only
// used by an explicit bun --preload .../plan.mjs test or review command.
if (typeof window !== "undefined" || typeof location !== "undefined")
  throw Error("Plan preload requires a fresh Bun process");
globalThis.location = new URL("http://localhost/?edition=plan");
