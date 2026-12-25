// Alternate two offline UJS builds. Never share a browser cache or save between pairs.
import { startBackend } from "../../backend-service/index.ts";
import { createRequire } from "node:module";
import { resolve, join } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const [manifest, first, second, folder, count="3", ...ids] = process.argv.slice(2);
const paths = {
  desktop:"/?view=third&place=003&prefetch=off",
  touch:"/?view=third&place=003&prefetch=off",
  first:"/?view=first&place=005&prefetch=off",
  overview:"/sky-view?prefetch=off",
  sandbox:"/campus?prefetch=off",
};
const modes = ids.length ? ids : Object.keys(paths);
const rounds = Number(count);
assert(first && second && folder && Number.isInteger(rounds) && rounds>0 && rounds<=10,
  "Pass Playwright manifest, baseline root, candidate root, fresh output directory, optional rounds and modes");
assert(modes.every(m=>Object.hasOwn(paths,m)));
const { chromium } = createRequire(resolve(manifest))("playwright");
mkdirSync(folder);
const records = [];
const servers = [await startBackend(resolve(first),0),await startBackend(resolve(second),0)];
const quantile = (xs,q)=>xs.slice().sort((a,b)=>a-b)[Math.floor((xs.length-1)*q)];
const pose = p=>p.evaluate(()=>JSON.parse(document.querySelector("#scene").dataset.pose));
const stats = p=>p.evaluate(()=>{
  const el=document.querySelector("#scene");
  const files=performance.getEntriesByType("resource").filter(r=>r.name.includes("/assets/"));
  return {time:performance.now(),downloads:files.map(r=>[r.name.split("/").at(-1),r.transferSize]),
    bytes:files.reduce((s,r)=>s+r.transferSize,0),cached:files.filter(r=>r.transferSize===0&&r.decodedBodySize>0).length,
    draws:window.ujsDraws,visibility:document.visibilityState,lost:el.getContext("webgl2").isContextLost(),
    pose:JSON.parse(el.dataset.pose),buffer:[el.width,el.height],config:document.querySelector("[data-config]").dataset.config};
});
async function measure(round,mode,index) {
  const browser=await chromium.launch({channel:process.env.CHANNEL||"msedge",headless:true});
  const touch=mode==="touch",walk=mode!=="overview"&&mode!=="sandbox";
  const viewport=touch?{width:390,height:820}:{width:1280,height:720};
  const p=await browser.newPage({viewport,hasTouch:touch,deviceScaleFactor:1});
  // Track the page's own clock separately from Playwright's round trips.
  await p.addInitScript(({walk,touch})=>{
    const t=window.ujsStartup={};
    let origin;
    const observer=new MutationObserver(()=>{
      const el=document.querySelector("#scene[data-ready][data-pose]");
      if(!el)return;
      const pos=JSON.parse(el.dataset.pose);
      t.ready??=performance.now();
      if(!origin)return;
      if(walk?Math.hypot(pos[0]-origin[0],pos[1]-origin[1])>.02:pos[5]<origin[5]){
        t.changed=performance.now();
        t.response=t.changed-t.input;
        observer.disconnect();
      }
    });
    observer.observe(document,{subtree:true,attributes:true,attributeFilter:["data-ready","data-pose"]});
    window.addEventListener(walk?(touch?"pointerdown":"keydown"):"wheel",e=>{
      if(!e.isTrusted||origin||!t.ready)return;
      t.input=performance.now();
      origin=JSON.parse(document.querySelector("#scene").dataset.pose);
    },{capture:true,passive:true});
  },{walk,touch});
  const cdp=await p.context().newCDPSession(p);
  const r={round,mode,index,viewport,browser:browser.version(),pass:false,errors:[]};
  records.push(r);
  p.on("pageerror",e=>r.errors.push(e.message));
  p.on("requestfailed",req=>r.errors.push(req.url()+" "+req.failure()?.errorText));
  p.on("response",resp=>{if(resp.status()>=400)r.errors.push(resp.url()+" "+resp.status())});
  const path=new URL(paths[mode],servers[index].url).href;
  const load=async()=>{
    await p.goto(path,{waitUntil:"domcontentloaded"});
    await p.waitForFunction(()=>document.querySelector("#scene[data-ready]")?.dataset.pose);
  };
  const key=async down=>{
    if(!walk){if(down)await p.mouse.wheel(0,-95);return}
    if(!touch){if(down)await p.keyboard.down("w");else await p.keyboard.up("w");return}
    const rect=await p.locator('#move [data-k="w"]').boundingBox();
    await cdp.send("Input.dispatchTouchEvent",{type:down?"touchStart":"touchEnd",
      touchPoints:down?[{x:rect.x+rect.width/2,y:rect.y+rect.height/2}]:[]});
  };
  const change=async initial=>{
    await key(true);
    try{
      await p.waitForFunction(([prev,walking])=>{
        const pos=JSON.parse(document.querySelector("#scene").dataset.pose);
        return walking?Math.hypot(pos[0]-prev[0],pos[1]-prev[1])>.02:pos[5]<prev[5];
      },[initial,walk],{timeout:5000});
    }finally{await key(false)}
  };
  try {
    await load();
    r.cold=await stats(p);
    await change(r.cold.pose);
    r.first=await stats(p);
    r.coldTiming=await p.evaluate(()=>window.ujsStartup);
    await p.waitForLoadState("networkidle");
    await p.waitForTimeout(500);
    r.ready=await stats(p);
    const names=r.ready.downloads.map(v=>v[0]);
    assert.equal(new Set(names).size,names.length,"Duplicated requests");
    assert.equal(names.some(n=>n.startsWith("hero-")),walk&&mode!=="first");
    assert.equal(names.some(n=>n.startsWith("land-")),walk);
    assert.equal(names.some(n=>n.startsWith("sky-")),walk);
    assert.equal(names.some(n=>n.startsWith("tile-")),walk);
    await p.evaluate(()=>{
      const el=document.querySelector("#scene"),gl=el.getContext("webgl2");
      window.ujsDraws=0;
      for(const method of ["drawArrays","drawElements"]){
        const fn=gl[method];
        gl[method]=function(...args){window.ujsDraws++;return fn.apply(this,args)};
      }
    });
    if(walk){
      await p.evaluate(()=>{
        const el=document.querySelector("#scene");
        window.timing=[];
        const observer=new MutationObserver(()=>window.timing.push([performance.now(),...JSON.parse(el.dataset.pose).slice(0,2)]));
        observer.observe(el,{attributes:true,attributeFilter:["data-pose"]});
        window.done=()=>{observer.disconnect();return window.timing};
      });
      await key(true);await p.waitForTimeout(1800);await key(false);
      const samples=await p.evaluate(()=>window.done());
      const dt=samples.slice(1).map((v,i)=>v[0]-samples[i][0]);
      const moved=await pose(p);
      r.movement={frames:dt.length,p50:quantile(dt,.5),p95:quantile(dt,.95),max:Math.max(...dt),
        length:Math.hypot(moved[0]-r.ready.pose[0],moved[1]-r.ready.pose[1])};
      assert(dt.length>18&&r.movement.length>2,"No continuous motion");
    }else await change(r.ready.pose);
    await p.waitForTimeout(1100);
    r.before=await stats(p);
    const taskTime=async()=>(await cdp.send("Performance.getMetrics")).metrics.find(m=>m.name==="TaskDuration").value;
    await cdp.send("Performance.enable");
    const start=await taskTime();
    await p.waitForTimeout(1650);
    r.idleTasksMs=1000*((await taskTime())-start);
    r.idle=await stats(p);
    r.heap=await cdp.send("Runtime.getHeapUsage");
    assert.equal(r.idle.draws,r.before.draws,"Idle draws");
    assert(r.idle.draws>0);
    assert.deepEqual(r.idle.pose,r.before.pose);
    assert.equal(r.before.bytes,r.idle.bytes);
    await change(r.idle.pose);
    r.second=await stats(p);
    assert(r.second.draws>r.idle.draws);
    if(!round)await p.screenshot({path:join(folder,mode+"-"+index+".png")});
    await p.waitForLoadState("networkidle");
    await p.goto("about:blank");
    await load();
    await p.waitForLoadState("networkidle");
    r.repeat=await stats(p);
    const seen=new Set(r.second.downloads.map(x=>x[0]));
    r.refetched=r.repeat.downloads.filter(([name,n])=>n>0&&seen.has(name));
    assert.deepEqual(r.refetched,[]);
    assert(r.repeat.cached>0);
    await change(r.repeat.pose);
    r.warmTiming=await p.evaluate(()=>window.ujsStartup);
    for(const t of [r.coldTiming,r.warmTiming]){
      assert(t.ready>0&&t.input>=t.ready&&t.changed>=t.input,"Missing navigation, input or updated pose");
    }
    for(const s of [r.cold,r.ready,r.idle,r.second,r.repeat]){
      assert.equal(s.visibility,"visible");assert(!s.lost);
    }
    assert.deepEqual(r.errors,[]);
    r.pass=true;
  }catch(e){r.errors.push(e.stack||e.message)}
  finally{
    console.log(round,mode,index,r.pass,r.first?.time,r.ready?.bytes,r.movement?.p95,r.errors[0]||"");
    writeFileSync(join(folder,"results.json"),JSON.stringify(records,null,2)+"\n");
    await browser.close();
  }
}
try{
  for(let i=0;i<rounds;i++)for(const mode of modes)
    for(const index of i%2?[1,0]:[0,1])await measure(i,mode,index);
}finally{for(const server of servers)server.stop(true)}
if(records.some(r=>!r.pass))process.exitCode=1;
