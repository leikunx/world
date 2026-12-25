import { expect, test } from "bun:test";
import { Group, Mesh, MeshStandardMaterial, Texture, Vector3 } from "three";
import { extendCampus } from "../extension";
import { finish } from "../materials";

test("Boxue roof slopes share tile maps and preserve three metres per repeat",async()=>{
  const model=new Group();
  extendCampus(model,()=>new MeshStandardMaterial());
  const roofs=["d06043","c45438","b45031"].map(key=>
    model.getObjectByName("Building"+key) as Mesh<any,MeshStandardMaterial>);
  const textures=new Map<string,Texture>();
  await finish(model,{async loadAsync(path){
    const texture=new Texture();
    textures.set(path,texture);
    return texture;
  }});
  for(const roof of roofs){
    expect(roof.material.map).toBe(textures.get("/materials/clay_roof_tiles_diff_1k.jpg")!);
    expect(roof.material.normalMap).toBe(textures.get("/materials/clay_roof_tiles_nor_gl_1k.jpg")!);
  }
  expect(roofs[0].material).not.toBe(roofs[2].material);
  for(const roof of roofs.slice(0,2)){
    const {position,normal,uv}=roof.geometry.attributes;
    const sides=new Set<number>();
    for(let i=0;i<position.count;i+=4){
      if(normal.getY(i)<.8)continue;
      sides.add(Math.sign(roof===roofs[0]?normal.getZ(i):normal.getX(i)));
      const p=new Vector3().fromBufferAttribute(position,i);
      for(const j of [i+1,i+2]){
        const metres=p.distanceTo(new Vector3().fromBufferAttribute(position,j));
        const repeats=Math.hypot(uv.getX(i)-uv.getX(j),uv.getY(i)-uv.getY(j));
        expect(3*repeats).toBeCloseTo(metres,3);
      }
    }
    expect([...sides].sort()).toEqual([-1,1]);
  }
});
