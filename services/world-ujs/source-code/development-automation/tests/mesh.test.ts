import { test, expect } from "bun:test";
import { readFile, readdir } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { resolve } from "node:path";
import { clearPaving } from "../clear-paving";
import { encodeMesh } from "../mesh";
import { decodeMesh, xyScale, zScale } from "../../frontend-web-ux/mesh";

const a=[-142592,11117,-21], b=[55598,-77559,2106], c=[99,1522,-302];
const xyz=new Int32Array([...a,...b,...c,...a,...c,...b]);
const rgb=new Uint8Array([46,97,12,214,55,255]);

test("三江楼主轴的六块铺装按现场顺序铺设，拼缝和嵌边不会挡路", async () => {
  const root = resolve(import.meta.dir, "../../../models/refinements/001");
  const detail = JSON.parse(await readFile(resolve(root, "001.json"), "utf8"));
  const bytes = gunzipSync(await readFile(resolve(root, "001.bin.gz")));
  const [ax, ay] = detail.anchor;
  const c = Math.cos(detail.yaw), s = Math.sin(detail.yaw);
  const squares: { north: number, part: string }[] = [];
  for (const id of ["001-08", "001-11"]) {
    const part = detail.parts.find((p: {name: string}) => p.name.startsWith(id + " "));
    expect([part.slot, part.collision]).toEqual([230, "none"]);
    for (let i = 0; i < part.count; i++) {
      const offset = part.start * 39 + 36 * i;
      const triangle = Array.from({length: 3}, (_, v) => {
        const x = bytes.readFloatLE(offset + 12*v) - ax;
        const y = bytes.readFloatLE(offset + 12*v + 4) - ay;
        return [c*x + s*y, c*y - s*x];
      });
      const [[x, y], [u, v], [a, b]] = triangle;
      expect((u-x)*(b-y) - (a-x)*(v-y)).toBeGreaterThan(0);
      const ys = triangle.map(p => p[1]);
      const lo = Math.min(...ys), hi = Math.max(...ys);
      if (hi - lo > 5) squares.push({north: (lo + hi) / 2, part: id});
    }
  }
  // Each large square has two faces. Compare their centres to the six
  // independently recorded GIS rows, using the two ends of the driveway.
  squares.sort((a, b) => b.north - a.north);
  expect(squares).toHaveLength(12);
  const rows = [399, 448, 497, 546, 596, 645];
  const order = ["001-11", "001-08", "001-08", "001-11", "001-08", "001-11"];
  for (const [i, square] of squares.entries()) {
    const row = Math.floor(i / 2);
    expect(square.part).toBe(order[row]);
    expect((-40.9 - square.north) / 40.6).toBeCloseTo((rows[row] - 370) / 306, 4);
  }
});

test("有符号三字节增量、重复顶点和分面颜色不随三角面重排错位",()=>{
  const encoded=encodeMesh([1,0,1],xyz,rgb);
  expect(encoded.readUInt32LE(8)).toBe(3);
  const padded=Buffer.concat([Buffer.alloc(13),encoded]);
  const {pos,colors}=decodeMesh(padded.subarray(13));
  expect(Array.from(pos,(p,i)=>Math.round(p*(i%3===2?zScale:xyScale))))
    .toEqual([...a,...c,...b,...a,...b,...c,...a,...c,...b]);
  expect([...colors]).toEqual([1,0,1].flatMap(i=>[0,1,2].flatMap(()=>[rgb[i],rgb[i+2],rgb[i+4]])));
});

test("无效计数、索引、偏移、超界坐标均拒绝",()=>{
  const encoded=encodeMesh([0,1],xyz,rgb);
  for(const size of [0,11,encoded.length-1])expect(()=>decodeMesh(encoded.subarray(0,size))).toThrow();
  for(const [at,value] of [[0,9],[4,255],[8,7],[12,1],[16,1],[19,0],[17,1]]){
    const bad=Buffer.from(encoded);
    bad[at]=value;
    expect(()=>decodeMesh(bad)).toThrow();
  }
  for(const id of [-1,2,0.4,NaN])expect(()=>encodeMesh([id],xyz,rgb)).toThrow();
  const out=xyz.slice();
  out[0]=8388608;
  expect(()=>encodeMesh([0],out,rgb)).toThrow();
  out[0]=-8388608;
  expect(()=>encodeMesh([0],out,rgb)).toThrow();
});

test("纤细题字原始浮点位置逐位保留，与常规顶点分开索引",()=>{
  const glyph=new Float32Array([.0001,2,3,.0002,2,3,.0001,2,3]);
  const bytes=encodeMesh([0,0],xyz,rgb,new Map([[0,glyph]]));
  expect(bytes.readUInt32LE(12)).toBe(2);
  expect(bytes.readUInt32LE(8)).toBe(0);
  expect([...decodeMesh(bytes).pos]).toEqual([...glyph,...glyph]);
  const precise=16+6*3;
  // First X delta in the four byte planes encodes a NaN.
  [0,0,192,127].forEach((v,k)=>bytes[precise+k*2]=v);
  expect(()=>decodeMesh(bytes)).toThrow();
});

test("精模浮点差分跨符号、指数和重复顶点时逐位还原",()=>{
  const p=new Float32Array([0.003,-781.2,1e-42,-0.25,781.2,3.4,4.5,0.0125,-14]);
  const q=new Float32Array([...p.slice(3),13.02,500.2,0.6]);
  const data=encodeMesh([1,0,1],xyz,rgb,new Map([[0,p],[1,q]]));
  expect(data.subarray(0,4).toString()).toBe("UJS4");
  const padded=Buffer.concat([Buffer.alloc(3),data]);
  const decoded=decodeMesh(padded.subarray(3));
  expect(new Uint32Array(decoded.pos.buffer))
    .toEqual(new Uint32Array(new Float32Array([...q,...p,...q]).buffer));
  const wrong=Buffer.from(data);
  wrong.write("UJS2");
  expect(()=>decodeMesh(wrong)).toThrow();
});

test("分面调色板保留超过 256 种颜色，异常索引、截断和多余数据均拒绝",()=>{
  const n=301;
  const faces=new Int32Array(n*9);
  const colors=new Uint8Array(n*3);
  for(let i=0;i<n;i++){
    faces.set(xyz.subarray(0,9),9*i);
    colors[i]=i;
    colors[i+n]=i>>>8;
    colors[i+2*n]=255-i;
  }
  const ids=Array.from({length:5*n},(_,i)=>(i*127)%n);
  const bytes=encodeMesh(ids,faces,colors);
  const header=16+9*ids.length+9*bytes.readUInt32LE(8);
  expect(bytes.readUInt32LE(header)).toBe(n);
  const restored=decodeMesh(bytes).colors;
  const expected=new Uint8Array(9*ids.length);
  for(const [i,j] of ids.entries()){
    const color=[colors[j],colors[j+n],colors[j+2*n]];
    expected.set([...color,...color,...color],9*i);
  }
  expect(restored).toEqual(expected);
  expect(()=>decodeMesh(bytes.subarray(0,-1))).toThrow();
  expect(()=>decodeMesh(Buffer.concat([bytes,Buffer.alloc(1)]))).toThrow();
  const invalid=Buffer.from(bytes);
  invalid[header+4+ids.length]=255;
  expect(()=>decodeMesh(invalid)).toThrow("Invalid color index");
  for(const count of [0,n-1,n+1,0xffffffff]){
    const bad=Buffer.from(bytes);
    bad.writeUInt32LE(count,header);
    expect(()=>decodeMesh(bad)).toThrow();
  }
  const small=encodeMesh([0,1],xyz,rgb);
  expect(small.readUInt32LE(small.length-10)).toBe(0);
  expect([...decodeMesh(small).colors]).toEqual([0,1].flatMap(i=>Array(3).fill([rgb[i],rgb[i+2],rgb[i+4]]).flat()));
});

test("概览按地块连续覆盖，加载细节后可逐块排除重复面",async()=>{
  const root=resolve(import.meta.dir,"../../../dist/client/assets");
  const file=(n:string)=>readFile(resolve(root,n));
  const name=(await readdir(root)).find(n=>n.startsWith("atlas-"))!;
  const atlas=JSON.parse((await file(name)).toString());
  expect(atlas.format).toBe("UJS4");
  expect(Object.keys(atlas.ranges)).toEqual(Object.keys(atlas.tiles));
  const counts=Object.values(atlas.ranges) as number[];
  expect(counts.every(n=>Number.isSafeInteger(n)&&n>=0)).toBe(true);
  const overview=gunzipSync(Buffer.concat(await Promise.all(atlas.overview.map(file))));
  expect(decodeMesh(overview).pos.length).toBe(9*counts.reduce((a,b)=>a+b,0));
});

test("精模来源摘要与客户端清单一致，校门两侧保留可通行路面",async()=>{
  const service=resolve(import.meta.dir,"../../..");
  const base=resolve(service,"models/refinements");
  const dir=resolve(service,"dist/client/assets");
  const file=(n:string)=>readFile(resolve(dir,n));
  const name=(await readdir(dir)).find(n=>n.startsWith("atlas-"))!;
  const atlas=JSON.parse((await file(name)).toString());
  const ids=JSON.parse(await readFile(resolve(base,"active.json"),"utf8"));
  expect(Object.keys(atlas.records).sort()).toEqual([...ids].sort());
  for(const id of ids){
    const path=resolve(base,id,id);
    const meta=JSON.parse(await readFile(path+".json","utf8"));
    expect(meta.stream).toBe(atlas.records[id]);
    expect(meta.parts.every((part:{count:number})=>part.count>0)).toBe(true);
    const glb=await readFile(path+".glb");
    expect(glb.toString("utf8",0,4)).toBe("glTF");
    expect(glb.readUInt32LE(8)).toBe(glb.length);
    const tree=JSON.parse(glb.toString("utf8",20,20+glb.readUInt32LE(12)));
    expect(tree.meshes.length).toBe(meta.parts.length);
    for (const [suffix, digest] of [["-detail.blend",meta.source],[".glb",meta.glb],[".bin.gz",meta.stream]]) {
      const bytes=await readFile(path+suffix);
      expect(new Bun.CryptoHasher("sha256").update(bytes).digest("hex")).toBe(digest);
    }
  }
  const decode=async(names:string[])=>gunzipSync(Buffer.concat(await Promise.all(names.map(file))));
  const land=await decode(atlas.surface),lake=await decode(atlas.water);
  const at=(x:number,y:number)=>(Math.round(y)+850)*1800+Math.round(x)+900;
  const check=JSON.parse(await readFile(resolve(service,"test/dataset/二号门复测.json"),"utf8"));
  for(const lane of check.通道){
    const [x,y]=lane.南端,[a,b]=lane.北端;
    for(const d of [-1,0,1]){
      let h=land[at(x+d,y)];
      for(let j=0;j<=160;j++){
        const i=at(x+d+(a-x)*j/160,y+(b-y)*j/160);
        expect(land[i]).toBeGreaterThan(0);
        expect(lake[i]).toBe(0);
        expect(Math.abs(h-land[i])).toBeLessThan(7);
        h=land[i];
      }
    }
  }
  const c=Math.cos(Math.atan(.135)),s=Math.sin(Math.atan(.135));
  for(const [a,b] of [[-15.35,.38],[13,1.5],[-22,-4.2],[4.18,2.1],[-4.18,2.1]]){
    const j=at(349+a*c-b*s,-743+a*s+b*c);
    expect(land[j]).toBe(0);
    expect(lake[j]).toBe(0);
  }
});

test("梅园步道接到临溪圆台，禁止从南沿踏入溪面",async()=>{
  const service=resolve(import.meta.dir,"../../..");
  const dir=resolve(service,"dist/client/assets");
  const file=(n:string)=>readFile(resolve(dir,n));
  const name=(await readdir(dir)).find(n=>n.startsWith("atlas-"))!;
  const atlas=JSON.parse((await file(name)).toString());
  const decode=async(names:string[])=>gunzipSync(Buffer.concat(await Promise.all(names.map(file))));
  const land=await decode(atlas.surface),water=await decode(atlas.water);
  const plan=JSON.parse(await readFile(resolve(service,"test/dataset/梅园圆台复测.json"),"utf8"));
  const [x,start]=plan.起点,[,center]=plan.终点;
  const row=(y:number)=>(y+850)*1800+x+900;
  const edge=Math.ceil(plan.边缘范围[0]+.5);
  for(let y=start;y>=edge;y--){
    const i=row(y);
    expect(land[i]).toBeGreaterThan(0);
    expect(water[i]).toBe(0);
    if(y<start) expect(Math.abs(land[i]-land[row(y+1)])).toBeLessThan(7);
  }
  expect(land[row(center)]).toBe(111);
  expect(land[row(edge-1)]).toBe(0);
  for(let dx=-2;dx<=2;dx++){
    expect(land[row(center)+dx]).toBe(land[row(center)]);
    expect(land[row(edge-1)+dx]).toBe(0);
  }
});

test("图书馆两侧檐下保持连续净空，两端柱、落地窗和门厅后侧不能穿越", async () => {
  const service = resolve(import.meta.dir, "../../..");
  const dir = resolve(service, "dist/client/assets");
  const file = (n:string) => readFile(resolve(dir,n));
  const cfg = (await readdir(dir)).find(n=>n.startsWith("atlas-"))!;
  const atlas = JSON.parse((await file(cfg)).toString());
  const decode = async (names:string[]) => gunzipSync(Buffer.concat(await Promise.all(names.map(file))));
  const land = await decode(atlas.surface), water = await decode(atlas.water);
  const plan = JSON.parse(await readFile(resolve(service,"test/dataset/图书馆檐下复测.json"), "utf8"));
  const angle = plan.旋转角度*Math.PI/180;
  const [x0,y0] = plan.原点, c = Math.cos(angle), s = Math.sin(angle);
  const at = (x:number,y:number) =>
    (Math.round(y0+s*x+c*y)+850)*1800+Math.round(x0+c*x-s*y)+900;
  for (const {起步:[x,y],终点:[end]} of plan.通道) {
    const sign = Math.sign(end-x);
    for (let i=0;i<=132;i++) {
      for (const dy of [-.45,0,.45]) {
        const index = at(x+i*sign/4,y+dy);
        expect(land[index]).toBe(30+Math.round(plan.预期高度*10));
        expect(water[index]).toBe(0);
      }
      expect(land[at(x+i*sign/4,-29.1)]).toBe(0);
    }
    expect(land[at(sign*59.8,y)]).toBe(0);
    expect(land[at(sign*11,-15)]).toBe(0);
  }
});

test("图书馆岸边七株柳树和花丛留出林间通道，岸外是水面",async()=>{
  const service=resolve(import.meta.dir,"../../..");
  const dir=resolve(service,"dist/client/assets");
  const file=(n:string)=>readFile(resolve(dir,n));
  const cfg=(await readdir(dir)).find(n=>n.startsWith("atlas-"))!;
  const atlas=JSON.parse((await file(cfg)).toString());
  const decode=async(names:string[])=>gunzipSync(Buffer.concat(await Promise.all(names.map(file))));
  const land=await decode(atlas.surface),water=await decode(atlas.water);
  const plan=JSON.parse(await readFile(resolve(service,"test/dataset/图书馆水岸复测.json"),"utf8"));
  const at=(x:number,y:number)=>(Math.round(y)+850)*1800+Math.round(x)+900;
  expect(plan.树基).toHaveLength(7);
  for(const [x,y] of [...plan.树基,...plan.灌丛]){
    expect(land[at(x,y)]).toBe(0);
    expect(water[at(x,y)]).toBe(0);
  }
  for(const {起步:[x,y],终点:[a,b],阻挡,水域} of plan.通道){
    const length=Math.hypot(a-x,b-y);
    for(let k=0;k<length;k++){
      const i=at(x+k*(a-x)/length,y+k*(b-y)/length);
      const boating=!!水域 && x+k>=水域[0] && x+k<=水域[1];
      expect(land[i]===0).toBe(boating);
      expect(water[i]>0).toBe(boating);
    }
    expect(land[at(a,b)]===0).toBe(阻挡 || !!水域);
  }
  const [a,b]=plan.通道[2].终点;
  expect(water[at(a,b)]).toBeGreaterThan(0);
});

test("粗地形与斜坡铺装在边线相交时压低相邻底面，保留空洞和远处地形", () => {
  const grid = new Int16Array(180**2).fill(-32000);
  const i = 85*180+90;
  // Two low endpoints meet a high diagonal. All three paving vertices
  // clear the coarse mesh. Its middle still rises through the pavement.
  grid[i] = grid[i+181] = 240;
  grid[i+1] = grid[i+180] = 744;
  grid[i+4] = 980;
  const path = new Float32Array([0,0,.8, 10,9,1, 9,10,1]);
  clearPaving(grid, [path]);
  expect(grid[i+1]).toBeLessThan(240+252);
  expect(grid[i+180]).toBeLessThan(240+252);
  expect(grid[i+4]).toBe(980);
  expect(grid[i+2]).toBe(-32000);
  const before = grid.slice();
  clearPaving(grid, [path]);
  expect(grid).toEqual(before);
});

test("图书馆东南水湾分开木台、浅池、开阔水与停车带，坡面贴合", async () => {
  const service = resolve(import.meta.dir,"../../..");
  const root = resolve(service,"dist/client/assets");
  const file = (name: string) => readFile(resolve(root,name));
  const cfg = (await readdir(root)).find(n => n.startsWith("atlas-"))!;
  const atlas = JSON.parse((await file(cfg)).toString());
  const decode = async (names:string[]) => gunzipSync(Buffer.concat(await Promise.all(names.map(file))));
  const land = await decode(atlas.surface), water = await decode(atlas.water);
  const hills = await decode(atlas.terrain);
  const plan = JSON.parse(await readFile(resolve(service,"test/dataset/图书馆临水台地复测.json"),"utf8"));
  const at = (x:number,y:number) => (Math.round(y)+850)*1800+Math.round(x)+900;
  expect(plan.通道).toHaveLength(10);
  for (const [x,y] of plan.浅池) expect([land[at(x,y)],water[at(x,y)]]).toEqual([0,0]);
  for (const [x,y] of plan.水面) expect([land[at(x,y)],water[at(x,y)]]).toEqual([0,63]);
  for (const {起步:[x,y],终点:[a,b],阻挡,水域,朝向,名称} of plan.通道) {
    const length = Math.hypot(a-x,b-y), angle = 朝向*Math.PI/180;
    expect((a-x)*Math.sin(angle)+(b-y)*Math.cos(angle)).toBeCloseTo(length,5);
    let last = 0, stopped = false;
    const count = Math.ceil(length*20);
    for (let n=0; n<=count; n++) {
      const u=x+(a-x)*n/count, v=y+(b-y)*n/count, i=at(u,v);
      const boating = !!水域 && Math.round(u)>=水域[0] && Math.round(u)<=水域[1];
      expect(water[i]>0,名称).toBe(boating);
      if (阻挡 && !land[i]) {
        expect(length*(1-n/count),名称).toBeLessThanOrEqual(plan.停步上限);
        stopped = true;
        continue;
      }
      expect(stopped,名称).toBe(false);
      expect(land[i]===0,名称).toBe(boating);
      const z=land[i] || water[i];
      if (last) expect(Math.abs(z-last),名称).toBeLessThanOrEqual(6);
      last=z;
    }
    expect(stopped,名称).toBe(阻挡);
  }
  const path=resolve(service,"models/refinements/017/017");
  const mesh=JSON.parse(await readFile(path+".json","utf8"));
  const bytes=gunzipSync(await readFile(path+".bin.gz"));
  const h=(i:number) => (hills.readInt16LE(i*2)-240)/252;
  let paved=0, parked=0;
  for (const part of mesh.parts) {
    if (!["parked","pave"].includes(part.collision)) continue;
    for (let n=0; n<part.count; n++) {
      const face=[0,1,2].map(v => {
        const start=39*part.start+n*36+v*12;
        return [0,4,8].map(k => bytes.readFloatLE(start+k));
      });
      if (part.collision==="parked") {
        for (const [x,y] of face) {
          const i=at(x,y);
          expect(land[i] || water[i]).toBe(0);
        }
        parked++;
        continue;
      }
      const [[x,y],[u,v],[a,b]]=face;
      if ((u-x)*(b-y)<=(a-x)*(v-y)) continue;
      const center=[0,1,2].map(k => (face[0][k]+face[1][k]+face[2][k])/3);
      for (const [px,py,pz] of [...face,center]) {
        const x=px/10+90, y=py/10+85, i=Math.floor(x), j=Math.floor(y);
        const k=j*180+i, dx=x-i, dy=y-j, t=Math.max(0,dx+dy-1);
        // Sample the two actual overview triangles, without using the build clipper.
        const z=h(k)*(1-dx-dy+t)+h(k+1)*(dx-t)+h(k+180)*(dy-t)+h(k+181)*t;
        expect(z).toBeLessThan(pz);
      }
      paved++;
    }
  }
  expect(parked).toBeGreaterThan(0);
  expect(paved).toBeGreaterThan(0);
});

test("讲堂群题字保留每个原始三角面，只替换材质并沿弧墙增加投影", async () => {
  const root = resolve(import.meta.dir, "../../../models");
  const file = (name: string) => readFile(resolve(root, name));
  const geometry = JSON.parse((await file("campus-geometry.json")).toString());
  const original = gunzipSync(await file("campus-details.bin.gz"));
  const id = "refinements/008/008";
  const detail = JSON.parse((await file(id + ".json")).toString());
  const data = gunzipSync(await file(id + ".bin.gz"));
  // The exporter batches triangles by material. Compare all coordinates,
  // winding and multiplicities after sorting by the original float bytes.
  function faces(bytes: Buffer, start: number, count: number) {
    return Array.from({length: count}, (_, i) =>
      bytes.toString("hex", start + 36*i, start + 36*(i+1))).sort();
  }
  expect(detail.cut.map((part: {slot: number}) => part.slot)).toEqual([259, 260, 261]);
  for (const {slot, name, start, count} of detail.cut) {
    const source = geometry.groups[slot];
    expect([name, start, count]).toEqual([source.name, 0, source.count]);
    const parts = detail.parts.filter((part: {slot: number}) => part.slot === slot);
    expect(parts).toHaveLength(1);
    const [part] = parts;
    expect(part.count).toBe(count);
    expect(part.collision).toBe("none");
    const offset = part.start * 39;
    expect(faces(data, offset, count)).toEqual(
      faces(original, geometry.triangles * 6 + source.floatStart * 4, count));
    const rgb = data.subarray(offset + 36*count, offset + 39*count);
    const colors = Array.from({length: count}, (_, i) => rgb.readUIntBE(i*3, 3));
    expect(new Set(colors).size).toBeGreaterThan(1);
  }
  const shadow = detail.parts.find((part: {name: string}) => part.name.startsWith("008-07 "));
  expect([shadow.slot, shadow.collision, shadow.count]).toEqual([254, "none", 981]);
});

test("体育馆三列楼梯连续接到门廊，四条人行线止于闭门，均禁止车辆进入", async () => {
  const service = resolve(import.meta.dir, "../../..");
  const assets = resolve(service, "dist/client/assets");
  const file = (name: string) => readFile(resolve(assets, name));
  const atlas = JSON.parse((await file((await readdir(assets)).find(n => n.startsWith("atlas-"))!)).toString());
  const land = gunzipSync(Buffer.concat(await Promise.all(atlas.surface.map(file))));
  const water = gunzipSync(Buffer.concat(await Promise.all(atlas.water.map(file))));
  const steps = new Uint8Array(land.length);
  for (const [a, b] of atlas.stairs) steps.fill(1, a, b);
  const plan = JSON.parse(await readFile(resolve(service, "test/dataset/体育馆楼梯复测.json"), "utf8"));
  expect(plan.通道).toHaveLength(4);
  // Use the frontmost glass, joinery or handle, not the wall centre.
  // The camera must stop outside it even at a rotated cell boundary.
  const root = resolve(service, "models/refinements/020");
  const mesh = JSON.parse(await readFile(resolve(root, "020.json"), "utf8"));
  const doors = mesh.parts.find((p: {name: string}) => p.name.startsWith("020-07 "));
  const triangles = gunzipSync(await readFile(resolve(root, "020.bin.gz")));
  const depth = (x: number, y: number) =>
    (y - mesh.anchor[1]) * Math.cos(mesh.yaw) - (x - mesh.anchor[0]) * Math.sin(mesh.yaw);
  let front = Infinity;
  for (let v = 0; v < doors.count * 3; v++) {
    const offset = doors.start * 39 + 12 * v;
    front = Math.min(front, depth(triangles.readFloatLE(offset), triangles.readFloatLE(offset + 4)));
  }
  expect(Number.isFinite(front)).toBe(true);
  for (const lane of plan.通道) {
    const [x, y] = lane.起步, angle = lane.朝向;
    // Check the intervening grid cells too. A correct final height alone
    // misses a hole between the last tread and the top landing.
    let last = -1, firstStep = false, closed = false;
    for (let d = 0; d <= lane.闭门上限 + plan.允许误差; d += .05) {
      const i = (Math.round(y + d * Math.cos(angle)) + 850) * 1800 + Math.round(x + d * Math.sin(angle)) + 900;
      expect(water[i]).toBe(0);
      if (!land[i]) {
        expect(d).toBeGreaterThan(lane.平台下限);
        expect(front - depth(x + d * Math.sin(angle), y + d * Math.cos(angle))).toBeGreaterThan(.1);
        closed = true;
        break;
      }
      if (last >= 0) {
        expect(land[i] - last).toBeGreaterThanOrEqual(0);
        expect(land[i] - last).toBeLessThanOrEqual(plan.最大高差 * 10);
      }
      if (!firstStep && steps[i]) firstStep = true;
      if (d < 1.4) expect(steps[i]).toBe(0);
      if (firstStep || d > lane.距首阶 + 1) expect(steps[i]).toBe(1);
      if (d >= lane.平台下限)
        expect(Math.abs((land[i] - 30) / 10 - lane.平台高度)).toBeLessThan(plan.允许误差);
      last = land[i];
    }
    expect(firstStep && closed).toBe(true);
  }
});

test("京江运动场的双向路点可站立，球门、网面和灯座均能挡住来路", async () => {
  const service = resolve(import.meta.dir, "../../..");
  const assets = resolve(service, "dist/client/assets");
  const file = (name: string) => readFile(resolve(assets, name));
  const atlas = JSON.parse((await file((await readdir(assets)).find(n => n.startsWith("atlas-"))!)).toString());
  const grid = async (key: string) => gunzipSync(Buffer.concat(await Promise.all(atlas[key].map(file))));
  const land = await grid("surface"), water = await grid("water");
  const at = (x: number, y: number) => (Math.round(y) + 850) * 1800 + Math.round(x) + 900;
  const plan = async (name: string) => JSON.parse(await readFile(resolve(service, "test/dataset", name+".json"), "utf8"));
  const journeys = await plan("京江通行复测"), stops = await plan("京江碰撞复测");
  expect(journeys.路线.map((r: {编号: string}) => r.编号)).toEqual(["J1", "J2", "J3"]);
  for (const route of journeys.路线) {
    for (const leg of route.分段) for (const [x,y] of leg.路点) {
      expect(land[at(x,y)]).toBeGreaterThan(0);
      expect(water[at(x,y)]).toBe(0);
    }
  }
  expect(new Set(stops.通道.map((r: {名称: string}) => r.名称)).size).toBe(20);
  for (const {起步:[x,y], 终点:[a,b], 朝向} of stops.通道) {
    const angle = 朝向 * Math.PI / 180;
    const distance = Math.hypot(a-x,b-y);
    expect((a-x)*Math.sin(angle)+(b-y)*Math.cos(angle)).toBeCloseTo(distance, 4);
    expect(land[at(a,b)]).toBe(0);
    expect(water[at(a,b)]).toBe(0);
    for (let step = 0; step < distance - stops.停步上限; step += .25) {
      const i = at(x+step*Math.sin(angle), y+step*Math.cos(angle));
      expect(land[i]).toBeGreaterThan(0);
      expect(water[i]).toBe(0);
    }
  }
});
