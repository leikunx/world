import { test, expect } from "bun:test";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Mesh, Vector3, Raycaster } from "three";
import { diningPortal, fitDiningScreen } from "../siyuan-screen";

test("both Sculta springings meet the capitals and the approach remains clear",async()=>{
  const bytes=await Bun.file(new URL("../../../models/siyuan-v2.glb",import.meta.url)).arrayBuffer();
  const {scene}=await new GLTFLoader().parseAsync(bytes,"");
  const arch=scene.getObjectByName("xa_portal") as Mesh;
  const pos=arch.geometry.attributes.position;
  const portal=diningPortal();
  portal.updateMatrixWorld();
  const down=new Vector3(0,-1,0);
  const sides=new Set<number>();
  for(let i=0;i<pos.count;i++){
    const p=new Vector3().fromBufferAttribute(pos,i);
    if(p.y>5.16)continue;
    sides.add(Math.sign(p.x));
    const hit=new Raycaster(new Vector3(p.x,6,p.z),down).intersectObject(portal)[0];
    expect(hit.point.y).toBeGreaterThanOrEqual(p.y);
  }
  expect([...sides].sort()).toEqual([-1,1]);
  for(let x=-5;x<=5;x+=.25)
    expect(new Raycaster(new Vector3(x,8,35),down).intersectObject(portal)).toHaveLength(0);
});

test("Siyuan upper screen clears glazing and stays under the eave",async()=>{
  const bytes=await Bun.file(new URL("../../../models/siyuan-detail.glb",import.meta.url)).arrayBuffer();
  const {scene}=await new GLTFLoader().parseAsync(bytes,"");
  fitDiningScreen(scene);
  scene.updateMatrixWorld();
  const mesh=scene.getObjectByName("xa_dining_screen") as Mesh;
  const position=mesh.geometry.attributes.position;
  const p=new Vector3();
  expect(position.count).toBeGreaterThan(0);
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
    expect(Math.hypot(p.x/25.88,p.z/33.88)).toBeGreaterThan(1);
    expect(Math.hypot(p.x/26.95,p.z/34.95)).toBeLessThan(1);
    expect(p.y).toBeGreaterThan(10.15);
    expect(p.y).toBeLessThan(13);
  }
});
