import { rows, side } from "../frontend-web-ux/surface";
import { decodeMesh } from "../frontend-web-ux/mesh";
import { terrainMesh } from "../frontend-web-ux/terrain";
import { sourceGeometry, encodeMesh } from "./mesh";
import { clearPaving } from "./clear-paving";
import { refine, toGrid } from "./refine";
import { mkdir, rm, readdir } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { CompressionCache, gzipModel } from "@libraries/development-automation";
const cache = new CompressionCache();
const source = "source-code/frontend-web-ux";
const output = "dist/client";
const assets = output + "/assets/";
const hash = (b:Uint8Array) => new Bun.CryptoHasher("sha256").update(b).digest("hex").slice(0,8);
await rm(output,{recursive:true,force:true});
await mkdir(assets,{recursive:true});
async function asset(key:string, bytes:Uint8Array, ext="bin"){
  if(bytes.length>=100000) throw Error(key+" exceeds budget: "+bytes.length);
  const name=key+"-"+hash(bytes)+"."+ext;
  await Bun.write(assets+name,bytes);
  return name;
}
async function parts(key:string,raw:Uint8Array){
  const packed=gzipModel(raw,cache.model);
  const names:string[]=[];
  for(let i=0;i<packed.length;i+=96000)
    names.push(await asset(key,packed.subarray(i,i+96000)));
  const restored=gunzipSync(Buffer.concat(await Promise.all(names.map(n=>Bun.file(assets+n).bytes()))));
  if(!restored.equals(raw))throw Error("Reassembly failed "+key);
  return names;
}
const image=await asset("campus",await Bun.file(source+"/campus.webp").bytes(),"webp");
const ground=gunzipSync(await Bun.file("models/ground.bin.gz").bytes());
if(ground.length!==1800**2)throw Error("surface");
const height=(x:number,y:number)=>ground[(Math.round(y)+850)*1800+Math.round(x)+900];
const index=await Bun.file("test/dataset/索引.json").json();
const places=[];
const viewpoints:Record<string,unknown[]>={};
for(const row of index.地点){
  const folder="test/dataset/"+row.目录+"/";
  const location=await Bun.file(folder+"地点.json").json();
  if(!location.位置)continue;
  const root=folder+"02-标准视图/";
  viewpoints[row.编号]=await Promise.all((await readdir(root,{withFileTypes:true})).filter(e=>e.isDirectory()).map(e=>e.name).sort().map(async name=>{
    const c=await Bun.file(root+name+"/相机参数.json").json();
    return [name,c.位置,c.目标,c.上方向,c.正交高度];
  }));
  const box=await Bun.file(folder+"03-建筑结构/模型几何.json").json();
  // Keep dataset cameras and dimensions intact. Choose the exported footprint
  // (excluding connecting paths) for the live label, proximity and approach.
  let [x,y,z]=location.位置;
  let [w,d,h]=box.包围尺寸;
  if (["018", "019", "024", "028", "253", "255", "259"].includes(row.编号)) {
    const meta = await Bun.file("models/refinements/"+row.编号+"/"+row.编号+".json").json();
    const parts = meta.parts.filter((p: { slot: number, name: string }) => {
      // Limit the menu to the actual feature. The waterway also owns the
      // terrain patch, nearby plantings and the separate eastern pool.
      if (row.编号 === "024") return p.name.startsWith("024-01 ");
      if (row.编号 === "028") return /^028-0[23] /.test(p.name);
      return p.slot !== 207;
    });
    if (!parts.length) throw Error("Missing model footprint "+row.编号);
    const limits = [0, 1, 2].map(axis => {
      const lo = Math.min(...parts.map((p: {bounds:number[][]}) => p.bounds[0][axis]));
      const hi = Math.max(...parts.map((p: {bounds:number[][]}) => p.bounds[1][axis]));
      return [(lo+hi)/2, hi-lo];
    });
    [x,y,z] = limits.map(a=>a[0]);
    [w,d,h] = limits.map(a=>a[1]);
  }
  let [a,b]=({ "001":[308,-510],"003":[-452,-581],"002":[-397,-253],"004":[-424,-480],
    "005":[350,-761],"006":[337,-653],
    "015":[249,-488],"018":[-572,340],"019":[-516,336],"020":[439,-744],"024":[383,-689],"028":[485,-590],
    "253":[529,-616],"255":[532,-645],"259":[536,-675],"034":[49,-465] } as Record<string,number[]>)[row.编号]??[x,y-d/2-9];
  find:for(let r=0;r<180;r++)for(let i=0;i<24;i++){
    const angle=i*Math.PI/12,xx=Math.round(a+r*Math.cos(angle)),yy=Math.round(b+r*Math.sin(angle));
    if([0,1,-1].every(n=>height(xx+n,yy)&&height(xx,yy+n))){a=xx;b=yy;break find}
  }
  if(!height(a,b))throw Error(row.目录);
  places.push([row.编号,row.名称,x,y,z,w,d,h,a,b,location.类型]);
}
const data=(await Bun.file("not-code/resources/viewer-data/校园.js").text()).trim();
const [levels,encoded]=JSON.parse(data.slice(data.indexOf("=")+1).replace(/;$/,""));
const bytes=gunzipSync(Buffer.from(encoded,"base64"));
const n=levels.reduce((a:number,b:number)=>a+b,0);
if(bytes.length!==21*n)throw Error("mesh");
const landGrid=new Int16Array(180*180).fill(-32000);
const {xyz:coords,colors,exact,omit,records,terrain,paving,total,faces}=await refine(await sourceGeometry(bytes,n));
let surfaceIndex=0;
const bins=new Map<string,number[]>(),coarse=new Uint8Array(total);
const v=new Int16Array(9);
const signed=(x:number)=>x<<16>>16;
for(let j=0;j<total;j++){
  if(j<n&&omit[j])continue;
  if(j>=n){
    const p=exact.get(j)!;
    for(let k=0;k<9;k++)v[k]=toGrid(p[k]*(k%3===2?252:30));
  }else for(let k=0;k<9;k++){
    const o=k*2*n+j;
    v[k]=signed(bytes[o]+256*bytes[o+n]+(k>=3?v[k%3]:0));
  }
  const x=(v[0]+v[3]+v[6])/90,y=(v[1]+v[4]+v[7])/90;
  while(surfaceIndex<terrain.length && j>=terrain[surfaceIndex].end)surfaceIndex++;
  if(surfaceIndex<terrain.length && j>=terrain[surfaceIndex].start){
    for(let k=0;k<9;k+=3){
      const ix=Math.round(v[k]/300)+90,iy=Math.round(v[k+1]/300)+85;
      if(ix>=0&&ix<180&&iy>=0&&iy<180)landGrid[iy*180+ix]=Math.max(landGrid[iy*180+ix],v[k+2]);
    }
  }
  const key=Math.floor(x/150)+","+Math.floor(y/150);
  if(!bins.has(key))bins.set(key,[]);
  bins.get(key)!.push(j);
  const a=(v[3]-v[0])/30,b=(v[4]-v[1])/30,c=(v[5]-v[2])/252;
  const d=(v[6]-v[0])/30,e=(v[7]-v[1])/30,f=(v[8]-v[2])/252;
  const area=Math.hypot(b*f-c*e,c*d-a*f,a*e-b*d);
  if(area>22 || Math.max(Math.abs(a),Math.abs(b),Math.abs(d),Math.abs(e))>65)coarse[j]=1;
}
clearPaving(landGrid,paving);
const tiles:Record<string,string[]>={};
const overview:number[]=[],ranges:Record<string,number>={};
for(const [key,ids] of bins){
  tiles[key]=await parts("tile",encodeMesh(ids,coords,colors,exact));
  const start=overview.length;
  for(const id of ids)if(coarse[id])overview.push(id);
  ranges[key]=overview.length-start;
}
const hero=await parts("hero",await Bun.file("models/hero.glb").bytes());
const skyImage=await asset("sky",await Bun.file(source+"/sky.webp").bytes(),"webp");
const views=await parts("views",Buffer.from(JSON.stringify(viewpoints)));
const water=await parts("water",gunzipSync(await Bun.file("models/water.bin.gz").bytes()));
const stairs:number[][]=await Bun.file("models/stairs.json").json();
let lastEnd=0;
for(const [begin,end] of stairs){
  if(!Number.isInteger(begin)||!Number.isInteger(end)||begin<lastEnd||end<=begin||
     end>ground.length||ground.subarray(begin,end).includes(0))throw Error("Invalid exterior stair grid");
  lastEnd=end;
}
// Each entry is a complete member. The independent route checkers read
// the concatenated gzip stream, while the browser only asks for nearby rows.
const surface:string[]=[];
for(let at=0;at<ground.length;at+=rows*side){
  const band=ground.subarray(at,at+rows*side);
  const packed=gzipModel(band,cache.model);
  const name=await asset("land",packed);
  if(!gunzipSync(await Bun.file(assets+name).bytes()).equals(band))throw Error("Land band mismatch");
  surface.push(name);
}
// Match Three.js BufferGeometry.computeBoundingSphere for the static meshes.
function sphere(xyz:Float32Array){
  const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<xyz.length;i++){
    const k=i%3;
    low[k]=Math.min(low[k],xyz[i]);
    high[k]=Math.max(high[k],xyz[i]);
  }
  const [x,y,z]=low.map((v,k)=>(v+high[k])*.5);
  let r2=0;
  for(let i=0;i<xyz.length;i+=3)
    r2=Math.max(r2,(x-xyz[i])**2+(y-xyz[i+1])**2+(z-xyz[i+2])**2);
  if(!Number.isFinite(r2)||r2<=0)throw Error("Invalid bounding volume");
  return [x,y,z,Math.sqrt(r2)];
}
const base=encodeMesh(overview,coords,colors,exact);
const bounds={base:sphere(decodeMesh(base).pos),hills:sphere(terrainMesh(landGrid).pos)};
const map={format:"UJS4",records,stairs,ranges,water,views,skyImage,hero,terrain:await parts("hill",new Uint8Array(landGrid.buffer)),places,tiles,overview:await parts("base",base),surface,bounds};
const bundle=await Bun.build({entrypoints:[source+"/world.js"],target:"browser",minify:true});
if(!bundle.success)throw new AggregateError(bundle.logs);
const modules=await parts("engine",new Uint8Array(await bundle.outputs[0].arrayBuffer()));
const loader=await Bun.build({entrypoints:[source+"/boot.ts"],target:"browser",minify:true,
  define:{engineFiles:JSON.stringify(modules)}});
if(!loader.success)throw new AggregateError(loader.logs);
const script=await asset("world",new Uint8Array(await loader.outputs[0].arrayBuffer()),"js");
const config=await asset("atlas",Buffer.from(JSON.stringify(map)));
const html=(await Bun.file(source+"/index.html").text()).replaceAll("@image",image).replace("@script",script).replace("@config",config);
if(Buffer.byteLength(html)>=100000)throw Error("HTML");
await Bun.write(output+"/index.html",html);
cache.finish();
console.log(places.length,"places",faces,"triangles",overview.length,"overview",bins.size,"tiles");
