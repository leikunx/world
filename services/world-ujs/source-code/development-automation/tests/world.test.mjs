import { test, expect } from "bun:test";
import { readdir } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { resolve } from "node:path";
import { BufferAttribute, BufferGeometry } from "three";
import { decodeMesh } from "../../frontend-web-ux/mesh";
import { terrainMesh } from "../../frontend-web-ux/terrain";

test("地形和全校概览的包围球等于 Three.js 独立计算结果", async () => {
  const dir = resolve(import.meta.dir, "../../../dist/client/assets");
  const file = name => Bun.file(resolve(dir, name));
  const atlas = await file((await readdir(dir)).find(n => n.startsWith("atlas-"))).json();
  const unpack = async names => gunzipSync(Buffer.concat(await Promise.all(names.map(n => file(n).bytes()))));
  const height = await unpack(atlas.terrain);
  const hills = terrainMesh(new Int16Array(height.buffer, height.byteOffset, height.byteLength/2)).pos;
  const base = decodeMesh(await unpack(atlas.overview)).pos;
  for (const [key, positions] of Object.entries({base,hills})) {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    geometry.computeBoundingSphere();
    const {center, radius} = geometry.boundingSphere;
    expect(atlas.bounds[key]).toEqual([...center.toArray(), radius]);
    geometry.dispose();
  }
});

test("校园分片哈希、体积和全部地点落脚空间", async () => {
  const dir = resolve(import.meta.dir, "../../../dist/client/assets");
  const names = await readdir(dir);
  const file = name => Bun.file(resolve(dir, name));
  for (const name of names) {
    const bytes = await file(name).bytes();
    expect(bytes.length).toBeLessThan(100000);
    const hash = new Bun.CryptoHasher("sha256").update(bytes).digest("hex").slice(0, 8);
    expect(name).toContain("-" + hash + ".");
  }
  const atlas = await file(names.find(n => n.startsWith("atlas-"))).json();
  const hero = gunzipSync(Buffer.concat(await Promise.all(atlas.hero.map(n => file(n).bytes()))));
  expect(hero.subarray(0,4).toString()).toBe("glTF");
  expect(hero.readUInt32LE(8)).toBe(hero.length);
  const model=JSON.parse(hero.subarray(20,20+hero.readUInt32LE(12)).toString());
  const clips=model.animations.map(c=>c.name);
  for(const name of ["Idle","Run","Bike"])expect(clips).toContain(name);
  expect(hero.equals(Buffer.from(await Bun.file(resolve(dir,"../../../models/hero.glb")).bytes()))).toBe(true);
  const grid = gunzipSync(Buffer.concat(await Promise.all(atlas.surface.map(n => file(n).bytes()))));
  const lake = gunzipSync(Buffer.concat(await Promise.all(atlas.water.map(n=>file(n).bytes()))));
  expect(lake.length).toBe(grid.length);
  const pier=800*1800+1261;
  expect(grid[pier]).toBeGreaterThan(0);
  expect(lake[pier]).toBe(0);
  expect(lake[pier+1800]).toBeGreaterThan(0);
  expect(grid[pier+1800]).toBe(0);
  // Yudai River (006). Exercise both directions, the ramps, the crown, and
  // both parapets. A traversable spawn alone used to miss a blocked deck.
  const at=(x,y)=>(y+850)*1800+Math.round(x)+900;
  for(const offset of [-8,0,8]){
    let last;
    for(let y=-676;y<=-576;y++){
      const pos=at(333.2-.135*(y+626)+offset,y);
      expect(grid[pos]).toBeGreaterThan(0);
      expect(lake[pos]).toBe(0);
      if(last!==undefined)expect(Math.abs(grid[pos]-last)).toBeLessThanOrEqual(2);
      last=grid[pos];
    }
  }
  for(const [a,b,c,d] of [[319.27,-604.82,325.45,-650.48],[340.95,-601.88,347.12,-647.55]]){
    for(let y=Math.ceil(d);y<=Math.floor(b);y++)expect(grid[at(a+(c-a)*(y-b)/(d-b),y)]).toBe(0);
  }
  const bridge=atlas.places.find(([id])=>id==="006");
  expect(bridge.slice(8,10)).toEqual([337,-653]);
  expect(grid[at(333,-626)]).toBe(39);
  const stops=Object.fromEntries(atlas.places.map(p=>[p[0],p.slice(8,10)]));
  expect(stops["015"]).toEqual([249,-488]);
  expect(stops["034"]).toEqual([49,-465]);
  const steps=new Set();
  for(const [a,b] of atlas.stairs)for(let i=a;i<b;i++)steps.add(i);
  const entrances=await Bun.file(resolve(dir,"../../../test/dataset/室外楼梯复测.json")).json();
  for(const lane of entrances.通道){
    const [x,y]=lane.起步;
    const pos=t=>at(x+Math.sin(lane.朝向)*t, Math.round(y+Math.cos(lane.朝向)*t));
    let prev=grid[pos(0)];
    for(let k=1;k<=Math.ceil(10*lane.平台下限);k++){
      const j=pos(k/10);
      expect(grid[j]).toBeGreaterThan(0);
      expect(lake[j]).toBe(0);
      expect(Math.abs(grid[j]-prev)).toBeLessThan(7);
      if(k>70)expect(steps.has(j)).toBe(true);
      prev=grid[j];
    }
    expect(Math.abs((prev-30)/10-lane.平台高度)).toBeLessThan(entrances.允许误差);
    expect(grid[pos(lane.闭门上限+.5)]).toBe(0);
  }
  // The raised central relief of the auditorium and stair rails are solid.
  for(const [x,y] of [[104,-79],[301,-465],[319,-465],[-402,-230],[-390,-232]]){
    expect(grid[at(x,y)],x+","+y).toBe(0);
  }
  const views=JSON.parse(gunzipSync(Buffer.concat(await Promise.all(atlas.views.map(n=>file(n).bytes())))).toString());
  for(const [id] of atlas.places)expect(views[id].length).toBeGreaterThanOrEqual(3);
  expect(grid.length).toBe(1800 ** 2);
  expect(new Set(atlas.places.map(p => p[0])).size).toBe(atlas.places.length);
  expect(atlas.places.length).toBeGreaterThanOrEqual(193);
  for (const [id,,,,,,,,x,y] of atlas.places) {
    for (const [a,b] of [[x,y],[x+1,y],[x-1,y],[x,y+1],[x,y-1]]) {
      expect(a >= -900 && a < 900 && b >= -850 && b < 950, id).toBe(true);
      expect(grid[(b+850)*1800+a+900], id).toBeGreaterThan(0);
    }
  }
});
