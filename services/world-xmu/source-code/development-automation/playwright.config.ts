import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const port = process.env.WORLD_XMU_TEST_PORT ?? "5328";
const baseURL = "http://127.0.0.1:" + port;
export default defineConfig({
  testDir: "../frontend-web-ux/tests",
  testMatch: "**/*.e2e.ts",
  workers: 1,
  use: {
    baseURL,
    channel: "chrome",
    screenshot: "only-on-failure",
    // Gameplay tests start with a chosen nickname but no game save, cookie
    // or passport. The welcome tests opt out to exercise first visits.
    storageState: {
      cookies: [],
      origins: [
        { origin: baseURL, localStorage: [{ name: "siming.nickname.v1", value: "厦园同学" }] },
      ],
    },
  },
  webServer: {
    command: "bun run dev",
    cwd: fileURLToPath(new URL("../../", import.meta.url)),
    url: baseURL,
    env: {
      VITE_PORT: port,
      PORT: process.env.WORLD_XMU_TEST_API_PORT ?? "3138",
      WORLD_XMU_DATA_DIRECTORY: mkdtempSync(join(tmpdir(), "xmu-playwright-")),
    },
    reuseExistingServer: false,
  },
});
