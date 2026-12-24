import { expect, test } from "bun:test";
import { join } from "node:path";
import { buildPlan, root } from "../inventory";

test("the Mingde campus serves both aerial views, split drawings and models on its own host", async () => {
  const [service] = buildPlan("world-changsha-mingde");
  expect(service).toMatchObject({
    hostname: "world-changsha-mingde.leikunx.com",
    port: 3028,
    originVariable: "WORLD_CHANGSHA_MINGDE_ORIGIN",
    mode: "api",
    staticRoot: "/srv/world/services/world-changsha-mingde/dist/client",
    data: "/var/lib/world-changsha-mingde",
    health: "/api/health",
    unit: "world-changsha-mingde.service",
  });
  const site = await Bun.file(
    join(root, "nginx-routing/nginx/sites-enabled", service.hostname),
  ).text();
  expect(site).toContain("root " + service.staticRoot + ";");
  expect(site).toContain("location = /campus { try_files /index.html =404; }");
  expect(site).toContain("location = /sky-view { try_files /index.html =404; }");
  expect(site).toContain("location = /sky_view { try_files /index.html =404; }");
  expect(site).toContain("location = /white.html { try_files $uri =404; }");
  for (const ext of ["js", "css"]) {
    const hashed = "^/assets/[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\\." + ext + "$";
    expect(site).toContain('location ~ "' + hashed + '"');
    expect(site).toContain("try_files $uri$mingde_suffix $uri @mingde_prior_" + ext + ";");
    expect(site).toContain("location @mingde_prior_" + ext + " {");
  }
  const kit = String.raw`^/assets/(architecture|mingde|sports|lakeside)-[A-Za-z0-9_-]{8}\.glb$`;
  expect(site).toContain('location ~ "' + kit + '"');
  expect(site).toContain("try_files $uri$mingde_suffix $uri @mingde_prior_glb;");
  expect(site).toContain("location @mingde_prior_glb {");
  const match = new RegExp(kit);
  for (const stem of ["architecture", "mingde", "sports", "lakeside"]) {
    expect(match.test("/assets/" + stem + "-a0B_c-1x.glb")).toBe(true);
  }
  for (const name of [
    "other-abcdefgh.glb",
    "mingde.glb",
    "mingde-12345678.glb.br",
    "mingde-1.glb",
  ]) {
    expect(match.test("/assets/" + name)).toBe(false);
  }
  const plate = String.raw`^/assets/ortho-(gate|clock|library|gym)-[0-9]+-[A-Za-z0-9_-]{8}\.bin$`;
  expect(site).toContain('location ~ "' + plate + '"');
  expect(site.indexOf(plate)).toBeLessThan(site.indexOf(String.raw`[\w.-]+\.bin$`));
  expect(site).toContain("try_files $uri$mingde_suffix $uri @mingde_prior_projection;");
  expect(site).toContain("location @mingde_prior_projection {");
  const projection = new RegExp(plate);
  for (const id of ["gate", "clock", "library", "gym"]) {
    expect(projection.test("/assets/ortho-" + id + "-0-a0B_c-1x.bin")).toBe(true);
  }
  for (const name of [
    "ortho-gym-0-12345678.bin.br",
    "ortho-gym-0-1234567.bin",
    "ortho-random-1-12345678.bin",
    "gym-2-12345678.bin",
    "ortho-library-12345678.bin",
    "egret-0-12345678.bin",
  ]) {
    expect(projection.test("/assets/" + name)).toBe(false);
  }
  const prior = "root /srv/world/services/world-changsha-mingde-previous/dist/client;";
  expect(site.split(prior)).toHaveLength(5);
  expect(site.match(/@mingde_prior_/g)).toHaveLength(8);
  expect(site).toContain("map-data\\.json");
  expect(site).toContain("default_type model/gltf-binary;");
  expect(site).toContain("default_type application/octet-stream;");
  expect(site).toContain("add_header Content-Encoding $mingde_encoding;");
  expect(site).toContain("add_header Cache-Control $mingde_cache;");
  expect(site).toContain("add_header Vary $mingde_vary;");
  expect(site).toContain("location ^~ /api/");
  expect(site.match(/proxy_pass /g)).toHaveLength(2);
  expect(site).toContain("location / { return 404; }");
});
