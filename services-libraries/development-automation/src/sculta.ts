import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

type Solid = {
  watertight: boolean;
  consistent_winding: boolean;
  boundary_edges: number;
  non_manifold_edges: number;
  nan_verts: number;
  degenerate_faces: number;
  volume: number;
  size: [number, number, number];
};

type Session = {
  eval(
    source: string,
    options: { strict: true; unit: "m" },
  ): {
    ok: boolean;
    boolean_approximate: boolean;
    text: string;
    parts: Record<string, Solid>;
  };
  exportSceneBytes(format: "glb"): Uint8Array;
  free(): void;
};

type Position = {
  getMin(target: number[]): number[];
  getMax(target: number[]): number[];
};
type Primitive = { getAttribute(name: "POSITION"): Position | null };
type SceneNode = {
  getName(): string;
  getMesh(): { listPrimitives(): Primitive[] } | null;
};
type Reader = {
  readBinary(bytes: Uint8Array<ArrayBuffer>): Promise<{ getRoot(): { listNodes(): SceneNode[] } }>;
};

// Use the service's compiler and reader. Only the exported bytes outlive this session.
export async function compileSculta(
  read: () => Promise<string>,
  loadSculta: () => Promise<{ createSession(): Session }>,
  NodeIO: new () => Reader,
) {
  const engine = await loadSculta();
  const session = engine.createSession();
  try {
    const result = session.eval(await read(), { strict: true, unit: "m" });
    if (!result.ok || result.boolean_approximate) throw new Error(result.text);
    for (const [id, shape] of Object.entries(result.parts)) {
      if (
        !shape.watertight ||
        !shape.consistent_winding ||
        shape.boundary_edges ||
        shape.non_manifold_edges ||
        shape.nan_verts ||
        shape.degenerate_faces ||
        !(shape.volume > 0)
      )
        throw new Error("Invalid architectural solid " + id);
    }
    const bytes = session.exportSceneBytes("glb").slice();
    const doc = await new NodeIO().readBinary(bytes);
    const meshes = doc.getRoot().listNodes();
    if (meshes.length !== Object.keys(result.parts).length) throw new Error("Missing scene parts");
    for (const node of meshes) {
      const solid = result.parts[node.getName()];
      const attr = node.getMesh()?.listPrimitives()[0]?.getAttribute("POSITION");
      if (!attr || !solid) throw new Error("Missing name or position on GLB node");
      const high = attr.getMax([]),
        low = attr.getMin([]);
      const [width, depth, height] = solid.size;
      // Sculta-Pipe is Z-up. Exported glTF is Y-up with the original pivot.
      if ([width, height, depth].some((v, i) => Math.abs(high[i]! - low[i]! - v) > 0.00001))
        throw new Error("Axis or scale mismatch " + node.getName());
    }
    return { bytes, count: meshes.length };
  } finally {
    session.free();
  }
}

/** Stage each checked GLB beside the destination so the final rename stays on one filesystem. */
export async function writeScultaModel(target: string, bytes: Uint8Array) {
  const dir = dirname(target);
  await mkdir(dir, { recursive: true });
  const stage = await mkdtemp(join(dir, ".sculta-"));
  const file = join(stage, "scene.glb");
  const clean = () => rm(stage, { recursive: true, force: true });
  try {
    await writeFile(file, bytes);
    await rename(file, target);
  } catch (error) {
    // Preserve the write or rename error if the directory also becomes inaccessible.
    await clean().catch(() => {});
    throw error;
  }
  await clean();
}
