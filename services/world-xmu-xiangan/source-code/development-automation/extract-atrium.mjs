import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {readFileSync,writeFileSync} from "node:fs";
import {freemem,totalmem} from "node:os";
const start=performance.now();
const bytes=readFileSync(new URL("../../models/Dewang-v4-detail.glb",import.meta.url));
const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,"");
const atrium=scene.getObjectByName("Atrium");
if(guideMissing())throw Error("V4 atrium hierarchy changed");
function guideMissing(){return atrium?.children.length!==262}
const shapes=[],parts=[],indices=new Map();
const round=n=>Math.round(n*100000)/100000;
atrium.updateMatrixWorld(true);
for(const mesh of atrium.children){
 const g=mesh.geometry;
 if(!indices.has(g)){
 indices.set(g,shapes.length);
 shapes.push({p:Array.from(g.attributes.position.array,round),i:Array.from(g.index.array)});
 }
 parts.push({shape:indices.get(g),glass:/^(lantern|oculus_31)/.test(mesh.name),matrix:mesh.matrixWorld.toArray().map(round)});
}
const data=JSON.stringify({shapes,parts});
if(data.length>=100000)throw Error("Split dome data");
writeFileSync(new URL("../../models/dewang-atrium.json",import.meta.url),data);
console.log({bytes:data.length,ms:performance.now()-start,peakKiB:process.resourceUsage().maxRSS,systemUsed:1-freemem()/totalmem()});
