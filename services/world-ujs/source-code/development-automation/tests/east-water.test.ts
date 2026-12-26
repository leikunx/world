import { expect, test } from "bun:test";
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { decodeMesh } from "../../frontend-web-ux/mesh";

const root = resolve(import.meta.dir, "../../..");
const dir = resolve(root, "dist/client/assets");
const file = (name: string) => readFile(resolve(dir, name));
const plan = async (name: string) =>
  JSON.parse(await readFile(resolve(root, "test/dataset", name + ".json"), "utf8"));
const cell = (x: number, y: number) => (Math.round(y)+850)*1800 + Math.round(x)+900;

async function load() {
  const config = (await readdir(dir)).find(n => n.startsWith("atlas-"))!;
  const atlas = JSON.parse((await file(config)).toString());
  const unpack = async (parts: string[]) => gunzipSync(Buffer.concat(await Promise.all(parts.map(file))));
  const land = await unpack(atlas.surface), water = await unpack(atlas.water);
  const steps = new Uint8Array(land.length);
  for (const [start, end] of atlas.stairs) steps.fill(1, start, end);
  return { atlas, unpack, land, water, steps };
}

// Sample the shipped triangles independently of the player's collision grid.
// Only upward faces count, excluding the bottom of a bridge or a railing.
function elevations(meshes: Float32Array[], x: number, y: number) {
  const z: number[] = [];
  for (const p of meshes) for (let i=0; i<p.length; i+=9) {
    const x0=p[i], y0=p[i+1];
    const ax=p[i+3]-x0, ay=p[i+4]-y0, bx=p[i+6]-x0, by=p[i+7]-y0;
    const det=ax*by-ay*bx;
    if (det<=1e-7) continue;
    const u=((x-x0)*by-(y-y0)*bx)/det, v=(ax*(y-y0)-ay*(x-x0))/det;
    if (u>=-1e-6 && v>=-1e-6 && u+v<=1.000001)
      z.push(p[i+2]*(1-u-v)+p[i+5]*u+p[i+8]*v);
  }
  return z;
}

test("东山三处过水通道的桥面、河面和下沉河床分层，桥边护栏有阻挡", async () => {
  const {atlas, unpack, land, water} = await load();
  const routes = await plan("东山过水复测");
  const meshes = await Promise.all(Object.entries(atlas.tiles as Record<string,string[]>)
    .filter(([key])=>{
      const [x,y]=key.split(",").map(Number);
      return x>=1 && x<=4 && y>=-5 && y<=-3;
    }).map(async ([,parts])=>decodeMesh(await unpack(parts)).pos));
  let bridges=0;
  for (const lane of routes.通道) {
    if (!lane.桥身) continue;
    bridges++;
    const {桥面:[x,y],护栏,外水}=lane.桥身;
    const i=cell(x,y);
    expect(land[i]).toBeGreaterThan(30);
    expect(water[i]).toBe(0);
    const profile=elevations(meshes,x,y);
    expect(profile.some(z=>Math.abs(z-(land[i]-30)/10)<.051)).toBe(true);
    expect(profile.some(z=>Math.abs(z+.5076)<.003)).toBe(true);
    expect(Math.min(...profile)).toBeLessThan(-1);
    for (const rail of 护栏) {
      expect(land[cell(rail,y)]+water[cell(rail,y)]).toBe(0);
      expect(land[cell(rail+Math.sign(x-rail),y)]).toBeGreaterThan(0);
    }
    for (const bank of 外水) {
      expect(water[cell(bank,y)]).toBe(25);
      expect(land[cell(bank,y)]).toBe(0);
    }
  }
  expect(bridges).toBe(3);
  // The river and the gym pond used to merge. The strip between the two
  // must be dry, even where bushes or trees make a grid cell impassable.
  for (const x of [384,393,401]) {
    expect(water[cell(x,-656)]).toBe(25);
    for (let y=-629; y<=-616; y++) expect(water[cell(x,y)]).toBe(0);
    expect(water[cell(x,-603)]).toBe(25);
  }
  expect(water[cell(679,-526)]).toBe(25);
});

test("池南高低差和步行专用台阶随实际路面变化，三条东山路线没有断点", async () => {
  const {atlas, land, water, steps}=await load();
  const crossings = await plan("东山过水复测");
  let count=0;
  for (const {台阶} of crossings.通道) {
    if (!台阶) continue;
    count++;
    const {上沿:[x,a],下沿:[u,b],最少落差}=台阶;
    expect(x).toBe(u);
    const rise=land[cell(x,a)]-land[cell(x,b)];
    expect(rise).toBeGreaterThanOrEqual(最少落差*10);
    const treads=new Set<number>();
    for(let y=a; y<=b; y++) {
      const j=cell(x,y);
      expect(land[j]).toBeGreaterThan(0);
      if (steps[j]) treads.add(land[j]);
      if(y===a) continue;
      const d=land[cell(x,y-1)]-land[j];
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(crossings.最大格间高差*10);
    }
    expect(treads.size).toBeGreaterThanOrEqual(3);
  }
  expect(count).toBe(2);
  const routes=await plan("东山连通复测");
  expect(routes.路线.map((r: {编号:string})=>r.编号)).toEqual(["D1","D2","D3"]);
  for (const {分段} of routes.路线) for (const {起点,终点,路点} of 分段) {
    for (const [id,pt] of [[起点,路点[0]],[终点,路点.at(-1)]]) {
      const item=atlas.places.find(([code]:string[])=>code===id);
      expect(item.slice(8,10)).toEqual(pt);
    }
    let last=land[cell(路点[0][0],路点[0][1])];
    for (let i=1;i<路点.length;i++) {
      const [x,y]=路点[i-1],[a,b]=路点[i];
      const n=Math.ceil(20*Math.hypot(a-x,b-y));
      for (let k=1;k<=n;k++) {
        const j=cell(x+(a-x)*k/n,y+(b-y)*k/n);
        if(!land[j] || water[j] || Math.abs(land[j]-last)>6)
          throw Error("路线中断 "+[起点,终点,i,k,j]);
        last=land[j];
      }
    }
  }
});
