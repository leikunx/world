// Use the production URL selector in a fresh process for the two field dates.
const period = process.env.MINGDE_EDITION ?? "memory";
if (
  !["memory", "2012"].includes(period) ||
  typeof window !== "undefined" ||
  typeof location !== "undefined"
)
  throw Error("A memory review requires a fresh Bun process and a field period");
globalThis.location = new URL("http://localhost/?edition=" + period);
