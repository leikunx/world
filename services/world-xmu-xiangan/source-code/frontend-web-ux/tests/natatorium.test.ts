import { expect, test } from "bun:test";
import { Box3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { fitPoolFacade } from "../natatorium";
test("each pool skylight has a raised curb beneath three panels", async () => {
  const { natatorium } = await import("../natatorium");
  const curbs: Box3[] = [], panes: Box3[] = [];
  natatorium(0, -562, (g, color) => {
    if (!["394348", "75adbc", "96d5de"].includes(color)) return;
    g.computeBoundingBox();
    const b = g.boundingBox!;
    if (b.min.y < 18) return;
    if (color === "394348") curbs.push(b);
    else panes.push(b);
  });
  expect(curbs.length).toBe(108);
  expect(panes.length).toBe(324);
  for (const b of curbs) {
    expect(panes.filter(p => p.min.x > b.min.x && p.max.x < b.max.x &&
      p.min.z > b.min.z && p.max.z < b.max.z).length).toBe(3);
  }
});

test("both pool vaults meet their gables at every roof vertex", async () => {
  const { natatorium } = await import("../natatorium");
  const roofs: Map<number,Map<number,number>>[] = [];
  const gables: {z:number; top:Map<number,number>}[] = [];
  natatorium(0,-562,(g,color)=>{
    if (color !== "999ca4" && color !== "a3a6ae") return;
    const p = g.attributes.position;
    const rows = new Map<number,Map<number,number>>();
    for (let i=0;i<p.count;i++) {
      const x=p.getX(i), z=p.getZ(i);
      const row = rows.get(z) ?? new Map<number,number>();
      row.set(x, Math.max(row.get(x) ?? -Infinity,p.getY(i)));
      rows.set(z,row);
    }
    if (color === "a3a6ae") roofs.push(rows);
    else for (const [z,top] of rows)
      if (top.has(-41) && top.has(41)) gables.push({z,top});
  });
  expect(roofs.length).toBe(2);
  // Both faces of all four gables must meet the roof at that same z.
  expect(gables.length).toBe(8);
  for (const {z,top} of gables) {
    expect(top.size).toBe(42);
    const rows=roofs.find(r=>Math.min(...r.keys())<=z && Math.max(...r.keys())>=z)!;
    const before=Math.max(...[...rows.keys()].filter(v=>v<=z));
    const after=Math.min(...[...rows.keys()].filter(v=>v>=z));
    for (const [x,y] of top) {
      const a=rows.get(before)!.get(x)!, b=rows.get(after)!.get(x)!;
      expect(y).toBe(a+(b-a)*(z-before)/(after-before||1));
    }
  }
});
test("pool entrance assembly stays centered and fins clear the opening", async () => {
  const file = new URL("../../../models/pool-facade.glb", import.meta.url);
  const { scene } = await new GLTFLoader().parseAsync(await Bun.file(file).arrayBuffer(), "");
  fitPoolFacade(scene);
  const bounds = (key: string) => new Box3().setFromObject(scene.getObjectByName("Pool_" + key)!);
  for (const key of ["Mullions", "Transoms", "Piers", "Pier_caps", "Truss", "Joists"]) {
    const { min, max } = bounds(key);
    expect((min.x + max.x) / 2).toBeCloseTo(0, 1);
  }
  const bars = bounds("Clerestory");
  expect(scene.getObjectByName("Pool_Eave_ribs")!.visible).toBe(false);
  for (const key of ["Pool_Skylight_ribs", "Pool_Skylight_rails"]) {
    const mesh = scene.getObjectByName(key) as import("three").Mesh;
    const geometry = mesh.geometry;
    fitPoolFacade(scene);
    expect(mesh.geometry).toBe(geometry);
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const gap = p.getY(i) - (20.75 - 1.16 * (p.getX(i) / 41) ** 2);
      if (!(gap > 0.19 && gap < 0.33)) throw Error(key + " clearance " + gap);
    }
  }
  expect(bars.min.y).toBeCloseTo(14.9, 4);
  expect(bars.max.y).toBeCloseTo(16.2, 4);
  expect(bars.min.z).toBeGreaterThan(70.22);
  for (const key of ["Fin_mullions", "Sun_shades"]) {
    const { min, max } = bounds(key);
    expect(min.x).toBeGreaterThan(10);
    expect(max.x).toBeLessThan(39);
  }
});

test("pool fascia is closed and faces outward along the rolled edge", async () => {
  const { natatorium } = await import("../natatorium");
  let count = 0;
  natatorium(0, 0, (g, color) => {
    if (color !== "d4d6d5") return;
    count++;
    const edges = new Map<string, number>();
    const index = g.index!;
    for (let i = 0; i < index.count; i += 3) {
      for (let k = 0; k < 3; k++) {
        const a = index.getX(i + k),
          b = index.getX(i + ((k + 1) % 3));
        const key = [Math.min(a, b), Math.max(a, b)].join(",");
        edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1));
      }
    }
    expect([...edges.values()].every((v) => v === 0)).toBe(true);
    for (let i = 1; i < 82; i++) {
      expect(g.attributes.normal.getZ(i * 10 + 4)).toBeGreaterThan(0.5);
      expect(g.attributes.normal.getY(i * 10 + 1)).toBeLessThan(-0.5);
    }
  });
  expect(count).toBe(1);
});

test("rolled metal joints stay just outside the curved fascia across the full span", async () => {
  const { natatorium } = await import("../natatorium");
  let lip: import("three").BufferGeometry | undefined;
  let checked = 0;
  natatorium(0, -562, (g, color) => {
    if (color === "d4d6d5") lip = g;
    if (color !== "777c80") return;
    const p = g.attributes.position, surface = lip!.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const col = p.getX(i) + 41;
      const j = Math.floor((i % 42) / 6) + [0, 0, 1, 0, 1, 1][i % 6];
      const k = 10 * Math.floor(col) + j;
      const y = surface.getY(k) + (col % 1) * (surface.getY(k + 10) - surface.getY(k));
      const gap = Math.hypot(p.getY(i) - y, p.getZ(i) - surface.getZ(k));
      if (!(gap > 0.005 && gap < 0.007)) throw Error("joint gap at vertex " + i);
      checked++;
    }
  });
  expect(checked).toBe(103 * 42);
});

test("pool sign remains visible through the shell and GLB from the photo station", async () => {
  const { natatorium } = await import("../natatorium");
  const { Raycaster, Mesh, MeshBasicMaterial, DoubleSide, Vector3 } = await import("three");
  const file = new URL("../../../models/pool-facade.glb", import.meta.url);
  const { scene } = await new GLTFLoader().parseAsync(await Bun.file(file).arrayBuffer(), "");
  fitPoolFacade(scene);
  const material = new MeshBasicMaterial({ side: DoubleSide });
  natatorium(0, 0, (geometry, color) => {
    const mesh = new Mesh(geometry, material);
    mesh.name = color;
    scene.add(mesh);
  });
  scene.updateMatrixWorld(true);
  const eye = new Vector3(0, 2.25, 110);
  for (let i = 0; i < 6; i++)
    for (const dy of [-0.45, 0, 0.45]) {
      const target = new Vector3(((112 + i * 160 - 512) * 11.5) / 1024, 11.14 + dy, 70.76);
      const ray = new Raycaster(
        eye,
        target.clone().sub(eye).normalize(),
        0,
        eye.distanceTo(target) - 0.001,
      );
      const hits = ray.intersectObject(scene, true);
      expect(hits.map((hit) => hit.object.name)).toEqual([]);
    }
});

test("XQFG-6 entrance has four leaves, paired pulls and no pale grid across the south glass", async () => {
  const { natatorium } = await import("../natatorium");
  const doors: number[] = [],
    handles: number[] = [];
  natatorium(0, 0, (g, color) => {
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    if (color === "243740") doors.push((min.x + max.x) / 2);
    if (color === "cbd1d4") {
      handles.push((min.x + max.x) / 2);
      expect(min.z).toBeGreaterThan(70.74);
    }
    if (color === "e1ded6" && min.y < 10 && max.z > 70.4) expect(min.z).toBeLessThan(69);
  });
  expect(doors.length).toBe(4);
  doors.forEach((x, i) => expect(x).toBeCloseTo((i - 1.5) * 1.25, 6));
  expect(handles.length).toBe(4);
  for (let i = 0; i < 4; i++) expect(Math.abs(handles[i] - doors[i])).toBeLessThan(0.625);
});

test("pool brick courses stay aligned on returns and alternate by half a brick", async () => {
  const { poolBrickMap, poolBrickUV } = await import("../pool-brick");
  const { BoxGeometry, RepeatWrapping } = await import("three");
  const map = poolBrickMap();
  expect(map.wrapS).toBe(RepeatWrapping);
  expect(map.wrapT).toBe(RepeatWrapping);
  const red = (x: number, y: number) => map.image.data[4 * (x + y * map.image.width)];
  for (let y = 1; y < 288; y += 12) {
    const odd = Math.floor(y / 12) % 2;
    expect(red(20 * odd, y)).toBeLessThan(red(20 * (1 - odd), y));
  }
  const { position, normal, uv } = poolBrickUV(
    new BoxGeometry(78, 13.8, 90).translate(0, 6.9, -537),
  ).attributes;
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(normal.getY(i)) > 0.5) continue;
    expect(uv.getY(i) * 1.8).toBeCloseTo(position.getY(i), 4);
    expect(uv.getX(i) * 2).toBeCloseTo(
      Math.abs(normal.getX(i)) > 0.5 ? position.getZ(i) : position.getX(i),
      4,
    );
  }
  map.dispose();
});

test("pool stone joints stay on both Sculta piers above the bases", async () => {
  const { natatorium } = await import("../natatorium");
  const counts = [0, 0];
  natatorium(0, 0, (geometry, color) => {
    if (color !== "858783") return;
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    const x = (min.x + max.x) / 2;
    expect(Math.abs(x)).toBeCloseTo(3.6, 4);
    expect(max.z).toBeCloseTo(71.266, 4);
    expect(min.y).toBeGreaterThan(1.3);
    expect(max.y).toBeLessThan(8.2);
    counts[Number(x > 0)]++;
  });
  expect(counts).toEqual([9, 9]);
});

test("stone joints face the player and sky along all three stair edges", async () => {
  const { natatorium } = await import("../natatorium");
  let strips = 0;
  natatorium(0, -562, (g, color) => {
    if (color !== "777974") return;
    const n = g.getAttribute("normal"),
      p = g.getAttribute("position");
    for (let i = 0; i < p.count; i += 12) {
      expect(n.getY(i)).toBeCloseTo(1);
      expect(n.getZ(i + 6)).toBeCloseTo(1);
      expect(p.getY(i)).toBeCloseTo(0.452 - 0.1 * Math.floor(strips / 7), 4);
      strips++;
    }
  });
  expect(strips).toBe(21);
});
test("XQFG-6 east slots align with the retained Sculta fins on repeated load", async () => {
  const { natatorium } = await import("../natatorium");
  const file = new URL("../../../models/pool-facade.glb", import.meta.url);
  const {scene} = await new GLTFLoader().parseAsync(await Bun.file(file).arrayBuffer(), "");
  const source = scene.clone();
  fitPoolFacade(scene);
  fitPoolFacade(scene);
  const slots: Box3[] = [];
  natatorium(0,0,(g,c)=>{
    if(c!=="334956") return;
    g.computeBoundingBox();
    slots.push(g.boundingBox!);
  });
  expect(slots.length).toBe(2);
  for (const key of ["Pool_Fin_mullions","Pool_Sun_shades"]) {
    const bounds = new Box3().setFromObject(scene.getObjectByName(key)!);
    expect(bounds.min.x).toBeCloseTo(slots[0].min.x,0);
    expect(bounds.max.x).toBeCloseTo(slots[1].max.x,0);
    expect(bounds.min.z).toBeGreaterThan(slots[0].max.z);
    expect(new Box3().setFromObject(source.getObjectByName(key)!).min.x).toBeLessThan(8);
  }
});
test("pool glazing retains shaded upper panes, bright sky and a darker ground reflection", async () => {
  const {natatorium,isPoolGlass,poolGlazing,poolGlassMaterial}=await import("../natatorium");
  const material=poolGlassMaterial();
  expect(material.vertexColors).toBe(true);
  let bands=0, leaves=0;
  natatorium(0,0,(g,c)=>{
    if(!isPoolGlass(c))return; if(c==="243740") leaves++;
    const {position,color}=poolGlazing(g,c).attributes;
    expect(color.count).toBe(position.count);
    const {min,max}=g.boundingBox!;
    const samples=[0,0,0],counts=[0,0,0];
    for(let i=0;i<color.count;i++){
      const level=(position.getY(i)-min.y)/(max.y-min.y);
      const bin=level<.3?0:level>.7?2:1;
      counts[bin]++;
      samples[bin]+=color.getZ(i);
    }
    const [low,mid,high]=samples.map((s,i)=>s/counts[i]);
    if(c==="273d47"){
      expect(low).toBeGreaterThan(mid);
      expect(mid).toBeGreaterThan(high);
      bands++;
    } else {
      expect(high).toBeGreaterThan(mid);
      expect(mid).toBeGreaterThan(low);
    }
  });
  expect(bands).toBe(7); expect(leaves).toBe(4);
});
