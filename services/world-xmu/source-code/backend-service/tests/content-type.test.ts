import { expect, test } from "bun:test";
import { createApp } from "../app";

const state = {
  version: 1 as const,
  player: { x: 0, z: 0, yaw: 0 },
  car: { x: 0, z: 0, yaw: 0 },
  driving: false,
  view: 0,
  pitch: 0,
  visited: [],
};

test("save accepts a case-insensitive JSON media type with optional whitespace", async () => {
  const store = {
    load: () => ({ revision: 0, state: null }),
    save: () => true,
  };
  const app = createApp(store as never);
  const initial = await app(new Request("http://localhost/api/save"));
  const cookie = initial.headers.get("set-cookie")!.split(";", 1)[0]!;

  const response = await app(
    new Request("http://localhost/api/save", {
      method: "PUT",
      headers: { cookie, "content-type": "Application/JSON ; charset=utf-8" },
      body: JSON.stringify({ revision: 0, state }),
    }),
  );

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ revision: 1 });
});
