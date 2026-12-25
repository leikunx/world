// Gate-facing strokes and counters from the editable Blender meshes.
// Front caps face +Z. Split off the edge vertices so the warm highlights
// on the sides do not turn into dark smudges on the letter faces.
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial } from "three";
import { flowerBanks } from "./beds";
import { profiles, mounts } from "../../../data/survey/plaza-letters.json";

export const messages = ["弘扬嘉庚精神", "奋进一流征程"] as const;

export function plazaLetters() {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const brass = [1, 0.55, 0.127],
    reveal = [0.566, 0.25, 0.044],
    bracket = [0.156, 0.098, 0.065];
  function vertex(x: number, y: number, z: number, colour: number[]) {
    positions.push(x, y, z);
    colors.push(...colour);
  }
  function rect(x: number, y: number, z: number, width: number, h: number, d: number) {
    const base = positions.length / 3;
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        for (const k of [-1, 1])
          vertex(x + (k * width) / 2, y + (t * h) / 2, z + (s * d) / 2, bracket);
    for (const i of [
      0, 2, 3, 0, 3, 1, 4, 5, 7, 4, 7, 6, 0, 1, 5, 0, 5, 4, 2, 6, 7, 2, 7, 3, 0, 4, 6, 0, 6, 2, 1,
      3, 7, 1, 7, 5,
    ])
      indices.push(base + i);
  }
  for (const [side, word] of messages.entries()) {
    const bank = flowerBanks[side]!;
    const z = bank.z - 0.285;
    for (const [i, letter] of Array.from(word).entries()) {
      const ch = letter as keyof typeof profiles;
      const { xy, tri, rim } = profiles[ch];
      const x = bank.x + (i - 2.5) * 1.417;
      const n = xy.length / 2;
      const point = (index: number, depth: number, c: number[]) =>
        vertex(
          x + (xy[index * 2]! - 50) * 0.0108,
          1.638 + (xy[index * 2 + 1]! - 50) * 0.0108,
          z + depth,
          c,
        );
      const start = positions.length / 3;
      for (let k = 0; k < n; k++) point(k, 0.089, brass);
      for (let k = 0; k < n; k++) point(k, -0.089, reveal);
      for (let j = 0; j < tri.length; j += 3) {
        const a = start + tri[j]!,
          b = start + tri[j + 1]!,
          c = start + tri[j + 2]!;
        indices.push(a, b, c, c + n, b + n, a + n);
      }
      for (let j = 0; j < rim.length; j += 2) {
        const a = rim[j]!,
          b = rim[j + 1]!,
          k = positions.length / 3;
        point(b, 0.089, reveal);
        point(a, 0.089, reveal);
        point(a, -0.089, reveal);
        point(b, -0.089, reveal);
        indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
      for (const u of mounts[ch]) {
        const end = ch === "一" ? 1.64 : 1.34;
        rect(x + (u - 50) * 0.0108, (end + 1.007) / 2, bank.z - 0.342, 0.042, end - 1.007, 0.046);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const letters = new Mesh(
    geometry,
    new MeshStandardMaterial({ vertexColors: true, metalness: 0.33, roughness: 0.39 }),
  );
  letters.castShadow = letters.receiveShadow = true;
  letters.name = messages.join(" ");
  return letters;
}
