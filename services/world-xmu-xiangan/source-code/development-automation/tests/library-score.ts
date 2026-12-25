import { PNG } from "pngjs";
import { similarity } from "../similarity";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [dir, limit="0.9"] = process.argv.slice(2);
const threshold = Number(limit);
if(!dir || !(threshold > 0 && threshold <= 1)) throw Error("Expected capture directory and threshold");
const base = "test/dataset/001-德旺图书馆/";
const map = JSON.parse(readFileSync(base+"01-真实资料/资料来源.json","utf8"))
  .find((s:{编号:string})=>s.编号==="MAP-XA02");
const [x,y] = JSON.parse(readFileSync(base+"02-标准视图/03-校图斜视/相机参数.json","utf8")).格网起点;
const ref = PNG.sync.read(readFileSync(map.路径));
const game = PNG.sync.read(readFileSync(join(dir,"grid.png")));
for(const image of [ref,game]) if(image.width!==1024 || image.height!==1024) throw Error("Expected 4x4 tiles");
const scores:Record<string,number>={};
for(let j=0;j<4;j++) for(let i=0;i<4;i++){
  const id="19-"+(x+i)+"-"+(y+j);
  const source=map.瓦片.find((t:{id:string})=>t.id===id);
  if(!source)throw Error("Missing "+id);
  const crop=new PNG({width:256,height:256});
  PNG.bitblt(ref,crop,i*256,j*256,256,256,0,0);
  scores[id]=similarity(crop.data,game.data,i*256,j*256,1024);
}
const passed=Object.values(scores).filter(v=>v>=threshold).length;
const digest=createHash("sha256").update(ref.data).digest("hex");
if(digest!==map.像素摘要) throw Error("Reference mosaic drift");
writeFileSync(join(dir,"library-scores.json"),JSON.stringify({threshold,passed,digest,scores},null,2));
console.log({passed,min:Math.min(...Object.values(scores)),max:Math.max(...Object.values(scores))});
if(passed!==16)process.exitCode=1;
