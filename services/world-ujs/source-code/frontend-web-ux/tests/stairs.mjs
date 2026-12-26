// Reproduce the flight of steps from the same ordinary, temporary approach
// save for every transport mode. No camera or altitude overrides during play.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { startBackend } from "../../backend-service/index.ts";

const [manifest,client,output,...places]=process.argv.slice(2);
if(!output)throw Error("Pass Playwright manifest, client directory and empty run path");
const gym=places[0]==="--gym";
if(gym)places.shift();
const filename=gym?"体育馆楼梯复测.json":"室外楼梯复测.json";
const plan=JSON.parse(readFileSync(resolve(import.meta.dir,"../../../test/dataset",filename),"utf8"));
const lanes=plan.通道.filter(c=>!places.length||places.includes(c.地点));
if(!lanes.length||places.some(p=>!lanes.some(l=>l.地点===p)))throw Error("Unknown staircase");
const {chromium}=createRequire(resolve(manifest))("playwright");
mkdirSync(output);
const browser=await chromium.launch({channel:process.env.CHANNEL||"msedge",headless:true});
const server=await startBackend(resolve(client),0);
const rows=[];
try{
 for(const c of lanes)for(const [mode,key] of [["walk",null],["car","e"],["moto","b"]]){
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const name=c.名称+"-"+mode;
  const initial={id:c.地点,x:c.起步[0],y:c.起步[1],pitch:.15,yaw:c.朝向,ride:0,third:false,outfit:0};
  const errors=[],row={name,pass:false,errors};
  rows.push(row);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("requestfailed",r=>errors.push(r.url()));
  const shot=suffix=>page.screenshot({path:join(output,name+"-"+suffix+".png")});
  const pose=()=>page.evaluate(()=>JSON.parse(document.querySelector("#scene").dataset.pose));
  const dist=p=>(p[0]-initial.x)*Math.sin(c.朝向)+(p[1]-initial.y)*Math.cos(c.朝向);
  const epsilon=plan.允许误差;
  try{
   await page.addInitScript(s=>localStorage.setItem("world-ujs.walk.v1",JSON.stringify(s)),initial);
   await page.goto(new URL("/?hour=0&prefetch=off&labels=off",server.url).href);
   await page.waitForSelector("canvas[data-ready]");
   await page.waitForLoadState("networkidle");
   row.start=await pose();
   if(Math.abs(dist(row.start))>.001||Math.abs(row.start[3]-c.朝向)>.0001)throw Error("Unexpected initial position");
   row.config=await page.locator("[data-config]").getAttribute("data-config");
   if(key)await page.keyboard.press(key);
   await page.waitForTimeout(340);
   row.mode=await page.locator("#status").textContent();
   if(key&&!row.mode.includes(mode==="car"?"驾驶":"骑行"))throw Error("Unexpected mode "+row.mode);
   if(!key)await shot("approach");
   await page.evaluate(()=>{
    const scene=document.querySelector("#scene");
    window.samples=[];
    window.still=0;
    function sample(t){
     const p=JSON.parse(scene.dataset.pose),last=window.samples.at(-1);
     if(window.recording){
      window.still=last&&last[1]===p[0]&&last[2]===p[1]?window.still+1:0;
      window.samples.push([t,...p,document.visibilityState]);
     }
     requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
   });
   async function travel(forward){
    const button=forward?"w":"s";
    if(!key)await page.keyboard.down("Shift");
    await page.evaluate(()=>{window.recording=true;window.still=0});
    await page.keyboard.down(button);
    try{
     await page.waitForFunction(([x,y,a,forward,limit])=>{
      const [u,v]=JSON.parse(document.querySelector("#scene").dataset.pose);
      const d=(u-x)*Math.sin(a)+(v-y)*Math.cos(a);
      return window.still>=20||(forward?d>limit+1:d<=.25);
     },[initial.x,initial.y,c.朝向,forward,c.闭门上限],{timeout:15000});
    }finally{
     await page.keyboard.up(button);
     if(!key)await page.keyboard.up("Shift");
     await page.evaluate(()=>window.recording=false);
    }
    return await pose();
   }
   row.top=await travel(true);
   row.progress=dist(row.top);
   row.rise=row.top[2]-row.start[2];
   row.lateral=(row.top[0]-initial.x)*Math.cos(c.朝向)-(row.top[1]-initial.y)*Math.sin(c.朝向);
   if(Math.abs(row.lateral)>epsilon)throw Error("Slid along stair edge");
   if(!key)await shot("landing");
   const samples=await page.evaluate(()=>window.samples);
   if(!samples.length||samples.some((s,i)=>s.at(-1)!=="visible"||
     (i&&Math.abs(s[3]-samples[i-1][3])>plan.最大高差)))throw Error("Discontinuous steps");
   if(!key){
    if(row.progress<c.平台下限||row.progress>c.闭门上限+epsilon||
       row.rise<c.上阶高差下限||Math.abs(row.top[2]-1.7-c.平台高度)>epsilon)throw Error("Not on exterior landing");
    row.back=await travel(false);
    if(Math.hypot(row.back[0]-initial.x,row.back[1]-initial.y)>.6||Math.abs(row.back[2]-row.start[2])>.15)
     throw Error("Cannot descend");
    await page.keyboard.down("w");
    try{await page.waitForFunction(z=>JSON.parse(document.querySelector("#scene").dataset.pose)[2]>z+.5,row.start[2],{timeout:5500})}
    finally{await page.keyboard.up("w")}
    for(const k of ["b","e"]){
     await page.keyboard.press(k);
     await page.waitForTimeout(250);
     if((await page.locator("#status").textContent())!=="步行")throw Error("Mounted on stairs "+k);
    }
   }else if(row.progress<1.4||row.progress>c.距首阶+epsilon||row.rise>.45)
     throw Error("Vehicle on stairs or unexpectedly obstructed");
   row.pass=errors.length===0;
  }catch(error){
   errors.push(error.message);
   await shot("issue").catch(()=>{});
  }finally{
   const samples=await page.evaluate(()=>window.samples||[]).catch(()=>[]);
   writeFileSync(join(output,name+".json"),JSON.stringify(samples)+"\n");
   row.frames=samples.length;
   writeFileSync(join(output,"summary.json"),JSON.stringify(rows,null,2)+"\n");
   console.log(name,row.pass,row.progress,row.rise,row.errors);
   await page.close();
  }
 }
}finally{server.stop(true);await browser.close()}
if(rows.some(r=>!r.pass))process.exitCode=1;
