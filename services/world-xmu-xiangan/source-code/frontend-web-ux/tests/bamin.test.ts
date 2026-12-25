import { test, expect } from "bun:test";
import { Group, Mesh } from "three";
import { baminGarden, gardenTrees, inGardenWater, onGardenPath } from "../bamin";
import { shores, waterLevels } from "../bamin-layout";
import roads from "../roads.json";
import { elevation } from "../elevation";
test("Bamin entrance paving follows the sign and clears the planting bed",()=>{
  const scene=new Group();
  baminGarden(scene);
  const sign=scene.getObjectByName("BaminEntrance")!;
  const approach=scene.getObjectByName("BaminApproach") as Mesh;
  const lamps=scene.getObjectByName("BaminLampFrames") as Mesh;
  const frame=lamps.geometry.attributes.position;
  const probe=sign.position.clone();
  lamps.updateWorldMatrix(true,false);
  for(let i=0;i<frame.count;i++){
    probe.fromBufferAttribute(frame,i).applyMatrix4(lamps.matrixWorld);
    if(probe.y>elevation(probe.x,probe.z)+.2)continue;
    expect(onGardenPath(probe.x,probe.z,.5)).toBe(false);
    expect(inGardenWater(probe.x,probe.z)).toBe(false);
  }
  const pos=approach.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    expect(onGardenPath(x,z,.001)).toBe(true);
    expect(inGardenWater(x,z)).toBe(false);
  }
  for(const x of [-6,0,6]){
    const p=sign.localToWorld(sign.position.clone().set(x,0,3));
    expect(onGardenPath(p.x,p.z)).toBe(true);
    const bed=sign.localToWorld(sign.position.clone().set(x,0,1.5));
    expect(onGardenPath(bed.x,bed.z)).toBe(false);
  }
});
test("Bamin east causeway has a dry carriageway between the two pools",()=>{
  const road=roads.find(r=>r.points[0][0]===171 && r.points[0][1]===-770)!;
  expect(road.width).toBe(13);
  for(let i=1;i<road.points.length;i++){
    const [x,z]=road.points[i-1], [u,v]=road.points[i];
    for(const side of [-8,0,8]){
      let last=elevation(x+side,z);
      for(let j=z;j>=v;j--){
        const a=x+side+(u-x)*(j-z)/(v-z);
        expect(inGardenWater(a,j)).toBe(false);
        const h=elevation(a,j);
        expect(Math.abs(h-last)).toBeLessThan(.55);
        last=h;
      }
    }
  }
});
test("six mapped Bamin pools, walks and dry tree belts", () => {
  const scene = new Group();
  baminGarden(scene);
  expect(shores.length).toBe(6);
  expect(scene.getObjectByName("BaminWalks")).toBeDefined();
  for (const [i,h] of waterLevels.entries()) {
    const mesh = scene.getObjectByName("BaminWater"+i) as Mesh;
    mesh.geometry.computeBoundingBox();
    expect(mesh.geometry.boundingBox!.min.y).toBeCloseTo(h+.055,3);
    expect(mesh.geometry.boundingBox!.max.y).toBeCloseTo(h+.055,3);
  }
  const trees = gardenTrees();
  expect(trees.length).toBeGreaterThan(0);
  expect(trees.every(([x,z])=>!inGardenWater(x,z) && !onGardenPath(x,z))).toBe(true);
});
