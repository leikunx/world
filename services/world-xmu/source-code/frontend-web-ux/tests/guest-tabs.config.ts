// Run the timing-sensitive reproduction separately. No personal browser, trace, saved page or screenshot.
import { defineConfig } from "@playwright/test";
import config from "../../development-automation/playwright.config";

export default defineConfig({
  ...config,
  testDir: ".",
  testMatch: "guest-tabs.repro.ts",
  use: { ...config.use, screenshot: "off", trace: "off", video: "off" },
});
