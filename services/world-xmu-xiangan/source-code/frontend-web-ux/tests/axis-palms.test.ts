import {expect,test} from "bun:test";
import {InstancedMesh,Matrix4,Vector3} from "three";
import {palmOverview,palmRows} from "../axis-palms";
import {onStairs} from "../south-axis";
import {fixture} from "../obstacles";
import {promenade} from "../promenade";

test("south axis palm crowns coincide at both detail levels and leave both flights clear",()=>{
  const proxy=palmOverview().children[1] as InstancedMesh;
  const near=promenade().children.at(-1) as InstancedMesh;
  const crown=(mesh:InstancedMesh,i:number)=>{
    const m=new Matrix4();
    mesh.getMatrixAt(i,m);
    return new Vector3().setFromMatrixPosition(m);
  };
  expect(proxy.count).toBe(42*14);
  expect(near.count).toBe(42*16);
  for(const [i,{x,z}] of palmRows.flat().entries()){
    expect(crown(proxy,i*14).distanceTo(crown(near,i*16))).toBeLessThan(.001);
    if(z<200){
      expect(onStairs(x,z)).toBe(false);
      expect(fixture(x,z)).toBe(true);
      expect(fixture(-67,z)).toBe(false);
    }
  }
});
