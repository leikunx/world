import { expect, test } from "bun:test";
import { createApp } from "../index";

test("API identifies the campus and leaves static delivery to nginx", async () => {
  const app = await createApp(undefined);
  const get = (path: string) => app(new Request("http://localhost" + path));
  expect(await (await get("/api/health")).json()).toEqual({
    service: "world-ujs", status: "ok", campus: "ujs",
  });
  expect((await get("/api/version")).status).toBe(200);
  expect((await get("/")).status).toBe(404);
});

test("the overview references the original WebP under an immutable URL", async () => {
  const app = await createApp("dist/client");
  const get = (path: string) => app(new Request("http://localhost" + path));
  const html = await (await get("/")).text();
  const path = html.match(/src="(\/assets\/campus-[a-f0-9]{8}\.webp)"/)?.[1];
  expect(path).toBeDefined();
  const response = await get(path!);
  expect(response.headers.get("Cache-Control")).toContain("immutable");
  const source = Bun.file("source-code/frontend-web-ux/campus.webp");
  expect(await response.bytes()).toEqual(await source.bytes());
});
