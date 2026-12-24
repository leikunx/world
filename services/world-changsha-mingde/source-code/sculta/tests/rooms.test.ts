import { expect, test } from "bun:test";
import { roomGroups, verifyRooms } from "../rooms";

const nodes = roomGroups.map((room) => room + "_block_plain_663322");
const manifest = {
  instances: nodes.length,
  maxTransformError: 0.000004,
  layers: Object.fromEntries(roomGroups.map((room) => [room, 1])),
};

test("the furnishing layer accounts for the gym, two galleries, two halls and four residences", () => {
  expect(nodes).toHaveLength(9);
  verifyRooms(manifest, nodes);
  expect(() => verifyRooms({ ...manifest, maxTransformError: 0.002 }, nodes)).toThrow();
  expect(() =>
    verifyRooms({ ...manifest, layers: { ...manifest.layers, sizhen: 2 } }, nodes),
  ).toThrow();
  expect(() =>
    verifyRooms(
      manifest,
      nodes.map((name) => "other_" + name),
    ),
  ).toThrow();
});

test("dropping a building from the layer and the manifest fails even when totals match", () => {
  for (const group of roomGroups) {
    const rest = nodes.filter((name) => !name.startsWith(group + "_"));
    const layers = { ...manifest.layers };
    delete layers[group];
    expect(() => verifyRooms({ ...manifest, instances: rest.length, layers }, rest)).toThrow();
  }
});
