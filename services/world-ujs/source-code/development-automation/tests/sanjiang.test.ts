import { expect, test } from "bun:test";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";

const service = resolve(import.meta.dir, "../../..");
const source = resolve(service, "models/refinements");
const assets = resolve(service, "dist/client/assets");
const file = (name: string) => readFile(resolve(assets, name));
const at = (x: number, y: number) => 1800 * (Math.round(y) + 850) + Math.round(x) + 900;

async function grids() {
  const name = (await readdir(assets)).find(n => n.startsWith("atlas-"))!;
  const atlas = JSON.parse((await file(name)).toString());
  const unpack = async (parts: string[]) => gunzipSync(Buffer.concat(await Promise.all(parts.map(file))));
  return { ground: await unpack(atlas.surface), water: await unpack(atlas.water), records: atlas.records };
}

test("从前场到桥南的每个树脚对应独立五棱柱，树干所在格不能通行", async () => {
  const { ground, water, records } = await grids();
  for (const id of ["006", "015", "026"]) {
    const prefix = resolve(source, id, id);
    const meta = JSON.parse(await readFile(prefix + ".json", "utf8"));
    const stream = await readFile(prefix + ".bin.gz");
    expect(new Bun.CryptoHasher("sha256").update(stream).digest("hex")).toBe(records[id]);
    const bytes = gunzipSync(stream);
    let count = 0;
    for (const part of meta.parts) {
      if (part.collision !== "stem") continue;
      // Each group is a separate position array followed by RGB face colours.
      // Checking divisibility alone misses four hexagonal bases (80 triangles).
      expect(part.count % 16).toBe(0);
      for (let i = 0; i < part.count; i += 16) {
        const offsets = Array.from({ length: 48 }, (_, j) => 39 * part.start + 36 * i + 12 * j);
        const vertices = offsets.map(o => [bytes.readFloatLE(o), bytes.readFloatLE(o+4), bytes.readFloatLE(o+8)]);
        const floor = Math.min(...vertices.map(v => v[2]));
        const base = vertices.filter(v => v[2] < floor + .15);
        const ring = [...new Map(base.map(v => [v.slice(0, 2).join(), v])).values()];
        expect(ring.length).toBe(5);
        expect(new Set(vertices.map(v => v.join())).size).toBe(10);
        const center = [0,1].map(k => ring.reduce((sum,v) => sum+v[k],0) / ring.length);
        const [cx,cy] = center;
        const radius = Math.max(...ring.map(([x,y]) => Math.hypot(x-cx,y-cy)));
        expect(radius).toBeLessThan(.5);
        for (let x = Math.round(cx)-1; x <= Math.round(cx)+1; x++) {
          for (let y = Math.round(cy)-1; y <= Math.round(cy)+1; y++) {
            if (Math.hypot(Math.max(0,Math.abs(x-cx)-.5),Math.max(0,Math.abs(y-cy)-.5)) > radius) continue;
            expect(ground[at(x,y)]).toBe(0);
            expect(water[at(x,y)]).toBe(0);
          }
        }
        count++;
      }
    }
    expect(count).toBeGreaterThan(0);
  }
});

test("玉带河桥两侧树干不侵入车道，树池和停车线之间保留双向通道", async () => {
  const {ground, water} = await grids();
  // Check both edges as well as the centre. A single test drive can miss
  // phantom obstacles when the bases of adjacent trees were grouped together.
  for (let y = -651; y <= -603; y++) {
    const center = 333.25 - .135 * (y + 626);
    for (let dx = -9; dx <= 9; dx++) {
      const i = at(center + dx, y);
      expect(ground[i]).toBeGreaterThan(0);
      expect(water[i]).toBe(0);
    }
  }
  const plan = JSON.parse(await readFile(resolve(service, "test/dataset/三江楼前场通行复测.json"), "utf8"));
  expect(plan.通道.length).toBe(3);
  for (const lane of plan.通道) {
    const [x, y] = lane.南端, [a, b] = lane.北端;
    const margin = lane.方式.length > 1 ? .94 : 0;
    for (const dx of margin ? [-margin, 0, margin] : [0]) {
      let previous = ground[at(x+dx,y)];
      const n = Math.ceil(Math.hypot(a-x, b-y)*10);
      for (let step=0; step<=n; step++) {
        const i = at(x+dx+(a-x)*step/n, y+(b-y)*step/n);
        expect(ground[i]).toBeGreaterThan(0);
        expect(water[i]).toBe(0);
        expect(Math.abs(ground[i] - previous)).toBeLessThan(7);
        previous = ground[i];
      }
    }
  }
});

test("西坪斜路不被车位或树脚切断，池北平台能沿石阶上岸", async () => {
  const { ground, water } = await grids();
  const plan = JSON.parse(await readFile(resolve(service, "test/dataset/西坪与平台通行复测.json"), "utf8"));
  expect(plan.通道.length).toBe(2);
  for (const lane of plan.通道) {
    const [x, y] = lane.南端, [a, b] = lane.北端;
    const length = Math.hypot(a-x, b-y);
    const n = Math.ceil(length * 20);
    for (const offset of [-.43, 0, .43]) {
      const heights: number[] = [];
      for (let i=0; i<=n; i++) {
        const cell = at(x+(a-x)*i/n-(b-y)*offset/length, y+(b-y)*i/n+(a-x)*offset/length);
        expect(ground[cell]).toBeGreaterThan(0);
        expect(water[cell]).toBe(0);
        const height = ground[cell];
        if (i) expect(Math.abs(height-heights[i-1])).toBeLessThanOrEqual(10*plan.最大格间高差);
        heights.push(height);
      }
      if (lane.台阶) {
        // The path beyond the landing slopes down toward the crosswalk.
        const landing = at(281, -525);
        expect(ground[landing]-heights[0]).toBeGreaterThanOrEqual(10*lane.台阶.最少落差);
        expect(Math.max(...heights)-Math.min(...heights)).toBeGreaterThanOrEqual(10*lane.台阶.最少落差);
        expect(heights.at(-1)!).toBeGreaterThan(heights[0]);
      }
    }
  }
});
