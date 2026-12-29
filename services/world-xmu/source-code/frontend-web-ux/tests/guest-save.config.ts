// Run the strict two-page reproductions against an isolated local checkout.
// Reuse the service's test-only Chrome profile, loopback server and disposable data.
import { defineConfig } from "@playwright/test";
import config from "../../development-automation/playwright.config";

export default defineConfig({
  ...config,
  testDir: ".",
  testMatch: ["guest-save.repro.ts", "guest-solo.e2e.ts"],
  use: { ...config.use, screenshot: "off", trace: "off", video: "off" },
});
