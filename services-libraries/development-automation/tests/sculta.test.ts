import { expect, test } from "bun:test";
import { compileSculta } from "../src/sculta";

function model() {
  const shape = {
    watertight: true,
    consistent_winding: true,
    boundary_edges: 0,
    non_manifold_edges: 0,
    nan_verts: 0,
    degenerate_faces: 0,
    volume: 12,
    size: [2, 3, 4] as [number, number, number],
  };
  const result = {
    ok: true,
    boolean_approximate: false,
    text: "engine diagnostic",
    parts: { base: { ...shape, size: [6, 7, 8] as [number, number, number] }, roof: shape },
  };
  const events: unknown[] = [];
  const bytes = new Uint8Array([0, 7, 4, 1, 0]).subarray(1, 4);
  const session = {
    eval(code: string, options: object) {
      events.push(["eval", code, options]);
      return result;
    },
    exportSceneBytes(format: string) {
      events.push(["export", format]);
      return bytes;
    },
    free() {
      events.push("free");
      bytes.fill(0);
    },
  };
  function node(name: string, max: number[]) {
    const position = { getMax: () => max, getMin: () => [-1, 2, 1] };
    const primitive = { getAttribute: (key: string) => (key === "POSITION" ? position : null) };
    const mesh = { listPrimitives: () => [primitive] };
    return { getName: () => name, getMesh: (): typeof mesh | null => mesh };
  }
  const high = [1, 6, 4];
  const nodes = [node("roof", high), node("base", [5, 10, 8])];
  const io = {
    async readBinary(data: Uint8Array) {
      events.push(["decode", [...data]]);
      return { getRoot: () => ({ listNodes: () => nodes }) };
    },
  };
  class Reader {
    readBinary = io.readBinary;
  }
  const load = async () => {
    events.push("load");
    return {
      createSession() {
        events.push("session");
        return session;
      },
    };
  };
  const read = async () => {
    events.push("read");
    return "model";
  };
  return {
    compile: (source = read) => compileSculta(source, load, Reader),
    events,
    session,
    io,
    result,
    shape,
    high,
    nodes,
  };
}

test("compilation reads once in a session and keeps its own GLB after release", async () => {
  const m = model();
  expect(await m.compile()).toEqual({ bytes: new Uint8Array([7, 4, 1]), count: 2 });
  expect(m.events).toEqual([
    "load",
    "session",
    "read",
    ["eval", "model", { strict: true, unit: "m" }],
    ["export", "glb"],
    ["decode", [7, 4, 1]],
    "free",
  ]);
});

test("engine errors and approximate booleans stop before export", async () => {
  for (const change of [{ ok: false }, { boolean_approximate: true }]) {
    const m = model();
    Object.assign(m.result, change);
    await expect(m.compile()).rejects.toThrow("engine diagnostic");
    expect(m.events.slice(4)).toEqual(["free"]);
  }
});

test("every part must be a closed, consistently wound solid with positive volume", async () => {
  for (const change of [
    { watertight: false },
    { consistent_winding: false },
    { boundary_edges: 1 },
    { non_manifold_edges: 1 },
    { nan_verts: 1 },
    { degenerate_faces: 1 },
    { volume: 0 },
    { volume: -1 },
    { volume: NaN },
  ]) {
    const m = model();
    Object.assign(m.shape, change);
    await expect(m.compile()).rejects.toThrow("Invalid architectural solid roof");
    expect(m.events.slice(4)).toEqual(["free"]);
  }
});

test("scene node count must match the number of parts", async () => {
  for (const extra of [true, false]) {
    const m = model();
    if (extra) m.nodes.push(m.nodes[0]!);
    else m.nodes.pop();
    await expect(m.compile()).rejects.toThrow("Missing scene parts");
    expect(m.events.slice(6)).toEqual(["free"]);
  }
});

test("one valid node cannot stand in for a missing part of the same scene", async () => {
  const m = model();
  m.nodes[1] = m.nodes[0]!;
  await expect(m.compile()).rejects.toThrow("Duplicate GLB node roof");
  expect(m.events.slice(6)).toEqual(["free"]);
});

test("invalid solid measurements and counts fail before exporting", async () => {
  for (const change of [
    { volume: Infinity },
    { boundary_edges: NaN },
    { non_manifold_edges: NaN },
    { nan_verts: NaN },
    { degenerate_faces: NaN },
    ...[0, 1, 2].map((bad) => ({ size: [2, 3, 4].map((n, i) => (i === bad ? NaN : n)) })),
  ]) {
    const m = model();
    Object.assign(m.shape, change);
    await expect(m.compile()).rejects.toThrow("Invalid architectural solid roof");
    expect(m.events.slice(4)).toEqual(["free"]);
  }
});

test("an incomplete or nonfinite position bound fails on either side of every axis", async () => {
  for (const side of ["getMin", "getMax"] as const) {
    for (const index of [0, 1, 2]) {
      for (const value of [NaN, Infinity, -Infinity, undefined]) {
        const m = model();
        const attr = m.nodes[0]!.getMesh()!.listPrimitives()[0]!.getAttribute("POSITION")!;
        const bound = attr[side]();
        if (value === undefined) bound.splice(index);
        else bound[index] = value;
        attr[side] = () => bound;
        await expect(m.compile()).rejects.toThrow("Axis or scale mismatch roof");
        expect(m.events.slice(6)).toEqual(["free"]);
      }
    }
  }
});

test("nodes need a known name and positions on the first primitive", async () => {
  for (const missing of ["name", "mesh", "primitive", "position"]) {
    const m = model();
    const node = m.nodes[1]!;
    const mesh = node.getMesh()!;
    if (missing === "name") node.getName = () => "other";
    if (missing === "mesh") node.getMesh = () => null;
    if (missing === "primitive") mesh.listPrimitives = () => [];
    if (missing === "position") mesh.listPrimitives()[0]!.getAttribute = () => null;
    await expect(m.compile()).rejects.toThrow("Missing name or position on GLB node");
    expect(m.events.slice(6)).toEqual(["free"]);
  }
});

test("extents map Z up to Y up with a ten micrometre tolerance on each axis", async () => {
  for (let i = 0; i < 3; i++) {
    const inside = model();
    inside.high[i] = inside.high[i]! + 0.0000099;
    expect((await inside.compile()).count).toBe(2);
    for (const delta of [0.0000101, -0.0000101]) {
      const m = model();
      m.high[i] = m.high[i]! + delta;
      await expect(m.compile()).rejects.toThrow("Axis or scale mismatch roof");
      expect(m.events.slice(6)).toEqual(["free"]);
    }
  }
});

test("failures in reading, evaluating, exporting or decoding release the session once", async () => {
  for (const stage of ["read", "eval", "export", "decode"]) {
    const m = model();
    const failure = new Error(stage);
    const fail = (): never => {
      throw failure;
    };
    if (stage === "eval") m.session.eval = fail;
    if (stage === "export") m.session.exportSceneBytes = fail;
    if (stage === "decode") m.io.readBinary = async () => fail();
    await expect(m.compile(stage === "read" ? async () => fail() : undefined)).rejects.toBe(
      failure,
    );
    expect(m.events.at(-1)).toBe("free");
    expect(m.events.filter((e) => e === "free")).toHaveLength(1);
  }
});
