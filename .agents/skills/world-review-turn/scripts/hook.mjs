// Existing sessions may have cached the old prompt, tool and Stop commands.
// Only an interruption should reach the local review database.
const event = await Bun.stdin.json().catch(() => null);
if (event?.hook_event_name === "Interrupt") {
  try {
    const { handle } = await import("./metrics.mjs");
    handle(event);
  } catch {
    // Interruption cleanup must never block cancellation or echo the event.
  }
}
