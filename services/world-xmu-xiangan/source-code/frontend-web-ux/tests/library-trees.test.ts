import {test,expect} from "bun:test";
import {libraryTrees} from "../grove";
import {corridors} from "../walkways";
import {nearCollegeRoad} from "../terrain";
import {squareFootprint} from "../dewang-square";
import {Group, Scene} from "three";
import {library} from "../library";
import {surface} from "../ground";
import {elevation} from "../elevation";

test("XA02 planting clears walls, paths and the lake plaza",async()=>{
  const model=new Group();
  await library(model,new Scene(),null);
  const ground=surface(model);
  const rows=libraryTrees();
  expect(rows.length).toBeGreaterThan(30);
  for(const [x,z] of rows) {
    expect(nearCollegeRoad(x,z)||squareFootprint(x,z)).toBe(false);
    for(const [dx,dz] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
      const hit=ground(x+dx,z+dz);
      expect(hit===null || hit<elevation(x,z)+1.5, [x,z,hit].join(",")).toBe(true);
    }
    for(const path of corridors)for(let i=1;i<path.length;i++){
      const a=path[i-1], b=path[i], u=b.x-a.x,v=b.z-a.z;
      const t=Math.max(0,Math.min(1,((x-a.x)*u+(z-a.z)*v)/(u*u+v*v||1)));
      expect(Math.hypot(x-a.x-u*t,z-a.z-v*t),[x,z].join(",")).toBeGreaterThan(1.5);
    }
  }
});
