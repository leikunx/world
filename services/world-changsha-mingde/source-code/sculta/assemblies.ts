// Package a building for users who want to open it in Sculta independently.
// Reuse the original solid definitions, even for non-box profiles and Boolean
// cuts. Only the transformations and palette come from the web assembly.
import { NodeIO } from "@gltf-transform/core";
import { loadSculta } from "sculta-3d";
import { Euler, Matrix4, Vector3, Quaternion, MathUtils } from "three";
import { source } from "./compile";

export type Component = {
  shape: string;
  finish: string;
  zone?: string;
  color: string;
  matrix: number[];
};
const engine = loadSculta();
const xyz = (v: number[]) => "(" + v.map((n) => Number(n.toFixed(10))).join(",") + ")";
const axes = new Matrix4().makeRotationX(Math.PI / 2);
const inverse = axes.clone().invert();

function at(m: Matrix4) {
  // Column vectors. Sculta rotates around X, then Y, then Z in world space.
  const position = new Vector3(),
    q = new Quaternion(),
    scale = new Vector3();
  axes.clone().multiply(m).multiply(inverse).decompose(position, q, scale);
  const a = new Euler().setFromQuaternion(q, "ZYX");
  return {
    at: xyz(position.toArray()),
    rot: xyz([a.x, a.y, a.z].map(MathUtils.radToDeg)),
    scale: xyz(scale.toArray()),
  };
}

async function templates() {
  const library = new Map<string, string>();
  const session = (await engine).createSession();
  try {
    for (const key of ["architecture", "sports", "lakeside", "mingde"] as const) {
      const code = await Bun.file(source(key)).text();
      const result = session.eval(code, { strict: true, unit: "m" });
      if (!result.ok || result.boolean_approximate) throw Error(result.text);
      // Every kit solid has its own single-line definition. Match the centring
      // and dimension normalization in Library.load in all three Sculta axes.
      for (const [, name, expr] of code.matchAll(/^(\w+)\s*=\s*(.+)$/gm)) {
        const part = result.parts[name!];
        if (!part?.watertight || !part.size.every((n) => n > 0))
          throw Error("Invalid solid " + name);
        const center = part.bbox_min.map((n, i) => -n - part.size[i]! / 2);
        library.set(
          name!,
          expr + " | move" + xyz(center) + " | scale" + xyz(part.size.map((n) => 1 / n)),
        );
      }
    }
  } finally {
    session.free();
  }
  return library;
}
let kit: ReturnType<typeof templates> | undefined;

export async function assembly(id: string, components: Component[]) {
  const library = await (kit ??= templates());
  const lines = [
    "# Mingde High School / " +
      id +
      " / " +
      (id === "interiors" ? "ground-floor furnishings" : "exterior study") +
      ". Dimensions estimated, in metres.",
    ...(id === "campus" || id === "detailed" || id === "interiors"
      ? [
          "# X east, Y north, Z up. Map data (c) OpenStreetMap contributors, ODbL 1.0.",
          "# https://www.openstreetmap.org/copyright",
        ]
      : ["# Front faces -Y. Z up."]),
    "# Use sculta eval --strict --scene to export ALL instances.",
    "# This editable assembly includes the solid geometry and colours. The interactive",
    "# project supplies surface textures, signage and lighting.",
    'units("m")',
    "",
  ];
  const groups = new Map<string, Component[]>();
  const shapes = new Set<string>();
  for (const part of components) {
    const { shape, finish, color, matrix } = part;
    if (
      !library.has(shape) ||
      (part.zone !== undefined && !/^[a-zA-Z0-9]+$/.test(part.zone)) ||
      !/^[a-zA-Z0-9_]+$/.test(finish) ||
      !/^[0-9a-f]{6}$/.test(color) ||
      matrix.length !== 16 ||
      !matrix.every(Number.isFinite)
    )
      throw Error("Bad component " + shape);
    shapes.add(shape);
    const key = [part.zone, shape, finish, color].filter(Boolean).join("_");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(part);
  }
  for (const shape of shapes) lines.push("_" + shape + " = " + library.get(shape));
  const expected = new Map<string, number[]>();
  for (const [name, items] of groups) {
    const { shape, finish, color, zone } = items[0]!;
    const tint = color.match(/../g)!.map((s) => parseInt(s, 16) / 255);
    const roughness = finish === "glass" ? 0.24 : finish === "lacquer" ? 0.39 : 0.82;
    const rows = items.map(({ matrix }, i) => {
      expected.set(items.length === 1 ? name : name + "_" + i, matrix);
      return at(new Matrix4().fromArray(matrix));
    });
    lines.push(
      "",
      "_" +
        name +
        " = _" +
        shape +
        ' | mat("' +
        name +
        '",color=' +
        xyz(tint) +
        ",roughness=" +
        roughness +
        ")",
      "inst(_" + name + ",",
      "  at=[" + rows.map((r) => r.at).join(",") + "],",
      "  rot=[" + rows.map((r) => r.rot).join(",") + "],",
      "  scale=[" + rows.map((r) => r.scale).join(",") + "],",
      '  group="' + [id, zone, finish].filter(Boolean).join("/") + '",name="' + name + '")',
    );
  }
  const code = lines.join("\n") + "\n";
  const session = (await engine).createSession();
  try {
    const result = session.eval(code, { strict: true, unit: "m" });
    if (!result.ok || result.boolean_approximate) throw Error(result.text);
    const glb = session.exportSceneBytes("glb").slice();
    const doc = await new NodeIO().readBinary(glb);
    let maxError = 0;
    for (const node of doc.getRoot().listNodes()) {
      const mesh = node.getMesh();
      if (!mesh) continue;
      const original = expected.get(node.getName());
      if (!original) throw Error("Unexpected instance " + node.getName());
      expected.delete(node.getName());
      const matrix = node.getWorldMatrix();
      const pos = mesh.listPrimitives()[0]!.getAttribute("POSITION")!;
      const lo = pos.getMin([]),
        hi = pos.getMax([]);
      const error = Math.max(
        ...matrix.map((n, i) => Math.abs(n - original[i]!)),
        ...lo.map((n) => Math.abs(n + 0.5)),
        ...hi.map((n) => Math.abs(n - 0.5)),
      );
      if (!(error < 1e-4)) throw Error("Sculta transform mismatch " + node.getName() + " " + error);
      maxError = Math.max(maxError, error);
    }
    if (expected.size || !components.length) throw Error("Incomplete assembly " + id);
    return { code, glb, maxError };
  } finally {
    session.free();
  }
}
