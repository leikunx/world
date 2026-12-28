import { test, expect } from "bun:test";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { Box3, Ray, PerspectiveCamera, Vector3, Matrix4 } from "three";
import { allowed, readSave, initial, surface, move, landOrFly } from "../src/navigation";
import { Builder, type Library } from "../src/kit";
import { furnishShuren, tablets } from "../src/sizhen";
import { shurenCanopy, shurenDeck } from "../src/shuren-shell";
import { earlyBend, laterBend, originalPlan, revisedGround } from "../src/edition";
import reference from "../../../test/实景增补/S32-明德树人.json";
import wide from "../../../test/实景增补/S32-门廊全幅.json";
import section from "../../../test/实景增补/S32-通行断面.json";
import views from "../../../test/实景增补/场景验收.json";

function wideView() {
  const [, x, z, yaw, pitch] = wide.视角 as [string, number, number, number, number];
  const [w, h] = wide.尺寸 as [number, number];
  const c = new PerspectiveCamera(47.5, w / h, 0.12, 1070);
  c.position.set(x, surface(x, z) + 1.7, z);
  c.rotation.set((pitch * Math.PI) / 180, (-yaw * Math.PI) / 180, 0, "YXZ");
  c.updateMatrixWorld();
  return { c, x, w, h };
}

function assembly(compact: boolean) {
  const materials = Object.fromEntries(
    [
      "plain",
      "brick",
      "clear",
      "glass",
      "stone",
      "lantern",
      "bronze",
      "lacquer",
      "leaves",
      "shadow",
      "paving",
    ].map((name, id) => [name, { id, name }]),
  );
  const b = new Builder({ materials } as unknown as Library, compact);
  shurenDeck(b);
  shurenCanopy(b);
  const read = furnishShuren(b, tablets);
  const elements = Array.from(b.items.values()).flatMap((o) =>
    o.matrices.map((m) => ({ name: o.shape, m })),
  );
  return { read, elements };
}

test("two explicit floor sections, one locked alignment, all old heights recoverable", () => {
  const hash = createHash("sha256")
    .update(readFileSync(join(import.meta.dir, "../../../test/实景增补/S32-通行断面.json")))
    .digest("hex");
  expect(hash).toBe("a6e28fda81ade427aa385da7326fe2e2ef2165727bd4263a6c4fc5bc265b0a99");
  for (const [x, z, y] of section.实景版路点)
    expect(surface(x!, z!)).toBeCloseTo(originalPlan ? 0.35 : revisedGround ? 0.585 : y!, 5);
});

// Keep every S32 image-space check against the retired four-plaque assembly.
// That photographed beam was subsequently located inside the clock arch.
// Current entrances have dedicated sizhen-front and clock-porch regressions.
if (laterBend) {
  for (const date of ["memory", "2012"])
    test(
      "the original S32 assembly keeps its plaque, lamp and pendant alignment in " + date,
      () => {
        const child = Bun.spawnSync(
          [
            process.execPath,
            "test",
            "--preload",
            join(import.meta.dir, "dataset/memory.mjs"),
            join(import.meta.dir, "shuren.test.ts"),
            join(import.meta.dir, "shuren-hangers.test.ts"),
          ],
          { env: { ...process.env, MINGDE_EDITION: date } },
        );
        const result = child.stdout.toString() + child.stderr.toString();
        expect(child.exitCode, result).toBe(0);
        expect(result).toContain("S32 physical plaque placement");
        expect(result).toContain("the north entrance has two pierced cloud hangers");
        expect(result).toContain("S32 each lifted cabinet");
        expect(result).toContain("11 pass");
      },
    );
}

if (earlyBend) {
  for (const compact of [false, true])
    test(
      "S32 physical plaque placement, riser profile and headroom " +
        (compact ? "mobile" : "desktop"),
      () => {
        const { read, elements } = assembly(compact);
        const d = views.场景.find((s) => s.编号 === "S32")!;
        const [x, z, yaw, pitch] = d.视角[0]!.站位及朝向 as [number, number, number, number];
        const c = new PerspectiveCamera(57, 1, 0.12, 1070);
        c.position.set(x, surface(x, z) + 1.7, z);
        c.rotation.set((pitch * Math.PI) / 180, (-yaw * Math.PI) / 180, 0, "YXZ");
        c.updateMatrixWorld();
        const project = (v: Vector3) => {
          v.project(c);
          return [(v.x + 1) * 320, (1 - v.y) * 320] as const;
        };
        const plaques = elements.filter(
          ({ name, m }) =>
            name === "block" && Math.abs(m.elements[5] - 0.676) < 0.0001 && m.elements[14] < -1,
        );
        expect(plaques).toHaveLength(4);
        for (const [i, { m }] of plaques.entries()) {
          const [u, v] = project(new Vector3().setFromMatrixPosition(m));
          const [a, b] = reference.题字.牌心约[i]!;
          expect(Math.hypot(u - a!, v - b!)).toBeLessThan(20);
        }
        // N shows four lights recessed between the lip of the front
        // beam and the first shadowed cross beam. Project the returned
        // edges, not a guessed height or a colour from one GPU.
        const beams = elements.filter(
          ({ name, m }) =>
            name === "block" &&
            m.elements[14] < -0.5 &&
            m.elements[13] > 3.98 &&
            m.elements[13] < 4.03 &&
            m.elements[10] > 0.7,
        );
        expect(beams).toHaveLength(1);
        const lip = beams[0]!.m;
        const behind = new Vector3(0, -0.5, 0.5).applyMatrix4(lip);
        const vLip = project(behind.clone())[1];
        expect(Math.abs(vLip - reference.横梁[2]!)).toBeLessThan(12);
        // N clips both ends. The independent full-width view L19 shows
        // the return stopping inside the two pendants, not spanning the wings.
        for (const s of [-0.5, 0.5]) {
          const [u] = project(new Vector3(s, -0.5, 0.5).applyMatrix4(lip));
          expect(s > 0 ? u : 640 - u).toBeLessThan(0);
        }
        const { c: far, w } = wideView();
        // The pale lip runs between approximately x=114 and x=660.
        // Check its ends on the whole image without aligning letters individually.
        for (const [side, limit] of [
          [0.5, 114],
          [-0.5, 660],
        ] as const) {
          const point = new Vector3(side, -0.5, -0.5).applyMatrix4(lip).project(far);
          expect(Math.abs(((point.x + 1) * w) / 2 - limit)).toBeLessThan(23);
        }
        const lamps = elements.filter(
          ({ name, m }) =>
            name === "block" &&
            m.elements[13] > 3.94 &&
            m.elements[13] < 3.96 &&
            m.elements[10] > 0.27 &&
            m.elements[10] < 0.4,
        );
        expect(lamps).toHaveLength(4);
        for (const { m } of lamps) {
          const [u, v] = project(new Vector3().setFromMatrixPosition(m));
          expect(u).toBeGreaterThan(0);
          expect(u).toBeLessThan(640);
          expect(v).toBeGreaterThan(vLip);
          expect(v).toBeLessThan(reference.横梁[3]!);
          expect(m.elements[14] - m.elements[10] / 2).toBeGreaterThan(behind.z);
        }
        // Five verticals and a transom form the eight upper and lower
        // lights of the window. Check their full projected envelope.
        const bars = elements.filter(
          ({ name, m }) =>
            name === "block" &&
            Math.abs(m.elements[12] - 105.24) < 0.14 &&
            m.elements[14] > 2 &&
            m.elements[14] < 5 &&
            m.elements[5] > 2 &&
            m.elements[10] > 0.01 &&
            m.elements[10] < 0.12,
        );
        expect(bars).toHaveLength(5);
        const rows = elements.filter(
          ({ name, m }) =>
            name === "block" &&
            Math.abs(m.elements[12] - 105.24) < 0.14 &&
            m.elements[13] > 2 &&
            m.elements[13] < 5 &&
            m.elements[5] < 0.08 &&
            m.elements[0] < 0.2 &&
            m.elements[10] > 2.6,
        );
        expect(rows).toHaveLength(3);
        const corners = bars.flatMap(({ m }) =>
          [-0.5, 0.5].map((y) => project(new Vector3(0, y, 0).applyMatrix4(m))),
        );
        const us = corners.map((p) => p[0]),
          vs = corners.map((p) => p[1]);
        for (const [i, edge] of [
          Math.min(...us),
          Math.min(...vs),
          Math.max(...us),
          Math.max(...vs),
        ].entries()) {
          expect(Math.abs(edge - reference.右窗[i]!)).toBeLessThan(18);
        }
        const steps = section.北阶;
        // The ground meets the first riser at its foot. The next eight
        // horizontal lines in the photo are the *front* edges of the treads.
        // Read them from the eight built stair blocks, so a shifted model fails.
        const treads = elements
          .filter(
            ({ name, m }) =>
              name === "block" &&
              Math.abs(m.elements[0] - 11.34) < 0.0001 &&
              m.elements[14] > -2.2 &&
              m.elements[14] < 1.15,
          )
          .sort((a, b) => a.m.elements[14] - b.m.elements[14]);
        expect(treads).toHaveLength(steps.级数);
        const boundaries = [
          [steps.前坪, steps.首边],
          ...treads.map(({ m }, i) => {
            const front = m.elements[14]! - m.elements[10]! / 2;
            const top = m.elements[13]! + m.elements[5]! / 2;
            expect(front).toBeCloseTo(steps.首边 + i * steps.踏宽, 5);
            expect(top).toBeCloseTo(steps.前坪 + (i + 1) * steps.级高, 2);
            return [top, front];
          }),
        ];
        expect(boundaries.length).toBe(reference.阶沿纵像素约.length);
        for (const [i, [y, edge]] of boundaries.entries()) {
          const [, v] = project(new Vector3(x, y, edge));
          expect(Math.abs(reference.阶沿纵像素约[steps.级数 - i]! - v)).toBeLessThan(16);
        }
        const inverse = elements.map(({ m }) => new Matrix4().copy(m).invert());
        const p = new Vector3();
        for (const s of d.视角) {
          const [u, v] = s.站位及朝向 as [number, number];
          expect(allowed(u, v), s.编号).toBeTrue();
          p.set(u, surface(u, v) + 1.7, v);
          expect(
            inverse.some((m) => {
              const a = p.clone().applyMatrix4(m);
              return Math.max(Math.abs(a.x), Math.abs(a.y), Math.abs(a.z)) < 0.5;
            }),
            s.编号,
          ).toBeFalse();
        }
        expect(read(110, 7.6)).toBeTrue();
        expect(read(110, -5.7)).toBeFalse();
        expect(allowed(110, 14.79)).toBeFalse();
        expect(allowed(111.08, 13.15)).toBeFalse();
        for (const [x, z] of [
          [110, 14.79],
          [111.08, 13.15],
          [105.23, 3.55],
        ] as const) {
          const old = { ...initial(), v: 1, layout: 6, x, z, visited: ["gate"], dusk: true };
          const state = readSave(JSON.stringify(old))!;
          expect(state.dusk).toBeTrue();
          expect(state.visited).toEqual(old.visited);
          expect(allowed(state.x, state.z)).toBeTrue();
        }
      },
    );
  // At L19 the pendants flank the opening. The upper character on either
  // side must remain visible past the edge of the overhang. Test the rays
  // against the built solids, not just the centres in an unobstructed view.
  for (const compact of [false, true])
    test("S32-07 full pendant clearance " + (compact ? "mobile" : "desktop"), () => {
      const { elements } = assembly(compact);
      const { c, x, w, h } = wideView();
      const blocks = elements.filter((e) => e.name === "block").map((e) => e.m);
      const boards = blocks.filter(
        (m) =>
          m.elements[0] < 0 &&
          Math.abs(m.elements[12] - x) > 4 &&
          m.elements[5] > 2 &&
          Math.abs(m.elements[14]) < 1,
      );
      expect(boards.length).toBe(2);
      const inverse = blocks.map((b) => b.clone().invert());
      const cube = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
      for (const panel of boards) {
        const idx = panel.elements[12] > x ? 0 : 1;
        const [l, t, r, b] = wide.竖匾[idx] as [number, number, number, number];
        const project = (px: number, py: number) => {
          const point = new Vector3(px, py, 0.5).applyMatrix4(panel);
          const p = point.clone().project(c);
          return { point, u: ((p.x + 1) * w) / 2, v: ((1 - p.y) * h) / 2 };
        };
        const top = project(0, 0.5),
          bottom = project(0, -0.5);
        expect(Math.abs(top.v - t)).toBeLessThan(12);
        expect(Math.abs(bottom.v - b)).toBeLessThan(12);
        expect(Math.abs((top.u + bottom.u - l - r) * 0.5)).toBeLessThan(16);
        for (const u of [-0.38, 0, 0.38])
          for (const v of [0.44, 0.25, 0, -0.25, -0.44]) {
            const { point } = project(u, v);
            const ray = new Ray(c.position.clone(), point.clone().sub(c.position).normalize());
            const blocked = blocks.some((m, i) => {
              if (m === panel) return false;
              const inv = inverse[i]!;
              const hit = ray.clone().applyMatrix4(inv).intersectBox(cube, new Vector3());
              return (
                hit &&
                hit.applyMatrix4(m).distanceTo(c.position) < c.position.distanceTo(point) - 0.003
              );
            });
            expect(blocked, "blocked pendant " + idx + " at " + u + "," + v).toBeFalse();
          }
      }
    });
  test("S32 pendant faces block shoulders but leave both entry lanes open", () => {
    for (const side of [-1, 1]) {
      const x = 110 + side * 4.88;
      // The board overhangs the stone base by about nine centimetres.
      expect(allowed(x, 0.01)).toBeTrue();
      expect(allowed(x, 0.062)).toBeFalse();
      expect(allowed(x, 0.721)).toBeFalse();
      expect(allowed(x, 1.59)).toBeFalse();
      for (const z of [-0.42, 0.01, 0.62, 0.94, 1.46, 1.95, 2.5]) {
        expect(allowed(110 + side * 3.7, z)).toBeTrue();
      }
    }
  });
}

if (!originalPlan) {
  test("S32 arcade rail and posts stop the player without closing the aisle", () => {
    for (const z of [8.29, 11.5, 13.2, 15.22, 16.8, 17.85]) {
      expect(allowed(116.05, z), "open railing at " + z).toBeFalse();
      expect(allowed(115.24, z), "closed inner aisle at " + z).toBeTrue();
      expect(allowed(116.88, z), "closed outer aisle at " + z).toBeTrue();
    }
    expect(allowed(114.48, 15.14)).toBeFalse();
    expect(allowed(116.05, 7.61)).toBeTrue();
    // The rail obstructs the direct path. A player can go around the front.
    const s = { ...initial(), x: 115.11, z: 16.71, yaw: Math.PI / 2 };
    for (let i = 0; i < 42; i++) move(s, 0.05 / 5.2, 1, 0, 0);
    expect(s.x).toBeLessThan(115.91);
    expect(s.x).toBeGreaterThan(115.46);
    s.yaw = 0;
    for (let i = 0; i < 182; i++) move(s, 0.05 / 5.2, 1, 0, 0);
    expect(s.z).toBeCloseTo(7.61, 3);
    s.yaw = Math.PI / 2;
    for (let i = 0; i < 42; i++) move(s, 0.05 / 5.2, 1, 0, 0);
    expect(s.x).toBeGreaterThan(116.88);
  });
  if (!revisedGround)
    test("S32 walk eight front steps, seven west steps and back", () => {
      const steps = section.北阶,
        west = section.西翼;
      for (const direction of [-1, 1]) {
        const st = {
          ...initial(),
          x: 110,
          z: direction === 1 ? -3 : 1,
          yaw: direction === 1 ? Math.PI : 0,
        };
        const rise = new Set();
        for (let i = 0; i < 100; i++) {
          const y = surface(st.x, st.z);
          move(st, 0.04 / 5.2, 1, 0, 0);
          rise.add(surface(st.x, st.z));
          expect(Math.abs(surface(st.x, st.z) - y)).toBeLessThanOrEqual(0.17);
        }
        expect(rise.size).toBe(steps.级数 + 1);
        st.z = 11.4;
        st.x = direction === 1 ? 101.5 : 97.5;
        st.yaw = (-direction * Math.PI) / 2;
        rise.clear();
        for (let i = 0; i < 100; i++) {
          const y = surface(st.x, st.z);
          move(st, 0.04 / 5.2, 1, 0, 0);
          rise.add(surface(st.x, st.z));
          expect(Math.abs(surface(st.x, st.z) - y)).toBeLessThanOrEqual(0.17);
          expect(landOrFly({ ...st })).toBeFalse();
        }
        expect(rise.size).toBe(west.级数 + 1);
      }
    });
}

if (earlyBend) {
  test("S32 each lifted cabinet holds two sloping pages above the lip and blocks the aisle edge", () => {
    for (const low of [false, true]) {
      const { elements } = assembly(low);
      const panels = elements
        .filter(
          ({ name, m }) =>
            name === "block" &&
            m.elements[14] > 14.6 &&
            m.elements[14] < 14.9 &&
            m.elements[13] > 2.9 &&
            m.elements[13] < 3.1 &&
            Math.abs(m.elements[6]) > 0.3,
        )
        .map(({ m }) => m);
      const pages = panels.filter((m) => new Vector3().setFromMatrixColumn(m, 2).length() < 0.03);
      const backs = panels.filter((m) => !pages.includes(m));
      expect(pages).toHaveLength(8);
      expect(backs).toHaveLength(8);
      // This saved path skirts the tilted cases. Keep the entire frame
      // beyond the player's 31 cm radius, including the projecting lip.
      for (const { m } of elements) {
        const [x, y, z] = new Vector3().setFromMatrixPosition(m).toArray();
        if (x < 101.3 || x > 114.1 || y > 3.58 || z < 14.4 || z > 15.1) continue;
        const front =
          z - (Math.abs(m.elements[2]) + Math.abs(m.elements[6]) + Math.abs(m.elements[10])) / 2;
        expect(front).toBeGreaterThan(14.16 + 0.31);
      }
      const centres = pages.map((m) => m.elements[12]);
      for (const [i, m] of pages.entries()) {
        const x = centres[i]!;
        if (i > 0) expect(centres[i - 1]! - x).toBeGreaterThan(1.5);
        const backing = backs.find((b) => Math.abs(b.elements[12] - x) < 1e-5)!;
        const inverse = backing.clone().invert();
        for (const u of [-0.5, 0.5])
          for (const v of [-0.5, 0.5]) {
            const p = new Vector3(u, v, -0.5).applyMatrix4(m).applyMatrix4(inverse);
            expect(Math.abs(p.x)).toBeLessThan(0.5);
            expect(Math.abs(p.y)).toBeLessThan(0.5);
            expect(p.z).toBeGreaterThan(0.5);
            expect(p.z).toBeLessThan(0.56);
          }
        expect(allowed(x, 14.5)).toBeFalse();
      }
      // The short masonry return beside the high window stops before
      // the cross aisle, so one can round it and walk behind the glazing.
      expect(allowed(105.14, 5.12)).toBeFalse();
      expect(allowed(105.14, 5.8)).toBeTrue();
    }
  });
}

if (laterBend) {
  test("walk and read at the flat wood wall without colliding with retired furnishings", () => {
    for (const low of [false, true]) {
      const { read } = assembly(low);
      for (const [x, z] of [
        [111.43, 8.96],
        [111.08, 12.23],
        [111.08, 13.15],
        [110, 14.36],
      ] as const) {
        expect(read(x, z)).toBeTrue();
        expect(allowed(x, z)).toBeTrue();
        const old = { ...initial(), v: 1, layout: 6, x, z, visited: ["gate"], dusk: true };
        const restored = readSave(JSON.stringify(old))!;
        expect(restored.visited).toEqual(old.visited);
        expect(restored.dusk).toBeTrue();
        expect(allowed(restored.x, restored.z)).toBeTrue();
      }
      expect(read(110, -5.7)).toBeFalse();
      expect(allowed(110, 15.04)).toBeFalse();
    }
  });
}
