// Hooks must never turn an instrumentation failure into an extra model turn.
const event = await Bun.stdin.json().catch(() => null);
// Older sessions can retain tool callbacks after the project drops them.
// Skip the metrics module and its SQLite transaction for those clients.
if (event?.hook_event_name === "PreToolUse" || event?.hook_event_name === "PostToolUse") {
  process.exit(0);
}
let result;
try {
  const { handle } = await import("./metrics.mjs");
  result = handle(event);
} catch {
  // Do not echo the input, tool response, path or exception.
}
if (event?.hook_event_name === "Stop") console.log(JSON.stringify(result ?? {}));
else if (typeof result === "string") console.log(result);
