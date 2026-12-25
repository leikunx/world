import { expect, test } from "bun:test";
import { readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { terrainMesh } from "../../frontend-web-ux/terrain";

test("实际地形逐三角面保留顶点顺序、位置、颜色和边缘孔洞",async()=>{
  const root=resolve(import.meta.dir,"../../../dist/client/assets");
  const file=(name:string)=>Bun.file(resolve(root,name));
  const atlas=await file((await readdir(root)).find(n=>n.startsWith("atlas-"))!).json();
  const bytes=gunzipSync(Buffer.concat(await Promise.all(atlas.terrain.map((n:string)=>file(n).bytes()))));
  const grid=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2);
  const {pos,colors,indices}=terrainMesh(grid);
  let vertices=0;
  for(let i=0;i<grid.length-181;i++){
    if(i%180===179)continue;
    for(const ids of [[i,i+1,i+180],[i+1,i+181,i+180]]){
      if(ids.some(j=>grid[j]===-32000))continue;
      for(const j of ids){
        const k=indices[vertices++]*3;
        if(pos[k]!==j%180*10-900||pos[k+1]!==Math.floor(j/180)*10-850||
           pos[k+2]!==Math.fround((grid[j]-240)/252)||
           colors[k]!==132||colors[k+1]!==157||colors[k+2]!==94)throw Error("Terrain vertex "+vertices);
      }
    }
  }
  expect(vertices).toBe(indices.length);
  expect(3*vertices).toBeGreaterThan(pos.length);
  expect(()=>terrainMesh(grid.subarray(1))).toThrow();
});
