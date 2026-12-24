import {startBackend} from "../../backend-service/index.ts";
import {createRequire} from "node:module";
import {resolve} from "node:path";
import assert from "node:assert/strict";
const {chromium}=createRequire(resolve(process.argv[2]))("playwright");
const browser=await chromium.launch({channel:process.env.CHANNEL||"msedge",headless:true});
const server=await startBackend(undefined,0);
try{
 for(const width of (process.env.TOUR?[960]:[1100,390])){
 const p=await browser.newPage({viewport:{width,height:width===390?820:680},hasTouch:width===390});
 const errors=[];
 p.on("pageerror",e=>errors.push(String(e)));
 p.on("console",m=>{if(m.type()==="error")console.log(m.text())});
 const pose=()=>p.locator("#scene").evaluate(el=>JSON.parse(el.dataset.pose));
 const shot=async n=>{if(process.argv[3])await p.screenshot({path:resolve(process.argv[3],width+n+".jpg")})};
 async function open(path){
  const start=Date.now();await p.goto(new URL(path,server.url).href);
  await p.waitForSelector("canvas[data-ready]",{timeout:10000});
  console.log(width,path,Date.now()-start,await pose());
  await p.waitForLoadState("networkidle");
 }
 await open("/?prefetch=off");await shot("walk");
 if(process.env.TOUR){
   for(const [target,name] of [[-253,"library"],[-563,"gate"]]){
    await p.click("#guide");
    await p.waitForFunction(y=>Math.abs(JSON.parse(document.querySelector("#scene").dataset.pose)[1]-y)<.01&&document.querySelector("#guide").textContent!=="停止",target,{timeout:240000});
    await shot(name);console.log(name,await pose());
   }
   assert.deepEqual(errors,[]);await p.close();continue;
 }
 const first=await pose();
 if(width===390){
  const cdp=await p.context().newCDPSession(p);
  const b=await p.locator('#move [data-k="w"]').boundingBox();
  await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});
  await p.waitForTimeout(850);
  await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
 }else{
  await p.keyboard.down("w");await p.waitForTimeout(700);await p.keyboard.up("w");
 }
 await p.waitForTimeout(600);
 const next=await pose();assert(next[1]>first[1]);
 await open("/sky_view");
 assert.deepEqual(await pose(),[-40,60,0,-.324,-.27,2099.54098]);
 assert.equal(await p.innerText("#mode"),"彩色沙盘");
 assert(await p.locator("#tag.on").count());
 await open("/sky-view");await shot("white");
 const before=await pose();await p.click("#mode");await p.waitForTimeout(350);
 assert.deepEqual(await pose(),before);await shot("color");
 await p.click("#choose");await p.fill("#query","三江楼");await p.locator("#list button").first().click();
 await p.waitForLoadState("networkidle");await shot("focus");
 await p.click("#go");await p.waitForSelector("canvas[data-ready]");await p.waitForLoadState("networkidle");await shot("arrival");
 assert.equal((await pose())[0],308);
 await open("/");assert.equal((await pose())[1],next[1]);
 const cached=await p.evaluate(()=>performance.getEntriesByType("resource").filter(r=>r.name.includes("/assets/")&&r.transferSize===0&&r.decodedBodySize>0).length);
 console.log("cache hits",cached);
 assert(cached>0);
 await open("/campus?gate=south");assert.equal(await p.innerText("#mode"),"白模");
 assert.deepEqual(errors,[]);await p.close();
 }
}finally{server.stop(true);await browser.close()}
