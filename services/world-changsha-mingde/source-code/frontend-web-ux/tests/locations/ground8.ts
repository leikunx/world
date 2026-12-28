Object.defineProperty(globalThis, "location", {
  configurable: true,
  value: new URL("http://localhost/?ground=8"),
});
