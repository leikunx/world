// Launch a disposable Edge profile over a private stdio pipe. Playwright's
// default focus emulation keeps document.visibilityState visible in all tabs.
import {spawn} from "node:child_process";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {once} from "node:events";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";

const [exe,url,output]=process.argv.slice(2);
if(!exe||!output||new URL(url).hostname!=="127.0.0.1")throw Error("Pass browser, loopback URL and output");
const profile=mkdtempSync(join(tmpdir(),"ujs-tabs-"));
const browser=spawn(exe,["--remote-debugging-pipe","--headless=new","--no-first-run",
 "--no-default-browser-check","--disable-extensions","--disable-sync","--disable-background-networking",
 "--user-data-dir="+profile,"--window-size=1280,800","about:blank"],
 {stdio:["ignore","ignore","ignore","pipe","pipe"],windowsHide:true});
const closed=once(browser,"exit");
const requests=new Map();
let id=0,buffer="";
browser.stdio[4].setEncoding("utf8");
browser.stdio[4].on("data",chunk=>{
 buffer+=chunk;
 const messages=buffer.split("\0");
 buffer=messages.pop();
 for(const message of messages){
  const r=JSON.parse(message);
  if(!requests.has(r.id))continue;
  const {resolve,reject,timer}=requests.get(r.id);
  clearTimeout(timer);requests.delete(r.id);
  if(r.error)reject(Error(r.error.message));else resolve(r.result);
 }
});
const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{
 const key=++id;
 const timer=setTimeout(()=>{requests.delete(key);reject(Error("CDP timeout "+method))},12000);
 requests.set(key,{resolve,reject,timer});
 browser.stdio[3].write(JSON.stringify({id:key,method,params,sessionId})+"\0");
});
const record={url};
try{
 record.browser=(await send("Browser.getVersion")).product;
 const {targetId}=await send("Target.createTarget",{url:"about:blank"});
 const {sessionId}=await send("Target.attachToTarget",{targetId,flatten:true});
 const run=async expression=>{
  const r=await send("Runtime.evaluate",{expression,returnByValue:true},sessionId);
  if(r.exceptionDetails)throw Error(r.exceptionDetails.text);
  return r.result.value;
 };
 await send("Target.activateTarget",{targetId});
 await send("Page.navigate",{url},sessionId);
 let loaded=false;
 for(let step=0;step<80&&!loaded;step++){
  await delay(200);
  loaded=await run("!!document.querySelector('#scene[data-ready]')");
 }
 if(!loaded)throw Error("No visible game");
 await delay(1800);
 const sample="window.readStats()";
 await run(`(()=>{
 window.changes=[];
 const el=document.querySelector("#scene");
 const gl=el.getContext("webgl2");
 window.draws=0;
 for(const key of ["drawArrays","drawElements"]){
  const fn=gl[key];gl[key]=function(...a){window.draws++;return fn.apply(this,a)};
 }
 window.readStats=()=>({time:performance.now(),visibility:document.visibilityState,focus:document.hasFocus(),pose:JSON.parse(el.dataset.pose),requests:performance.getEntriesByType("resource").length,lost:gl.isContextLost(),draws:window.draws});
 document.addEventListener("visibilitychange",()=>window.changes.push(window.readStats()));
 })()`);
 record.before=await run(sample);
 const key=type=>send("Input.dispatchKeyEvent",{type,key:"w",code:"KeyW",windowsVirtualKeyCode:87},sessionId);
 await key("keyDown");await delay(540);
 const other=await send("Target.createTarget",{url:"about:blank",background:false});
 await send("Target.activateTarget",{targetId:other.targetId});
 await delay(400);
 record.hidden=await run(sample);
 await delay(3000);
 record.end=await run(sample);
 await key("keyUp");
 await send("Target.activateTarget",{targetId});
 await delay(650);
 record.returned=await run(sample);
 await key("keyDown");await delay(440);await key("keyUp");await delay(500);
 record.after=await run(sample);
 record.changes=await run("window.changes");
 assert.equal(record.before.visibility,"visible");
 assert.equal(record.hidden.visibility,"hidden");
 assert.equal(record.end.visibility,"hidden");
 assert.deepEqual(record.end.pose,record.hidden.pose);
 assert.equal(record.end.draws,record.hidden.draws);
 assert.equal(record.end.requests,record.hidden.requests);
 assert.equal(record.returned.visibility,"visible");
 assert.equal(record.returned.lost,false);
 assert.deepEqual(record.returned.pose,record.end.pose);
 assert.ok(record.after.pose[1]>record.returned.pose[1]);
 assert.ok(record.hidden.pose[1]>record.before.pose[1]);
 record.pass=true;
}finally{
 writeFileSync(resolve(output),JSON.stringify(record,null,2)+"\n",{flag:"wx"});
 console.log(record.pass,record.changes,record.hidden?.draws,record.end?.draws);
 if(browser.exitCode===null)await send("Browser.close").catch(()=>{});
 await closed;
 rmSync(profile,{recursive:true,force:true,maxRetries:4,retryDelay:300});
}
