import {expect,test} from "bun:test";
import {Box3,Mesh} from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {fitAiqiuFacade,aiqiuRoofHeight} from "../aiqiu";

test("Aiqiu vault follows GLB standing seams and clears vent caps",async()=>{
  const file=new URL("../../../models/aiqiu-facade.glb",import.meta.url);
  const {scene}=await new GLTFLoader().parseAsync(await Bun.file(file).arrayBuffer(),"");
  for(const [name,min,max] of [["Standing_seams",-.1,.16],["Vent_caps",.3,.7]] as const){
    const p=(scene.getObjectByName(name) as Mesh).geometry.attributes.position;
    let low=Infinity,high=-Infinity;
    for(let i=0;i<p.count;i++){
      const delta=p.getY(i)-aiqiuRoofHeight(p.getX(i),p.getZ(i));
      low=Math.min(low,delta);
      high=Math.max(high,delta);
    }
    expect(p.count).toBeGreaterThan(0);
    expect(low).toBeGreaterThan(min);
    expect(high).toBeLessThan(max);
  }
});

test("Aiqiu capitals meet the brick piers below the 17.35 m fascia",async()=>{
  const file=new URL("../../../models/aiqiu-facade.glb",import.meta.url);
  const {scene}=await new GLTFLoader().parseAsync(await Bun.file(file).arrayBuffer(),"");
  const blades=scene.getObjectByName("Gable_louvers") as Mesh;
  const glass=blades.material;
  fitAiqiuFacade(scene);
  expect(blades.material).not.toBe(glass);
  expect(glass).toMatchObject({name:"354957"});
  expect(blades.material).toMatchObject({roughness:0.64});
  const bounds=(name:string)=>new Box3().setFromObject(scene.getObjectByName(name)!);
  const cap=bounds("Capitals");
  expect(cap.min.y).toBeCloseTo(bounds("Brick_piers").max.y,4);
  expect(cap.max.y).toBeGreaterThan(16.5);
  expect(cap.max.y).toBeLessThanOrEqual(17.35);
});

test("south gable infill keeps shadow gaps and clears roof and Sculta blades",async()=>{
  const {aiqiu}=await import("../aiqiu");
  let count=0;
  aiqiu(0,0,(g,color)=>{
    if(color!=="d9dad8")return;
    g.computeBoundingBox();
    const {min,max}=g.boundingBox!;
    expect(min.z).toBeGreaterThan(38);
    expect(max.z).toBeLessThan(38.65);
    expect(min.y).toBeGreaterThan(17.87+count*.86);
    expect(max.y).toBeLessThan(18.39+count*.86);
    expect(max.y).toBeLessThan(aiqiuRoofHeight(max.x,38));
    count++;
  });
  expect(count).toBe(6);
});
