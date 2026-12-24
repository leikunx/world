import { expect, test } from "bun:test";
import { join } from "node:path";
import { buildPlan, root } from "../inventory";

// Each receiver installs just its own site. Compare every self-contained relay
// with the deployed Siming rules to catch missing or divergent privacy guards.
const read = (host: string) =>
  Bun.file(join(root, "nginx-routing/nginx/sites-available", host)).text();
const siming = await read("world-xmu.leikunx.com");
const maps = siming.slice(
  siming.indexOf('map "$request_method:$uri" $xmu_metrics_method'),
  siming.indexOf("server {"),
);
const relay = siming.match(/    location ~ \^\/_telemetry\/[^]*?\n    \}/)![0];

for (const service of buildPlan()) {
  test(service.name + " keeps page views independent of API, assets and saves", async () => {
    const site = await read(service.hostname);
    if (service.name === "world-ujs") {
      // Registered for zero traffic. The static overview has no production deployment.
      expect(site).not.toContain("_telemetry");
      return;
    }
    const prefix = /map \$uri \$(\w+)_cache/.exec(site)![1]!;
    const normalize = (s: string) => s.replaceAll("$xmu_metrics", "$" + prefix + "_metrics");
    expect(site).toContain(normalize(maps).replace("world-xmu.leikunx.com", service.hostname));
    const expected =
      service.name === "world-xmu"
        ? relay
        : relay.replace(
            "proxy_set_header Host analytics.leikunx.com;",
            "proxy_set_header Host analytics.leikunx.com;\n        proxy_set_header X-Telemetry-Host $host;",
          );
    expect(site).toContain(normalize(expected));
    expect(site.match(/proxy_pass https:\/\//g)).toHaveLength(1);
    expect(site).toContain('~^/(api|_telemetry)/ "";');
    expect(site.slice(0, site.indexOf("listen 443"))).not.toContain("proxy_pass https://");
    if (service.name !== "world-xmu") {
      const pkg = await Bun.file(join(service.directory, "package.json")).json();
      expect(pkg.dependencies["@libraries/telemetry"]).toBe(
        "file:../../services-libraries/telemetry",
      );
    }
  });
}
