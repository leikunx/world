// Real keyboard/mouse round trips in an isolated browser. No position or clock injection.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { startBackend } from "../../backend-service/index.ts";

const [playwright,buildPath,runPath,...ids]=process.argv.slice(2);
if(!runPath)throw Error("Pass Playwright manifest, client root, new run folder and optional route IDs");
const {chromium}=createRequire(resolve(playwright))("playwright");
const client=resolve(buildPath), out=resolve(runPath);
const read=file=>JSON.parse(readFileSync(file,"utf8"));
const plans = new Map([
 ["--entrances","室外到达复测.json"],
 ["--legacy","步行复测.json"],
 ["--jingjiang","京江通行复测.json"],
 ["--east","东山连通复测.json"],
]);
const filename=plans.has(ids[0])?plans.get(ids.shift()):plans.get("--entrances");
const plan=read(resolve(import.meta.dir,"../../../test/dataset/",filename));
const routes=plan.路线.filter(r=>!ids.length||ids.includes(r.编号));
if(!routes.length||ids.some(x=>!routes.some(r=>r.编号===x)))throw Error("Unknown route");
if(existsSync(out))throw Error("New run folder required");
mkdirSync(out,{recursive:true});
const asset=name=>join(client,"assets",name);
const save=(file,data)=>writeFileSync(join(out,file+".json"),JSON.stringify(data)+"\n");
const unpack=names=>gunzipSync(Buffer.concat(names.map(n=>readFileSync(asset(n)))));
const browser=await chromium.launch({channel:process.env.CHANNEL||"msedge",headless:true});
const server=await startBackend(client,0);
const results=[];
const distance=([x,y],[a,b])=>Math.hypot(x-a,y-b);
const percentile=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*p)]??null;

async function walk(route){
 const rid=route.编号, parts=route.分段;
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
 const errors=[],checkpoints=[],traffic=[],samples=[];
 const result={route:rid,errors,checkpoints,traffic,pass:false};
 results.push(result);
 page.on("pageerror",e=>errors.push(e.message));
 page.on("requestfailed",r=>errors.push(r.url()+" "+r.failure()?.errorText));
 page.on("response",r=>{if(r.status()>=400)errors.push(r.url()+" "+r.status())});
 const pose=()=>page.evaluate(()=>JSON.parse(document.getElementById("scene").dataset.pose));
 async function record(name){
  const look=plan.观察点?.[name.split("-").at(-1)];
  if(look){
   const [a,b,z,yaw,pitch]=await pose();
   const angle=Math.atan2(look[0]-a,look[1]-b)-yaw;
   const delta=Math.atan2(Math.sin(angle),Math.cos(angle));
   const up=Math.atan2(look[2]-z,Math.hypot(look[0]-a,look[1]-b));
   await page.mouse.move(640,360);
   await page.mouse.down();
   await page.mouse.move(640+Math.round(delta/.006),360+Math.round((pitch-up)/.005));
   await page.mouse.up();
   await page.waitForLoadState("networkidle");
  }
  await page.waitForTimeout(250);
  const state=await page.evaluate(()=>({
   visited:JSON.parse(localStorage.getItem("world-ujs.visits.v1")||"[]"),
   visible:document.visibilityState,
   pose:JSON.parse(document.getElementById("scene").dataset.pose),
   lost:document.getElementById("scene").getContext("webgl2").isContextLost()
  }));
  if(state.visible!=="visible"||state.lost)throw Error("Rendering interrupted");
  if(look){
   const [a,b,z,yaw,pitch]=state.pose;
   const expected=Math.atan2(look[0]-a,look[1]-b);
   if(Math.cos(yaw-expected)<.999||Math.abs(pitch-Math.atan2(look[2]-z,Math.hypot(look[0]-a,look[1]-b)))>.01)
    throw Error("Missed sightline "+name);
  }
  const bytes=await page.screenshot({path:join(out,rid+"-"+name+".png")});
  checkpoints.push({name,...state,hash:new Bun.CryptoHasher("sha256").update(bytes).digest("hex")});
 }
 async function steer([x,y]){
  const [a,b,,yaw,pitch]=await pose(), angle=Math.atan2(x-a,y-b)-yaw;
  if(Math.hypot(x-a,y-b)<.55)return;
  const delta=Math.atan2(Math.sin(angle),Math.cos(angle));
  await page.mouse.move(640,360);
  await page.mouse.down();
  await page.mouse.move(640+Math.round(delta/.006),360+Math.round((pitch-.045)/.005));
  await page.mouse.up();
  await page.evaluate(()=>new Promise(requestAnimationFrame));
  const actual=(await pose())[3];
  if(Math.cos(actual-Math.atan2(x-a,y-b))<.999)throw Error("Turn failed at "+[a,b]);
  const start=Date.now(), limit=30000+Math.hypot(x-a,y-b)*1800;
  await page.keyboard.down("w");
  try{
   await page.waitForFunction(([x,y,a,b])=>{
    const [px,py]=JSON.parse(document.getElementById("scene").dataset.pose);
    return Math.hypot(px-x,py-y)<.52||(x-px)*(x-a)+(y-py)*(y-b)<0||window.stationary>42;
   },[x,y,a,b],{timeout:limit});
  }finally{await page.keyboard.up("w")}
  const finish=await pose();
  if(distance(finish,[x,y])>1.3)throw Error("Blocked toward "+[x,y]+" at "+finish.slice(0,2));
  traffic.push({to:[x,y],actual:finish,elapsed:Date.now()-start});
 }
 try{
  const url=new URL("/?view=first&labels=off&hour=0&prefetch=off&place="+parts[0].起点,server.url);
  await page.goto(url.href);
  await page.waitForSelector("canvas[data-ready]");
  await page.waitForLoadState("networkidle");
  const config=await page.evaluate(()=>document.querySelector("[data-config]").dataset.config);
  const atlas=read(asset(config.split("/").at(-1)));
  result.config=config;
  const ground=unpack(atlas.surface),water=unpack(atlas.water);
  await page.evaluate(()=>{
   const scene=document.getElementById("scene");
   window.walkSamples=[]; window.stationary=0;window.stepping=false;
   window.addEventListener("keydown",e=>{if(e.key.toLowerCase()==="w"){window.stepping=true;window.stationary=0}});
   window.addEventListener("keyup",e=>{if(e.key.toLowerCase()==="w")window.stepping=false});
   function trace(t){
    const p=JSON.parse(scene.dataset.pose),last=window.walkSamples.at(-1);
    if(last&&last[1]===p[0]&&last[2]===p[1]&&window.stepping)window.stationary++;
    else window.stationary=0;
    window.walkSamples.push([t,...p,window.stepping,document.visibilityState]);
    requestAnimationFrame(trace);
   }
   requestAnimationFrame(trace);
  });
  if(distance(await pose(),parts[0].路点[0])>plan.终点半径)throw Error("Unexpected start");
  await record("start-"+parts[0].起点);
  await page.keyboard.down("Shift");
  for(const reverse of [false,true]){
   for(const leg of reverse?parts.slice().reverse():parts){
    const way=reverse?leg.路点.slice().reverse():leg.路点;
    const id=reverse?leg.起点:leg.终点;
    for(const p of way.slice(1))await steer(p);
    if(distance(await pose(),way.at(-1))>plan.终点半径)throw Error("Missed "+id);
    await record((reverse?"return-":"out-")+id);
    if(!checkpoints.at(-1).visited.includes(id))errors.push("Missing visit "+id);
    console.log(rid,reverse?"return":"out",id,traffic.length);
   }
  }
  await page.keyboard.up("Shift");
  await page.waitForTimeout(700);
  samples.push(...await page.evaluate(()=>window.walkSamples));
  let length=0;
  const durations=[];
  for(let i=0;i<samples.length;i++){
   const [t,x,y,z,,,,moving,visible]=samples[i];
   const k=(Math.round(y)+850)*1800+Math.round(x)+900;
   if(!ground[k]||water[k]||Math.abs(z-1.7-(ground[k]-30)/10)>1e-4||visible!=="visible")
    throw Error("Invalid walking surface at sample "+i);
   if(!i)continue;
   const prev=samples[i-1],dt=t-prev[0],ds=Math.hypot(x-prev[1],y-prev[2]);
   if(ds>.401||Math.abs(z-prev[3])>.66)throw Error("Discontinuous pose "+i);
   if(moving&&ds>0)durations.push(dt);
   length+=ds;
  }
  if(!durations.length)throw Error("No continuous walking frames");
  Object.assign(result,{length,frames:durations.length,msP50:percentile(durations,.5),msP95:percentile(durations,.95),pass:!errors.length});
 }catch(e){
  errors.push(e.message);
  if(!page.isClosed()){
   await page.keyboard.up("w");
   await record("error").catch(()=>{});
   if(!samples.length)samples.push(...await page.evaluate(()=>window.walkSamples||[]));
  }
 }finally{
  save(rid+"-samples",samples);
  await page.close();
  console.log(rid,result.pass,result.errors,result.length,result.msP95);
  save("results",results);
 }
}
try{for(const r of routes)await walk(r)}
finally{await browser.close();server.stop(true)}
if(results.some(r=>!r.pass))process.exitCode=1;
