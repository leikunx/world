// Start at each southern endpoint via the regular saved-game format.
// Crossings, paths and stairs use keyboard input in both directions.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { startBackend } from "../../backend-service/index.ts";

const [pw,client,out,place="006"]=process.argv.slice(2);
if(!out)throw Error("Pass Playwright manifest, built client and new output folder");
const {chromium}=createRequire(resolve(pw))("playwright");
mkdirSync(out);
const path={"006":"玉带河桥复测","005":"二号门复测","028":"东山过水复测","015":"三江楼前场通行复测","026":"西坪与平台通行复测"}[place];
if(!path)throw Error("Unknown route "+place);
const plan=JSON.parse(readFileSync(resolve(import.meta.dir,"../../../test/dataset/"+path+".json"),"utf8"));
const scripts=plan.通道?.map(lane=>({...plan,...lane}))??[plan];
const browser=await chromium.launch({channel:process.env.CHANNEL||"msedge",headless:true});
const server=await startBackend(resolve(client),0);
const reports=[];
try{
 for(const script of scripts)for(const mode of script.方式){
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[], name=[script.名称,mode.id].filter(Boolean).join("-");
  const middle=script.中线??script.桥心;
  const row={name,errors,pass:false};
  reports.push(row);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("requestfailed",r=>errors.push(r.url()));
  page.on("response",r=>{if(r.status()>=400)errors.push(r.url()+" "+r.status())});
  const shot=key=>page.screenshot({path:join(out,name+"-"+key+".png")});
  const pose=()=>page.evaluate(()=>JSON.parse(document.querySelector("#scene").dataset.pose));
  try{
   const [x,y]=script.南端, [a,b]=script.北端;
   const initial={x,y,yaw:Math.atan2(a-x,b-y),pitch:.035,third:false,ride:0,outfit:0,id:place};
   await page.addInitScript(s=>localStorage.setItem("world-ujs.walk.v1",JSON.stringify(s)),initial);
   await page.goto(new URL("/?prefetch=off&hour=0&labels=off",server.url).href);
   await page.waitForSelector("canvas[data-ready]");
   await page.waitForLoadState("networkidle");
   const cfg=await page.evaluate(()=>document.querySelector("[data-config]").dataset.config);
   row.config=cfg.split("/").at(-1);
   const file=n=>readFileSync(join(client,"assets",n));
   const atlas=JSON.parse(file(cfg.split("/").at(-1)));
   const decode=names=>gunzipSync(Buffer.concat(names.map(file)));
   const land=decode(atlas.surface), water=decode(atlas.water);
   row.initial=await pose();
   if(Math.hypot(row.initial[0]-x,row.initial[1]-y)>.01)throw Error("Invalid start");
   if(mode.toggle)await page.keyboard.press(mode.toggle);
   const expected={walk:"步行",car:"驾驶",motorcycle:"骑行"}[mode.id];
   await page.waitForFunction(status=>document.getElementById("status").textContent===status,expected,{timeout:3500});
   row.mode=expected;
   await page.waitForTimeout(550);
   await shot("approach");
   await page.evaluate(()=>{
    window.travelFrames=[];window.stall=0;
    const canvas=document.getElementById("scene");
    function record(t){
     const p=JSON.parse(canvas.dataset.pose);
     if(window.moving){
      const last=window.travelFrames.at(-1);
      window.stall=last&&last[1]===p[0]&&last[2]===p[1]?window.stall+1:0;
      window.travelFrames.push([t,...p,document.getElementById("status").textContent,document.visibilityState]);
     }
     requestAnimationFrame(record);
    }
    requestAnimationFrame(record);
   });
   for(const dir of ["north","south"]){
    const north=dir==="north";
    if(!north){
     await page.mouse.move(310,365);
     await page.mouse.down();
     await page.mouse.move(834,365);
     await page.mouse.up();
     await page.waitForTimeout(150);
    }
    if(!mode.toggle)await page.keyboard.down("Shift");
    await page.evaluate(()=>{window.stall=0;window.moving=true});
    await page.keyboard.down("w");
    try{
     await page.waitForFunction(([y,n])=>{
      const p=JSON.parse(document.getElementById("scene").dataset.pose);
      return (n?p[1]>=y:p[1]<=y)||window.stall>22||document.getElementById("status").textContent==="驾艇";
     },[middle[1],north],{timeout:34000});
     await shot(dir+"-center");
     await page.waitForFunction(([y,n])=>{
      const p=JSON.parse(document.getElementById("scene").dataset.pose);
      return (n?p[1]>=y:p[1]<=y)||window.stall>22||document.getElementById("status").textContent==="驾艇";
     },[north?b:y,north],{timeout:34000});
    }finally{
     await page.keyboard.up("w");
     if(!mode.toggle)await page.keyboard.up("Shift");
     await page.evaluate(()=>window.moving=false);
    }
    const end=await pose();
    row[dir]=end;
    if(dir==="north")row.turn=await page.evaluate(()=>window.travelFrames.length);
    if(Math.hypot(end[0]-(north?a:x),end[1]-(north?b:y))>script.允许偏差)throw Error("Blocked "+dir+" "+end.slice(0,2));
    await shot(dir+"-end");
   }
   const frames=await page.evaluate(()=>window.travelFrames);
   row.sampleCount=frames.length;
   for(const [,px,py,z,,,,status,visibility] of frames){
    const j=(Math.round(py)+850)*1800+Math.round(px)+900;
    if(!land[j]||water[j]||Math.abs(z-1.7-(land[j]-30)/10)>.00001||status==="驾艇"||visibility!=="visible")throw Error("Invalid surface");
   }
   const legs=[frames.slice(0,row.turn),frames.slice(row.turn)];
   for(const leg of legs){
    if(!leg.some(r=>Math.hypot(r[1]-middle[0],r[2]-middle[1])<script.允许偏差))throw Error("Skipped middle");
    if(script.台阶){
     const heights=leg.map(r=>r[3]);
     if(Math.max(...heights)-Math.min(...heights)<script.台阶.最少落差 ||
        leg.some((r,i)=>i && Math.abs(r[3]-leg[i-1][3])>plan.最大格间高差+1e-5))throw Error("Missing or discontinuous staircase");
    }
    if(script.桥身){
     const {桥面:[x,y],护栏,外水}=script.桥身;
     const at=px=>(y+850)*1800+px+900;
     if(!land[at(x)]||water[at(x)]||护栏.some(q=>land[at(q)]||water[at(q)])||
        外水.some(q=>!water[at(q)]||land[at(q)]))throw Error("Crossing missing deck, guards or water");
    }
   }
   row.pass=!errors.length;
  }catch(e){errors.push(e.message);await shot("issue").catch(()=>{})}
  finally{
   writeFileSync(join(out,name+".json"),JSON.stringify(await page.evaluate(()=>window.travelFrames||[])));
   writeFileSync(join(out,"summary.json"),JSON.stringify(reports,null,2));
   console.log(name,row.pass,errors);
   await page.close();
  }
 }
}finally{await browser.close();server.stop(true)}
if(reports.some(r=>!r.pass))process.exitCode=1;
