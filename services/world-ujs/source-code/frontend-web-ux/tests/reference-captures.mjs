const { readFileSync, writeFileSync, existsSync, mkdirSync } = await import("node:fs");
const { resolve, join } = await import("node:path");
const { createRequire } = await import("node:module");
const { startBackend } = await import("../../backend-service/index.ts");
const service = resolve(import.meta.dir, "../../..");
const args = process.argv.slice(2);
if (args.length < 3) throw Error("Pass the Playwright package manifest, built client and new capture folder");
const {chromium}=createRequire(resolve(args[0]))("playwright");
const client=resolve(args[1]), out=resolve(args[2]);
const read = file=> JSON.parse(readFileSync(file,"utf8"));
const plan=read(join(service,"test/dataset/复测机位.json"));
const only=new Set(args.slice(3));
if([...only].some(name=>!Object.hasOwn(plan.routes,name)))throw Error("Unknown viewpoint");
if(existsSync(out))throw Error("Use a new output folder");
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:process.env.CHANNEL || "msedge",headless:true});
const server=await startBackend(client,0);
const page=await browser.newPage({viewport:plan.viewport,deviceScaleFactor:1});
const errors=[],pending=new Set(),records={};
let lastRequest=0;
page.on("pageerror",e=>errors.push(String(e)));
page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
page.on("request",r=>{lastRequest=Date.now();pending.add(r)});
page.on("requestfinished",r=>{lastRequest=Date.now();pending.delete(r)});
page.on("response",r=>{if(r.status()>=400)errors.push(r.url()+" "+r.status())});
page.on("requestfailed",r=>{pending.delete(r);errors.push(r.url()+" "+r.failure()?.errorText)});
try{
 for(const [name,path] of Object.entries(plan.routes)){
  if(only.size&&!only.has(name))continue;
  if(!/^[a-z0-9-]+$/.test(name)||!/^\/(?:sky-view)?\?/.test(path))throw Error(name);
  const start=Date.now();
  const url=new URL(path,server.url);
  await page.goto(url.href);
  await page.waitForSelector("canvas[data-ready]");
  await page.waitForLoadState("networkidle");
  while((Date.now()-lastRequest<650||pending.size)&&Date.now()-start<30000)await page.waitForTimeout(120);
  await page.waitForFunction(()=>document.fonts.status==="loaded");
  const state=await page.evaluate(async()=>{
   for(let i=0;i<4;i++)await new Promise(requestAnimationFrame);
   const c=document.querySelector("#scene"), gl=c.getContext("webgl2");
   const resources=performance.getEntriesByType("resource").filter(r=>r.name.includes("/assets/"));
   return {pose:JSON.parse(c.dataset.pose),buffer:[c.width,c.height],lost:gl.isContextLost(),
           visibility:document.visibilityState,version:navigator.userAgent,
           message:document.querySelector("#notice").textContent,
           downloads:resources.map(r=>[new URL(r.name).pathname.slice(8),r.transferSize])};
  });
  if(errors.length||pending.size||state.lost||state.visibility!=="visible"||/失败/.test(state.message))
    throw Error(JSON.stringify({name,errors,pending:[...pending].map(r=>r.url()),state}));
  if(url.searchParams.has("cam")&&JSON.stringify(state.pose)!==JSON.stringify(url.searchParams.get("cam").split(",").map(Number)))throw Error(name+" camera");
  const atlas=state.downloads.find(([n])=>n.startsWith("atlas-"));
  if(!atlas)throw Error("Missing atlas");
  const map=read(join(client,"assets",atlas[0]));
  const [x,y,,,,w]=state.pose;
  const radius=w ? Math.min(320,w*.7+100):190;
  const loaded=new Set(state.downloads.map(([n])=>n));
  for(const [tile,names] of Object.entries(map.tiles)){
   const [a,b]=tile.split(",").map(Number);
   if(Math.hypot((a+.5)*150-x,(b+.5)*150-y)<radius&&!names.every(n=>loaded.has(n)))throw Error(name+" missing "+tile);
  }
  const file=join(out,name+".png");
  // Hide only DOM decorations. The application, renderer and all scene layers are live.
  const bytes=await page.screenshot({path:file,style:"body > :not(#scene) { visibility: hidden !important }"});
  records[name]={...state,path,elapsed:Date.now()-start,sha256:new Bun.CryptoHasher("sha256").update(bytes).digest("hex")};
  writeFileSync(join(out,"manifest.json"),JSON.stringify(records,null,2));
  console.log(name,records[name].elapsed,loaded.size);
 }
 if(errors.length)throw Error(errors.join("\n"));
}finally{await browser.close();server.stop(true)}
