// Run the pre-correction survey through the production version selector.
if (typeof window !== "undefined" || typeof location !== "undefined")
  throw Error("Ground 8 requires a fresh Bun process");
globalThis.location = new URL("http://localhost/?ground=8");
