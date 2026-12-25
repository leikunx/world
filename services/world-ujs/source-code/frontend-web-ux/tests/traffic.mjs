import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { startBackend } from "../../backend-service/index.ts";

const [manifest,client,out]=process.argv.slice(2);
if(!out||existsSync(out))throw Error("Pass Playwright package, client, new output folder");
const {chromium}=createRequire(resolve(manifest))("playwright");
const dataset=resolve(import.meta.dir,"../../../test/dataset");
const read=name=>JSON.parse(readFileSync(join(dataset,name+".json"),"utf8"));
const plan=read("复测机位");
const rows=read("交通断言").map(row=>({...row,状态:"未验证"}));
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:process.env.CHANNEL||"msedge",headless:true});
const server=await startBackend(resolve(client),0);
const save=(name,data)=>writeFileSync(join(out,name+".json"),JSON.stringify(data,null,2)+"\n");
try{
 for(const row of rows){
  const page=await browser.newPage({viewport:plan.viewport,deviceScaleFactor:1});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("requestfailed",r=>errors.push(r.url()));
  page.on("response",r=>{if(r.status()>=400)errors.push(r.url())});
  try{
   await page.goto(new URL(plan.routes[row.机位],server.url).href);
   await page.waitForSelector("canvas[data-ready]");
   await page.waitForLoadState("networkidle");
   await page.evaluate(()=>{
    const c=document.getElementById("scene");
    window.samples=[];
    // Observe the game's own pose publication. A second rAF can run before
    // the renderer and pair a previous pose with a later frame's duration.
    const observer=new MutationObserver(()=>{
     const t=document.timeline.currentTime;
     const [x,y,z,yaw]=JSON.parse(c.dataset.pose);
     window.samples.push([t,x,y,z,yaw,document.getElementById("status").textContent,document.visibilityState]);
    });
    observer.observe(c,{attributes:true,attributeFilter:["data-pose"]});
   });
   await page.keyboard.press(row.键);
   await page.waitForTimeout(450);
   await page.waitForFunction(s=>document.getElementById("status").textContent===s,row.键==="b"?"骑行":"驾驶");
   await page.keyboard.down("w");
   await page.waitForFunction(()=>window.samples.length>=24&&window.samples.some(r=>Math.hypot(r[1]-window.samples[0][1],r[2]-window.samples[0][2])>=12),null,{timeout:15000});
   await page.screenshot({path:join(out,row.键+".png")});
   await page.keyboard.down("Space");
   // The motorbike sleeps as soon as it stops. Sample idle time explicitly.
   const stopped=await page.evaluate(async()=>{
    const pose=()=>JSON.parse(document.getElementById("scene").dataset.pose).slice(0,3);
    const positions=[];
    for(let i=0;i<4;i++){
     await new Promise(resolve=>setTimeout(resolve,140));
     positions.push(pose());
    }
    return positions.every(p=>p.every((n,j)=>n===positions[0][j]));
   });
   const samples=await page.evaluate(()=>window.samples);
   await page.keyboard.up("Space");
   await page.keyboard.up("w");
   save(row.键,samples);
   const speeds=[],hud=[];
   for(let i=1;i<samples.length;i++){
    const [t,x,y,,,label,visibility]=samples[i], [pt,px,py]=samples[i-1];
    const dist=Math.hypot(x-px,y-py);
    if(visibility!=="visible"||!Number.isFinite(dist))throw Error("Invalid sample");
    // Renderer limits a single update to 50ms. rAF timestamps are those of
    // the frames whose poses are sampled, not a wall-clock estimate.
    if(dist>0&&t>pt)speeds.push(dist*3600/Math.min(50,t-pt));
    if(/^\d+ km\/h$/.test(label))hud.push(parseInt(label,10));
   }
   if(speeds.length<20||hud.length<20||errors.length||Math.abs(Math.max(...speeds)-Math.max(...hud))>.501)throw Error(errors.join(",")||"Insufficient speed samples");
   if(!stopped||/km\/h/.test(samples.at(-1)[5]))throw Error("Brake check");
   const peak=Math.max(...speeds),shown=Math.max(...hud);
   row.实测={前进帧:speeds.length,最高速度:peak,仪表最高速度:shown,制动后静止:true};
   row.状态=peak<=row.阈值+1e-7&&shown<=row.阈值?"通过":"失败";
   console.log(row.编号,row.状态,row.实测);
  }catch(e){row.理由=e.message;console.log(row.编号,e.message)}
  finally{save("traffic",rows);await page.close()}
 }
}finally{await browser.close();server.stop(true)}
if(rows.some(row=>row.状态!=="通过"))process.exitCode=1;
