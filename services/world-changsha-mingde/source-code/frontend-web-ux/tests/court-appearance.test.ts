import { expect, test } from "bun:test";
import { Matrix4, MeshBasicMaterial, Vector3 } from "three";
import { basketballCourts } from "../src/basketball-court";
import { courtTop, practice, rim, ringHeight } from "../src/basketball-plan";
import { courtColumns, courtRows } from "../src/field-plan";
import { basketball } from "../src/fixtures";
import { revisedGround } from "../src/edition";
import { Builder, type Library } from "../src/kit";
import { allowed } from "../src/navigation";

function buildCourt(low: boolean) {
  const materials = Object.fromEntries(
    ["plain", "clear", "mark"].map((name) => [name, new MeshBasicMaterial({ name })]),
  );
  const builder = new Builder({ materials } as unknown as Library, low);
  const markings: { arcs: number[][]; moves: number[][]; lines: number[][]; labels: string[] }[] =
    [];
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement() {
        const strokes = {
          arcs: [] as number[][],
          moves: [] as number[][],
          lines: [] as number[][],
          labels: [] as string[],
        };
        markings.push(strokes);
        const context = new Proxy(
          {
            arc: (...coords: number[]) => strokes.arcs.push(coords),
            moveTo: (...coords: number[]) => strokes.moves.push(coords),
            lineTo: (...coords: number[]) => strokes.lines.push(coords),
            fillText: (label: string) => strokes.labels.push(label),
            getImageData: () => ({ data: new Uint8ClampedArray(0) }),
          },
          {
            get: (target, key) => Reflect.get(target, key) ?? (() => {}),
          },
        );
        return { getContext: () => context };
      },
    },
  });
  try {
    basketballCourts(builder);
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  const parts = [...builder.items.values()].flatMap((item) =>
    item.matrices.map((matrix, i) => ({
      shape: item.shape,
      matrix,
      colour: item.colors[i]!.getHex(),
      material: item.mat,
    })),
  );
  return { parts, markings, materials };
}

function courtLocal(point: Vector3) {
  const [x, z, yaw] = basketball;
  return point.sub(new Vector3(x, 0, z)).applyAxisAngle(new Vector3(0, 1, 0), -yaw);
}

function centre(matrix: Matrix4) {
  return courtLocal(new Vector3().setFromMatrixPosition(matrix));
}

test("current shared bases and cross stays leave every rim and the practice animation at the gameplay anchors", () => {
  for (const low of [true, false]) {
    const { parts, markings, materials } = buildCourt(low);
    const centrePaint = markings[0]!;
    expect(
      centrePaint.arcs.some(([x, z, radius]) => x === 0 && z === 0 && radius === 1.8),
    ).toBeTrue();
    expect(centrePaint.moves).toContainEqual([-7.5, 0]);
    expect(centrePaint.lines).toContainEqual([7.5, 0]);
    expect(centrePaint.labels).toEqual(revisedGround ? [] : ["明 德", "明 德"]);

    const caps = parts.filter((part) => part.shape === "gableSlope");
    const stays = parts.filter((part) => part.colour === 0x6da992).map((part) => part.matrix);
    const hoops = parts.filter((part) => part.shape === "hoop");
    const movingNet = parts.filter(
      (part) => part.material.name === "mark" && part.material !== materials.mark,
    );
    expect(caps).toHaveLength(revisedGround ? 24 : 0);
    expect(stays).toHaveLength(revisedGround ? 12 : 0);
    expect(hoops).toHaveLength(16);
    expect(movingNet).toHaveLength(low ? 48 : 72);
    expect(caps.every((part) => part.material === materials.plain)).toBeTrue();

    for (const x of courtColumns) {
      for (const z of courtRows) {
        for (const side of [-1, 1]) {
          const hoop = hoops.find((part) => {
            const p = centre(part.matrix);
            return Math.abs(p.x - x) < 1e-8 && Math.abs(p.z - (z + side * rim)) < 1e-8;
          })!;
          expect(hoop).toBeDefined();
          expect(centre(hoop.matrix).y + 0.013).toBeCloseTo(courtTop + ringHeight, 8);
          const p = new Vector3().setFromMatrixPosition(hoop.matrix);
          expect(allowed(p.x, p.z)).toBeTrue();
        }
      }
      for (const joint of [-32, 0, 32]) {
        const pair = stays.filter((matrix) => {
          const at = centre(matrix);
          return Math.abs(at.x - x) < 0.1 && Math.abs(at.z - joint) < 0.1;
        });
        expect(pair).toHaveLength(revisedGround ? 2 : 0);
        for (const matrix of pair) {
          const bottom = courtLocal(new Vector3(0, -0.5, 0).applyMatrix4(matrix));
          const top = courtLocal(new Vector3(0, 0.5, 0).applyMatrix4(matrix));
          expect((bottom.z - joint) * (top.z - joint)).toBeLessThan(-0.39);
          expect(bottom.y).toBeCloseTo(courtTop + 0.53, 8);
          expect(top.y).toBeCloseTo(2.6, 8);
        }
      }
    }
    for (const strand of movingNet) {
      const at = centre(strand.matrix);
      expect(Math.hypot(at.x - practice.x, at.z - practice.z)).toBeLessThan(0.25);
    }
  }
});
