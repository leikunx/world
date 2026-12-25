import { test, expect } from "bun:test";
import sites from "../sites.json";
import roads from "../roads.json";
import { inPond, northPond } from "../lakeside";
import { elevation } from "../elevation";
import {circle,circleRoute} from "../siyuan-layout";
import { surface } from "../play";
import { furongReturn, plantCampus, sportsCrossings } from "../extension";
import { Scene, InstancedMesh, MeshBasicMaterial } from "three";
test("editing a northern road leaves distant tree positions, heights and crowns unchanged",()=>{
  function sample(network:typeof roads){
    const scene=new Scene();
    plantCampus(scene,network);
    const [trunks,crowns]=scene.children as InstancedMesh[];
    const far:string[]=[];
    for(let i=0;i<trunks.count;i++){
      const m=trunks.instanceMatrix.array.slice(i*16,i*16+16);
      if(m[12]>-400)continue;
      far.push([m,crowns.instanceMatrix.array.slice(i*48,i*48+48),
        crowns.instanceColor!.array.slice(i*9,i*9+9)].join("|"));
    }
    return {far,count:trunks.count};
  }
  const base=sample(roads);
  const edited=sample([...roads,{width:9,points:[[52,-467],[67,-703],[68,-1241]]}]);
  expect(base.count).not.toBe(edited.count);
  expect(base.far.length).toBeGreaterThan(100);
  expect(edited.far).toEqual(base.far);
});
test("north pond stays level and the causeway clears both shores", () => {
  for (const [x, z] of northPond) expect(elevation(x, z)).toBeCloseTo(17);
  expect(inPond(145, -561)).toBe(true);
  expect(inPond(230, -450)).toBe(true);
  for (const { points } of roads)
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [u, v] = points[i];
      const n = Math.ceil(Math.hypot(u - x, v - z));
      for (let j = 0; j <= n; j++) {
        const a = x + ((u - x) * j) / n,
          b = z + ((v - z) * j) / n;
        if (a > 80 && a < 340 && b < -435 && b > -660) expect(inPond(a, b)).toBe(false);
      }
    }
});
const buildings = sites.filter((t) => t.kind === "academic" || t.kind === "hall");
function local(t: (typeof sites)[number], x: number, z: number) {
  const a = t.angle ?? 0;
  return [
    Math.abs((x - t.x) * Math.cos(a) - (z - t.z) * Math.sin(a)),
    Math.abs((x - t.x) * Math.sin(a) + (z - t.z) * Math.cos(a)),
  ];
}
function separated(t: (typeof sites)[number], u: (typeof sites)[number]) {
  const [x, z] = local(t, u.x, u.z);
  const a = (t.angle ?? 0) - (u.angle ?? 0),
    c = Math.abs(Math.cos(a)),
    s = Math.abs(Math.sin(a));
  return x >= (t.w + c * u.w + s * u.d) / 2 + 2 || z >= (t.d + s * u.w + c * u.d) / 2 + 2;
}
test("campus source IDs and building clearance", () => {
  expect(new Set(sites.filter((t) => t.id > 0).map((t) => t.id)).size).toBe(132);
  expect(new Set(sites.map((t) => [t.id, t.x, t.z].join(","))).size).toBe(137);
  expect(buildings.length).toBe(115);
  for (const t of buildings) {
    expect(t.w).toBeGreaterThan(0);
    expect(t.d).toBeGreaterThan(0);
    for (const u of buildings)
      if (t !== u) {
        expect(separated(t, u) || separated(u, t), t.name + " / " + u.name).toBe(true);
      }
  }
});
const wings=buildings.flatMap(t=>furongReturn(t)??[]);
test("Furong returns clear neighbouring halls",()=>{
  expect(wings.length).toBe(2);
  for(const t of wings)for(const u of buildings)
    if(t.id!==u.id)expect(separated(t,u)||separated(u,t),t.name+" / "+u.name).toBe(true);
});
test("expanded roads leave clearance around new building envelopes", () => {
  const envelopes=buildings.concat(wings);
  // Retain both western sports links alongside the restored Aerospace connector.
  expect(roads.length).toBe(20);
  expect(roads.some(r=>r.points.some(([x,z])=>x===-864 && z===-441))).toBe(true);
  expect(roads.some(r=>r.points.some(([x,z])=>x===-766 && z===-350))).toBe(true);
  for (const { points, width } of roads)
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1],
        [c, d] = points[i];
      const steps = Math.ceil(Math.hypot(c - a, d - b) * 2);
      for (let j = 0; j <= steps; j++) {
        const x = a + ((c - a) * j) / steps,
          z = b + ((d - b) * j) / steps;
        for (const t of envelopes) {
          const [dx, dz] = local(t, x, z);
          if (dx < (t.w + width) / 2 + 2 && dz < (t.d + width) / 2 + 2)
            throw Error(t.name + " road overlap");
        }
      }
    }
});

test("every extension has geometry and the north yard keeps its three separate buildings", async () => {
  const { Group, MeshStandardMaterial } = await import("three");
  const { extendCampus } = await import("../extension");
  const seen = new Set<(typeof sites)[number]>();
  const heights = new Map<number, number>();
  const model = new Group();
  extendCampus(
    model,
    () => new MeshStandardMaterial(),
    (site, g) => {
      seen.add(site);
      if (![390470, -2, 384275].includes(site.id)) return;
      g.computeBoundingBox();
      const { min, max } = g.boundingBox!;
      for (const point of [min, max]) {
        expect(Math.abs(point.x - site.x)).toBeLessThanOrEqual(site.w / 2);
        expect(Math.abs(point.z - site.z)).toBeLessThanOrEqual(site.d / 2);
      }
      heights.set(site.id, Math.max(heights.get(site.id) ?? 0, max.y - elevation(site.x, site.z)));
    },
  );
  expect(buildings.filter((site) => !seen.has(site))).toEqual([]);
  expect(heights.get(390470)).toBeCloseTo(5.47);
  expect(heights.get(-2)).toBeCloseTo(4.4);
  expect(heights.get(384275)).toBeCloseTo(21.6);
  const brickMeshes=model.children.filter(o=>"material" in o && (o.material as import("three").MeshStandardMaterial).name==="PoolBrick");
  expect(brickMeshes.length).toBe(1);
  const wall=brickMeshes[0] as import("three").Mesh<import("three").BufferGeometry,import("three").MeshStandardMaterial>;
  const red=wall.material;
  const renderWall=()=>Reflect.apply(wall.onBeforeRender,wall,[]);
  expect(red.map).toBeNull();
  wall.material=new MeshStandardMaterial();
  renderWall();
  expect(red.map).toBeNull();
  wall.material.dispose();
  wall.material=red;
  renderWall();
  const firstMap=red.map;
  expect(firstMap).not.toBeNull();
  renderWall();
  expect(red.map).toBe(firstMap);
  model.userData.elevation=elevation;
  const sample = surface(model);
  for(const [x,z] of circleRoute){
    for(const scale of [.75,1,1.25]){
      const u=circle.x+(x-circle.x)*scale,v=circle.z+(z-circle.z)*scale;
      const height=sample(u,v);
      expect(height).not.toBeNull();
      expect(height!-elevation(u,v)).toBeGreaterThan(.1);
      expect(height!-elevation(u,v)).toBeLessThan(.4);
    }
  }
  for(const [x,z] of [[-420,-511],[-377,-527],[-351,-534],circleRoute[32]])
    expect(sample(x,z)!-elevation(x,z)).toBeCloseTo(.22,1);
  // The top-down walking sampler must see a continuous metre-wide strip
  // between the two pairs of dorms, with the adjacent walls still solid.
  for(const [x,z] of [[-430.5,-656],[-426.5,-694]]){
    for(let step=-52;step<=52;step++){
      const v=z+step*.25;
      for(const offset of [-.5,0,.5]){
        const ground=elevation(x+offset,v);
        expect(Math.abs((sample(x+offset,v) ?? ground)-ground)).toBeLessThan(.4);
      }
    }
    for(const side of [-1,1])
      expect(sample(x+side*1.5,z)!-elevation(x,z)).toBeGreaterThan(18);
  }
  const pool = sites.find((t) => t.id === 383143)!;
  const waterBase = elevation(pool.x, pool.z);
  expect(sample(0,-490.6)!-waterBase).toBeGreaterThan(18);
  expect(sample.walkFloor(0,-491.2)!-waterBase).toBeGreaterThan(18);
  for (const side of [-1,1]) {
    expect(sample.walkFloor(side*3.6,-490.65)!-waterBase).toBeGreaterThan(10);
    expect(sample.walkFloor(side*3.6,-490)!-waterBase).toBeCloseTo(.45,2);
  }
  // Sample the actual merged walk surface across all three pool risers.
  for (const x of [-8.5,-5,-2,0,2,5,8.5]){
    let last=0;
    for (const [v,y] of [[73.6,.15],[73.16,.25],[72.76,.35],[72.2,.45],[71.4,.45]]){
      const height=sample.walkFloor(x,pool.z+v)!-waterBase;
      expect(height).toBeCloseTo(y,2);
      expect(height-last).toBeLessThan(.16);
      last=height;
    }
  }
  // The opening between the two roof spans exposes the shared foundation.
  expect(sample(pool.x + 24, pool.z - 22.5)! - waterBase).toBeCloseTo(0.06);
  for (let z = -490; z <= -468; z += 0.5) {
    const h = sample.walkFloor(pool.x, z);
    expect(h).not.toBeNull();
    expect(Math.abs(h! - elevation(pool.x, z))).toBeLessThan(0.55);
  }
  expect(model.getObjectByName("Golf_c54d4b:roof")?.userData.visualProxy).toBe(true);
  for (let i = 0; i < 22; i++) {
    const a = -0.93 + 1.02 * (i + 0.5) / 22;
    const x = -369 + 97 * (Math.sin(a) - Math.sin(-0.93));
    const z = -791 + 97 * (Math.cos(a) - Math.cos(-0.93));
    expect(sample(x, z)! - elevation(x, z)).toBeCloseTo(0.33, 2);
  }
  const gym = sites.find((t) => t.id === 383144)!;
  const base = elevation(gym.x, gym.z);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 30; i++) {
      const rise = (5.05 * (30 - i)) / 30;
      expect(sample(gym.x, gym.z + side * (44.5 + i * 0.34) * 1.3)! - base).toBeCloseTo(rise, 2);
      for (const v of [-22, 22])
        expect(
          sample(gym.x + side * (42.5 + i * 0.34) * 1.36, gym.z + v * 1.3)! - base,
        ).toBeCloseTo(rise, 2);
    }
  }
  expect(sample(gym.x, gym.z)! - base).toBeGreaterThan(23);
  const first = sites.find((t) => t.id === 383133)!;
  const second = sites.find((t) => t.id === 383134)!;
  const a = first.angle!;
  for (const u of [-22, 0, 22])
    for (let i = 0; i <= 40; i++) {
      const x = first.x + u * Math.cos(a) + ((second.x - first.x) * i) / 40;
      const z = first.z - u * Math.sin(a) + ((second.z - first.z) * i) / 40;
      expect(sample(x, z)! - elevation(x, z)).toBeGreaterThan(3);
    }
});

test("Siyuan roof and western annexes stay inside the cleared footprint", async () => {
  const { Group, MeshStandardMaterial } = await import("three");
  const { extendCampus } = await import("../extension");
  const site = sites.find((s) => s.id === -1)!;
  const heights = new Set<number>();
  extendCampus(
    new Group(),
    () => new MeshStandardMaterial(),
    (s, g) => {
      if (s !== site) return;
      g.computeBoundingBox();
      const { min, max } = g.boundingBox!;
      for (const p of [min, max]) {
        expect(Math.abs(p.x - site.x)).toBeLessThanOrEqual(site.w / 2);
        expect(Math.abs(p.z - site.z)).toBeLessThanOrEqual(site.d / 2);
      }
      heights.add(Math.round(max.y - elevation(site.x, site.z)));
    },
  );
  expect(heights.has(16)).toBe(true);
  expect(heights.has(11)).toBe(true);
});

test("Aerospace foliage shares the existing leaf material and rooted positions",()=>{
  const scene=new Scene();
  const material=new MeshBasicMaterial();
  plantCampus(scene,roads,material);
  const leaves=scene.getObjectByName("SportsGroveFoliage") as InstancedMesh;
  expect(leaves.material).toBe(material);
  const trunks=scene.children[0] as InstancedMesh;
  const positions=new Map<string,number>();
  for(let i=0;i<trunks.count;i++){
    const a=trunks.instanceMatrix.array;
    positions.set([a[i*16+12],a[i*16+14]].join(","),i);
  }
  let east=0, junction=0;
  expect(leaves.count).toBeGreaterThan(400);
  expect(leaves.count%4).toBe(0);
  for(let i=0;i<leaves.count;i++){
    const m=leaves.instanceMatrix.array.slice(i*16,i*16+16);
    expect(positions.has([m[12],m[14]].join(","))).toBe(true);
    if(i%4===3){
      const index=positions.get([m[12],m[14]].join(","))!;
      const branches=scene.getObjectByName("SportsGroveBranches") as InstancedMesh;
      const crowns=scene.children[1] as InstancedMesh;
      expect(branches.count).toBe(leaves.count/4*3);
      expect(crowns.count+branches.count).toBe(trunks.count*3);
      const trunk=trunks.instanceMatrix.array;
      for(let j=0;j<3;j++){
        const offset=(Math.floor(i/4)*3+j)*16;
        const a=branches.instanceMatrix.array;
        const top=a[offset+13]+a[offset+5]/2+.032;
        expect(top).toBeLessThan(m[13]);
        const base=a[offset+13]-a[offset+5]/2;
        expect(base).toBeLessThan(trunk[index*16+13]+trunk[index*16+5]/2);
        expect(base).toBeGreaterThan(trunk[index*16+13]);
        for(const k of [0,2])expect(a[offset+12+k]-a[offset+4+k]/2).toBeCloseTo(m[12+k],3);
        const extent=Math.hypot(a[offset+4],a[offset+6])+.032;
        expect(extent).toBeLessThan(Math.hypot(m[0],m[1],m[2])*.18);
      }
    }
    if(m[14]<-435 && i%4===3) junction++;
    if(m[14]>=-435 && m[12]>14 && i%4===3){
      east++;
      expect(m[12]).toBeLessThan(55);
      expect(m[14]).toBeLessThan(-220);
      expect(Math.abs(m[14]+290)).toBeGreaterThanOrEqual(7);
      expect(inPond(m[12],m[14])).toBe(false);
    }
    expect(m[14] <= -333 || m[12] >= -32).toBe(true);
    expect(m[13]).toBeGreaterThan(elevation(m[12],m[14]));
  }
  expect(east).toBeGreaterThan(65);
  expect(junction).toBeGreaterThan(10);
});

test("Aerospace avenue joins the sports road without crossing the pond",()=>{
  const link=roads.find(r=>r.points[0][0]===62.5 && r.points[0][1]===-430.5)!;
  expect(link.width).toBe(10);
  const [x,z]=link.points[1];
  const main=roads.find(r=>r.points.some(([u,v])=>u===52 && v===-467))!;
  const i=main.points.findIndex(([u,v])=>u===52 && v===-467);
  const [a,b]=main.points[i], [c,d]=main.points[i+1];
  expect(x).toBeGreaterThan(a);
  expect(x).toBeLessThan(c);
  expect(z).toBeCloseTo(b+(d-b)*(x-a)/(c-a),5);
  for(let v=z;v<=-430.5;v++)
    for(const u of [x-7,x,x+7]) expect(inPond(u,v)).toBe(false);
});

test("sports junction crossings follow the carriageways and have clear approaches",()=>{
  expect(sportsCrossings.length).toBe(3);
  const scene=new Scene();
  plantCampus(scene);
  const trunks=scene.children[0] as InstancedMesh;
  for(const c of sportsCrossings){
    const s=Math.sin(c.angle),k=Math.cos(c.angle);
    const aligned=roads.some(r=>r.width===c.width && r.points.slice(1).some(([u,v],i)=>{
      const [x,z]=r.points[i],len=Math.hypot(u-x,v-z);
      const t=(c.x-x)*s+(c.z-z)*k;
      return t>=1.6 && t<=len-1.6 && Math.abs((u-x)/len-s)<.001 &&
        Math.abs((v-z)/len-k)<.001 && Math.abs((c.x-x)*k-(c.z-z)*s)<.001;
    }));
    expect(aligned).toBe(true);
    const a=trunks.instanceMatrix.array;
    for(let i=0;i<trunks.count;i++){
      const x=a[i*16+12]-c.x,z=a[i*16+14]-c.z;
      if(Math.abs(x*s+z*k)<5) expect(Math.abs(x*k-z*s)).toBeGreaterThan(c.width/2+4);
    }
  }
});

test("pool gallery sightline has no trunk from the opposite verge to the entry",()=>{
  const scene=new Scene();
  plantCampus(scene);
  const trunks=scene.children[0] as InstancedMesh;
  const a=trunks.instanceMatrix.array;
  for(let i=0;i<trunks.count;i++){
    const x=a[i*16+12],z=a[i*16+14];
    if(z>=-491 && z<=-445)expect(Math.abs(x)).toBeGreaterThanOrEqual(10);
  }
});





test("southwest courts remain open between independently roofed wings", async () => {
  const { Group, MeshStandardMaterial } = await import("three");
  const { extendCampus } = await import("../extension");
  const model = new Group();
  extendCampus(model, () => new MeshStandardMaterial());
  const ground = surface(model);
  for (const [x,z] of [[-735,371],[-749,390],[-735,409],[-679,384],[-638,385],
    [-596,384],[-623,364],[-687,330],[-629,319]]) {
    const rise = ground(x,z)! - elevation(x,z);
    expect(rise).toBeGreaterThan(14);
    expect(rise).toBeLessThan(20);
  }
  for (const [x,z] of [[-730,390],[-638,351],[-658,361]]) {
    const base = elevation(x,z);
    expect((ground(x,z) ?? base)-base).toBeLessThan(.5);
  }
});

test("legacy pool vault height above the side roof on both spans", async () => {
  const { Group, MeshStandardMaterial } = await import("three");
  const { extendCampus } = await import("../extension");
  const model = new Group();
  extendCampus(model, () => new MeshStandardMaterial());
  model.userData.elevation=elevation;
  const sample = surface(model);
  const pool = sites.find((t) => t.id === 383143)!;
  const waterBase = elevation(pool.x, pool.z);
  for (const v of [-46, 28]) {
    const ridge = sample(pool.x, pool.z + v)!;
    expect(ridge - waterBase).toBeGreaterThan(18);
    expect(ridge - sample(pool.x + 37, pool.z + v)!).toBeGreaterThan(3);
  }
});
