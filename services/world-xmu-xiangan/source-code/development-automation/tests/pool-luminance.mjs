import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import sharp from "sharp";

// Fixed XQFG-6 patches at the fitted camera. These measure local luminance
// only. Neither a scene similarity score nor a substitute for grid capture.
const regions = [
  ["高窗下部",840,404,135,11],
  ["高窗檐下",840,390,135,11],
  ["西窗上部",744,608,62,50],
  ["西窗下部",744,742,62,31],
  ["东窗上部",1055,601,84,50],
  ["东窗下部",1055,742,84,31],
  ["门扇",856,701,134,76],
];
sharp.cache(false);
sharp.concurrency(1);
const root = new URL("../../../test/dataset/004-佘明培游泳馆/01-真实资料/",import.meta.url);
const refs = JSON.parse(await readFile(new URL("资料来源.json",root),"utf8"));
const source = refs.find(r=>r.编号==="XQFG-6");
async function measure(file) {
  const bytes = await readFile(file);
  const hash = createHash("sha256").update(bytes).digest("hex");
  const image = sharp(bytes).removeAlpha().toColourspace("srgb");
  const info = await image.metadata();
  assert.deepEqual([info.width,info.height],[1920,1080]);
  const pixels = await image.extract({left:744,top:390,width:395,height:387}).raw().toBuffer();
  assert.equal(pixels.length,395*387*3);
  const values = {};
  for (const [name,x,y,w,h] of regions) {
    let sum=0;
    for(let j=y;j<y+h;j++) for(let i=x;i<x+w;i++){
      const k=((j-390)*395+i-744)*3;
      sum+=.2126*pixels[k]+.7152*pixels[k+1]+.0722*pixels[k+2];
    }
    values[name]=Math.round(sum/(w*h));
  }
  return {hash,values};
}
const reference=await measure(new URL("正面.jpg",root));
assert.equal(reference.hash,source.sha256);
assert(process.argv.length>2,"Supply fitted 1920x1080 captures");
const results=[];
for(const file of process.argv.slice(2)){
  const {hash,values}=await measure(file);
  assert.notEqual(hash,reference.hash,"Reference is not a game capture");
  const difference=Object.fromEntries(regions.map(([name])=>[name,values[name]-reference.values[name]]));
  results.push({file,hash,values,difference});
}
console.log(JSON.stringify({reference,results},null,2));
