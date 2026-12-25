/// <reference lib="dom.asynciterable" />
// A walk mounts the same-origin companion even when the player never opens
// the online panel. Use the actual local hub with an ephemeral store while
// serving only the requested frozen client. The parent owns the stdin pipe.
import { startHub } from "@libraries/xmu-multiplayer/hub";
import { createApp } from "../../../backend-service/index";
import { isAbsolute } from "node:path";
import assert from "node:assert/strict";
const [client, directory] = process.argv.slice(2);
assert(client && directory && isAbsolute(client) && isAbsolute(directory));
const serve = await createApp(client);
const hub = startHub({
  campus: "malaysia",
  port: 0,
  directory,
  local: { hostname: "127.0.0.1", maxBody: 8192, fetch: serve },
});
try {
  console.log(hub.server.url.origin);
  for await (const _ of Bun.stdin.stream()) {
    break;
  }
} finally {
  await hub.stop();
}
