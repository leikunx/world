// Observe actual arrivals on loopback. WebKit can report a nominal 300-byte
// transfer for a local cache hit, even though no request reaches the server.
import { resolve } from "node:path";
import { createApp } from "../../backend-service/index";
const serve = await createApp(resolve(import.meta.dir, "../../../dist/client"));
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch(request) {
    const path = new URL(request.url).pathname;
    if (path.startsWith("/assets/")) console.log(path);
    return serve(request);
  },
});
console.log(server.url.href);
