import { expect, test } from "bun:test";
import { campuses, destination, type Campus } from "../src/destinations";
import inventory from "../../../nginx-routing/production.json";

test("each XMU campus has only its own published walk, white model and sandbox addresses", () => {
  const names = Object.keys(campuses) as Campus[];
  expect(names.map((id) => campuses[id].site).sort()).toEqual(
    Object.keys(inventory.services)
      .filter((id) => /^world-xmu(?:-|$)/.test(id))
      .sort(),
  );
  for (const id of names) {
    const site = campuses[id].site as keyof typeof inventory.services;
    const origin = "https://" + inventory.services[site].hostname;
    expect(destination(id, "walk")).toBe(origin + "/");
    expect(destination(id, "whitebox")).toBe(
      origin + (id === "xiangan" ? "/sky_view" : "/sky-view"),
    );
    expect(destination(id, "sandbox")).toBe(
      origin + (id === "xiangan" ? "/sky_view?mode=sandsandbox" : "/sky-view?mode=sandbox"),
    );
  }
});
