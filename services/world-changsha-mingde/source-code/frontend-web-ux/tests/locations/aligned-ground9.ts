Object.defineProperty(globalThis, "location", {
  configurable: true,
  value: new URL("http://localhost/?library=south-entry-1"),
});
