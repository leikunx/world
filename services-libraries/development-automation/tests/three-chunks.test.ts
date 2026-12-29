import { expect, test } from "bun:test";
import { threeChunks } from "../src/three-chunks";

const src = "/project/node_modules/three/src/";
const a = src + "A.js",
  b = src + "B.js",
  c = src + "C.js",
  d = src + "D.js";
const other = "/project/node_modules/three/examples/E.js";

function node(code: string | null, importedIds: string[] = [], isIncluded = true) {
  return { code, importedIds, isIncluded };
}
function graph(entries: Record<string, ReturnType<typeof node>>) {
  let scans = 0;
  return {
    getModuleIds() {
      scans++;
      return Object.keys(entries).values();
    },
    getModuleInfo: (id: string) => entries[id] ?? null,
    scans: () => scans,
  };
}
function source(bytes: number) {
  // Bun 1.4.2 emits an 18-byte export around the literal.
  const code = 'export default "' + "a".repeat(bytes - 18) + '";';
  const transpiler = new Bun.Transpiler({ loader: "js", minifyWhitespace: true });
  expect(Buffer.byteLength(transpiler.transformSync(code))).toBe(bytes);
  return code;
}

test("a dependency goes first and a cycle crossing the budget stays intact", () => {
  const modules = graph({
    [d]: node(null, [], false),
    [a]: node(source(52000), [b, c, other, d]),
    [c]: node(source(40000), [b]),
    [b]: node(source(53000), [c]),
    [other]: node(""),
  });
  const chunk = threeChunks();
  expect([a, b, c, d, other].map((id) => chunk(id, modules))).toEqual([
    "engine-2",
    "engine-1",
    "engine-1",
    undefined,
    undefined,
  ]);
  expect(modules.scans()).toBe(1);
});

test("the 91000-byte estimate includes 90 per module and splits only above it", () => {
  for (const delta of [0, 1]) {
    const modules = graph({ [b]: node(source(45820 + delta)), [a]: node(source(45000)) });
    const chunk = threeChunks();
    expect(chunk(b, modules)).toBe(delta ? "engine-2" : "engine-1");
    expect(chunk(a, modules)).toBe("engine-1");
  }
});

test("count UTF-8 bytes and leave dynamic edges out of the static graph", () => {
  const importer = { ...node(source(90800)), dynamicallyImportedIds: [b] };
  const modules = graph({ [a]: importer, [b]: node('export default "三";') });
  const chunk = threeChunks();
  // 90,800 + 21 + 2 × 90 = 91,001. Counting UTF-16 units would fit.
  expect(chunk(a, modules)).toBe("engine-1");
  expect(chunk(b, modules)).toBe("engine-2");
});

test("static traversal skips absent modules and treats null code as empty", () => {
  const modules = graph({ [b]: node(null, [d, b]), [a]: node(source(90820), [b]) });
  const chunk = threeChunks();
  expect(chunk(a, modules)).toBe("engine-1");
  expect(chunk(b, modules)).toBe("engine-1");
  expect(chunk(c, modules)).toBeUndefined();
  expect(threeChunks()(b, graph({ [a]: node("") }))).toBeUndefined();
});

test("an initially empty graph can supply included engine sources later", () => {
  const chunk = threeChunks();
  expect(chunk(a, graph({}))).toBeUndefined();
  expect(chunk(a, graph({ [a]: node("") }))).toBe("engine-1");
});

test("custom estimates split only above the target and retain the requested prefix", () => {
  for (const delta of [0, 1]) {
    const modules = graph({ [b]: node(source(47370 + delta)), [a]: node(source(50000)) });
    const chunk = threeChunks({ prefix: "three-", targetBytes: 97_500, moduleOverhead: 65 });
    expect(chunk(b, modules)).toBe(delta ? "three-2" : "three-1");
    expect(chunk(a, modules)).toBe("three-1");
  }
});

test("an adapter may treat even an empty first graph as final", () => {
  const chunk = threeChunks({ cacheEmpty: true });
  const modules = graph({ [a]: node("", [], false) });
  expect(chunk(a, modules)).toBeUndefined();
  expect(chunk(other, modules)).toBeUndefined();
  expect(modules.scans()).toBe(1);
  expect(chunk(a, graph({ [a]: node("") }))).toBeUndefined();
});

test("separate cycles keep the lower dependency before both consumers", () => {
  const modules = graph({
    [a]: node(source(48000), [b, d]),
    [b]: node(source(48000), [a, c]),
    [c]: node(source(48000), [d]),
    [d]: node(source(48000), [c]),
  });
  const chunk = threeChunks({ prefix: "three-", targetBytes: 97_500, moduleOverhead: 65 });
  expect([a, b, c, d].map((id) => chunk(id, modules))).toEqual([
    "three-2",
    "three-2",
    "three-1",
    "three-1",
  ]);
});

test("excluded sources do not contribute bytes or pull dependencies into a component", () => {
  const modules = graph({
    [a]: node(source(45000), [b]),
    [b]: node(source(82000), [c]),
    [c]: node(source(45000), [a]),
    [other]: node(""),
  });
  const visited: string[] = [];
  const chunk = threeChunks({
    exclude: (id) => {
      visited.push(id);
      return id === b;
    },
  });
  expect([a, b, c, other].map((id) => chunk(id, modules))).toEqual([
    "engine-1",
    undefined,
    "engine-1",
    undefined,
  ]);
  expect(visited).toEqual([a, b, c]);
  // Another build without the exclusion still sees a complete cycle.
  expect(threeChunks()(b, modules)).toBe("engine-1");
});
