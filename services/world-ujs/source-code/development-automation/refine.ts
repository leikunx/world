import {gunzipSync} from "node:zlib";
import type {sourceGeometry} from "./mesh";

type Geometry=Awaited<ReturnType<typeof sourceGeometry>>;
type Cut={slot:number,name:string,start:number,count:number};
type Part={slot:number,name:string,start:number,count:number,collision:string,bounds:number[][]};
type Detail={version:number,id:string,glb:string,source:string,stream:string,parts:Part[],cut:Cut[]};

const hash=(bytes:Uint8Array)=>new Bun.CryptoHasher("sha256").update(bytes).digest("hex");

async function load(id:string){
  if(!/^\d{3}$/.test(id))throw Error("Invalid refinement id");
  const path="models/refinements/"+id+"/"+id;
  const meta:Detail=await Bun.file(path+".json").json();
  if(meta.version!==1||meta.id!==id)throw Error("Unexpected refinement "+id);
  const blob=await Bun.file(path+".bin.gz").bytes();
  if(hash(blob)!==meta.stream||hash(await Bun.file(path+".glb").bytes())!==meta.glb||
     hash(await Bun.file(path+"-detail.blend").bytes())!==meta.source)
    throw Error("Re-export Blender source and GLB "+id);
  const data=gunzipSync(blob);
  if(!data.length||data.length%39)throw Error("Invalid face data "+id);
  return {meta,data};
}

export async function refine(input:Geometry){
  const ids:string[]=await Bun.file("models/refinements/active.json").json();
  if(new Set(ids).size!==ids.length)throw Error("Duplicate refinement");
  const overlays=await Promise.all(ids.map(load));
  const n=input.xyz.length/9, total=n+overlays.reduce((sum,r)=>sum+r.data.length/39,0);
  const omit=new Uint8Array(n);
  const xyz=new Int32Array(9*total);
  xyz.set(input.xyz);
  const colors=new Uint8Array(3*total);
  for(let k=0;k<3;k++)colors.set(input.colors.subarray(k*n,(k+1)*n),k*total);
  const exact=input.exact;
  const records:Record<string,string>={};
  const paving:Float32Array[]=[];
  const terrain:{start:number,end:number}[]=[{start:0,end:input.groups[0].count}];
  let offset=n;
  for(const {meta,data} of overlays){
    for(const cut of meta.cut){
      const {slot,name,start,count}=cut,group=input.groups[slot];
      if(!group||name!==group.name||!Number.isInteger(start)||start<0||
         !Number.isInteger(count)||count<=0||start+count>group.count)
        throw Error("Invalid source range "+meta.id);
      for(let j=0;j<count;j++){
        const i=group.start+start+j;
        if(omit[i])throw Error("Overlap "+name);
        omit[i]=1;
      }
    }
    let local=0;
    for(const {slot,name,start,count,bounds,collision} of meta.parts){
      if(!input.groups[slot]||local!==start||!Number.isInteger(count)||count<=0||
         (start+count)*39>data.length)throw Error("Invalid refinement part "+name);
      if(slot===0)terrain.push({start:offset,end:offset+count});
      const pos=new Float32Array(count*9);
      for(let j=0;j<count;j++){
        const i=offset+j;
        for(let k=0;k<9;k++){
          const val=data.readFloatLE(39*start+4*(9*j+k)),axis=k%3;
          if(!Number.isFinite(val)||val<bounds[0][axis]-.001||val>bounds[1][axis]+.001||
             Math.abs(val)*(axis===2?252:30)>=32767)throw Error("Invalid position "+name);
          pos[j*9+k]=val;
        }
        const face=pos.subarray(9*j,9*j+9);
        exact.set(i,face);
        if(collision==="pave")paving.push(face);
        for(let k=0;k<3;k++)colors[k*total+i]=data[39*start+count*36+j*3+k];
      }
      local+=count;
      offset+=count;
    }
    if(local*39!==data.length)throw Error("Unbound refinement faces "+meta.id);
    records[meta.id]=meta.stream;
  }
  // Keep the legacy index stable. Replacements are appended and the deleted
  // ranges are absent from both near and distant views.
  return {xyz,colors,exact,omit,records,terrain,paving,total,faces:total-omit.reduce((s,n)=>s+n,0)};
}

// The original Blender exporter and the independent Python decoder both
// round a half-grid tie to even, including negative coordinates.
export function toGrid(value:number){
  const low=Math.floor(value);
  return value-low===.5?low+(low&1):Math.round(value);
}
