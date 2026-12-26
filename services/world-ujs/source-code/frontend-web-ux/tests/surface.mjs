// Real keyboard and UI checks against a local built client. The stalled and
// failed requests here are intentional, never made against a public site.
import {createRequire} from "node:module";
import {resolve, join} from "node:path";
import {readFileSync, writeFileSync, mkdirSync, readdirSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import assert from "node:assert/strict";
import {startBackend} from "../../backend-service/index.ts";

const [manifest, client, output] = process.argv.slice(2);
assert(output && client && manifest, "Pass Playwright manifest, built client and a fresh directory");
const {chromium} = createRequire(resolve(manifest))("playwright");
const assets = join(client, "assets");
const atlas = readdirSync(assets).find(f => f.startsWith("atlas-"));
const {surface} = JSON.parse(readFileSync(join(assets, atlas)));
const ground = gunzipSync(Buffer.concat(surface.map(f => readFileSync(join(assets, f)))));
assert.equal(ground.length, 1800**2);
const expectedZ = (x,y) => 1.7 + (ground[(Math.round(y)+850)*1800 + Math.round(x)+900]-30)/10;
const landName = url => surface.indexOf(new URL(url).pathname.split("/").at(-1));
const pose = page => page.locator("#scene").evaluate(c => JSON.parse(c.dataset.pose));
const waitForY = (page,y) => page.waitForFunction(y => JSON.parse(document.querySelector("#scene").dataset.pose)[1] === y,y,{timeout:8000});
const livePose = async page => {
  const [x,y,z] = await pose(page);
  assert(Math.abs(z-expectedZ(x,y)) < 1e-5, "Wrong surface at " + [x,y,z]);
  return [x,y,z];
};
const choose = async (page,id) => {
  if (!(await page.locator("#picker").isVisible())) await page.click("#choose");
  await page.fill("#query",id);
  await page.locator("#list button").filter({has: page.locator("span").filter({hasText: new RegExp(id+"$")})}).click();
};
mkdirSync(output);
const result = {atlas,errors:[],cases:[]};
const browser = await chromium.launch({channel:process.env.CHANNEL||"msedge",headless:true});
const server = await startBackend(resolve(client),0);
const save = y => ({x:339,y,yaw:0,pitch:0,ride:0,outfit:0,third:false,id:"006"});
const run = async (name,path,state,expected,action) => {
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  page.setDefaultTimeout(8500);
  const log = {name,requests:[]};
  result.cases.push(log);
  page.on("pageerror",e => result.errors.push(e.message));
  page.on("request",r => {
    const band = landName(r.url());
    if (band !== -1) log.requests.push(band);
  });
  if(state)await page.addInitScript(state => localStorage.setItem("world-ujs.walk.v1",JSON.stringify(state)),state);
  await page.goto(new URL(path,server.url).href);
  await page.waitForSelector("#scene[data-ready]");
  await page.waitForLoadState("networkidle");
  log.initial = await pose(page);
  assert.deepEqual([...log.requests].sort((a,b)=>a-b),expected);
  await action(page,log);
  log.end = await pose(page);
  assert.deepEqual(result.errors,[]);
  await page.close();
  console.log(name,log.requests,log.end);
};
try {
  await run("saved border crossing", "/?prefetch=off",save(-622),[1],async (p,log) => {
    assert.equal(log.initial[1],-622);
    const latch=Promise.withResolvers();
    await p.route("**/"+surface[2],async r => {await latch.promise;await r.continue()});
    const next=p.waitForRequest(r=>landName(r.url())===2);
    await p.keyboard.down("Shift");
    await p.keyboard.down("w");
    try {
      await next;
      await p.waitForTimeout(550);
      log.waiting = await livePose(p);
      assert(log.waiting[1] > -622 && log.waiting[1] < -610);
      await p.waitForTimeout(200);
      assert.deepEqual(await livePose(p),log.waiting);
      latch.resolve();
      await p.waitForFunction(()=>JSON.parse(document.querySelector("#scene").dataset.pose)[1]>-605);
    } finally {
      latch.resolve();
      await p.keyboard.up("w");
    }
    log.north = await livePose(p);
    await p.keyboard.down("s");
    await p.waitForFunction(()=>JSON.parse(document.querySelector("#scene").dataset.pose)[1]<-620);
    await p.keyboard.up("s");
    await p.keyboard.up("Shift");
    await livePose(p);
    assert.deepEqual(log.requests,[1,2]);
  });

  await run("cancel and replace", "/?place=005&view=first&prefetch=off",null,[0],async(p,log)=>{
    const latch=Promise.withResolvers();
    await p.route("**/"+surface[9],async r => {await latch.promise;await r.continue()});
    const next=p.waitForRequest(r=>landName(r.url())===9);
    await choose(p,"019");
    await next;
    await p.keyboard.press("Escape");
    await choose(p,"024");
    await waitForY(p,-689);
    log.selected=await livePose(p);
    latch.resolve();
    await p.waitForLoadState("networkidle");
    await p.waitForTimeout(500);
    assert.deepEqual(await livePose(p),log.selected);
    assert.deepEqual(log.requests,[0,9,1]);
    await choose(p,"019");
    await waitForY(p,336);
    await livePose(p);
    assert.deepEqual(log.requests,[0,9,1]);
  });

  await run("retry destination", "/?place=005&view=first&prefetch=off",null,[0],async (p,log)=>{
    await p.route("**/"+surface[1],r=>r.abort("internetdisconnected"),{times:1});
    await choose(p,"024");
    await p.waitForFunction(()=>document.getElementById("notice").textContent.includes("加载失败"));
    assert.deepEqual(await pose(p),log.initial);
    await choose(p,"024");
    await waitForY(p,-689);
    await livePose(p);
    assert.deepEqual(log.requests,[0,1,1]);
    await p.click("#info");
    await p.click("#pier");
    await waitForY(p,-50);
    await livePose(p);
    await p.keyboard.press("r");
    await p.locator("#courses button").first().click();
    await waitForY(p,-447);
    log.race=await livePose(p);
    await p.click("#leave");
    await waitForY(p,-50);
    await livePose(p);
  });

  await run("walking cancels a pending tour", "/?place=005&view=first&prefetch=off",null,[0],async (p,log)=>{
    const latch=Promise.withResolvers();
    await p.route("**/"+surface[2],async r => {await latch.promise;await r.continue()});
    const next=p.waitForRequest(r=>landName(r.url())===2);
    await p.click("#guide");
    await next;
    await p.keyboard.down("w");
    await p.waitForTimeout(350);
    await p.keyboard.up("w");
    const moved=await livePose(p);
    assert(moved[1]>-761 && moved[1]<-750);
    latch.resolve();
    await p.waitForLoadState("networkidle");
    await p.waitForTimeout(400);
    assert.deepEqual(await livePose(p),moved);
    assert.deepEqual(log.requests,[0,2]);
  });

  await run("interrupted crossing", "/?prefetch=off",save(-622),[1],async (p,log)=>{
    await p.route("**/"+surface[2],r=>r.abort("internetdisconnected"),{times:1});
    await p.keyboard.down("Shift");
    await p.keyboard.down("w");
    await p.waitForFunction(()=>document.getElementById("notice").textContent.includes("加载失败"));
    await p.keyboard.up("w");
    await p.keyboard.up("Shift");
    log.waiting=await livePose(p);
    assert(log.waiting[1]>-622 && log.waiting[1]<-610);
    await p.click("#info");
    await p.locator("#help [data-close]").first().click();
    await p.keyboard.down("Shift");
    await p.keyboard.down("w");
    await p.waitForFunction(()=>JSON.parse(document.querySelector("#scene").dataset.pose)[1]>-607);
    await p.keyboard.up("w");
    await p.keyboard.up("Shift");
    await livePose(p);
    assert.deepEqual(log.requests,[1,2,2]);
  });

  await run("blocked save falls back", "/?prefetch=off",{...save(920),x:-890},[2,14],async p=>{
    assert.equal((await livePose(p))[1],-563);
  });
  // At the old car and bike positions the current map contains water.
  // Both saves must show just the boat and allow returning to the shore.
  for(const ride of [1,2]) {
    const state={...save(-299),x:-365,id:"017",yaw:-Math.PI/2,ride,third:true,outfit:2};
    await run("vehicle save on water "+ride,"/?prefetch=off",state,[4],async(p,log)=>{
      assert.deepEqual(log.initial.slice(0,2),[state.x,state.y]);
      assert.equal(await p.innerText("#status"),"驾艇");
      assert.equal(await p.innerText("#drive"),"上车");
      assert.equal(await p.innerText("#vehicle"),"摩托");
      assert(await p.isDisabled("#drive") && await p.isDisabled("#vehicle"));
      await p.keyboard.down("w");
      try {
        await p.waitForFunction(()=>JSON.parse(document.querySelector("#scene").dataset.pose)[0]<-370);
      } finally { await p.keyboard.up("w") }
      await livePose(p);
      assert.equal(await p.innerText("#status"),"步行");
      await p.waitForFunction(()=>JSON.parse(localStorage.getItem("world-ujs.walk.v1")).ride===0);
      const restored=await p.evaluate(()=>JSON.parse(localStorage.getItem("world-ujs.walk.v1")));
      assert.equal(restored.outfit,state.outfit);
      assert.equal(restored.id,state.id);
    });
  }
  await run("blocked library save", "/?prefetch=off",{...save(-281),x:-361,id:"017",outfit:2,ride:2},
      [4],async(p,log)=>{
    const [x,y]=await livePose(p);
    assert.equal(Math.hypot(x+361,y+281),8);
    assert.equal(await p.innerText("#status"),"步行");
    assert.equal(await p.innerText("#drive"),"上车");
    await p.keyboard.down("w");
    try { await p.waitForFunction(y=>JSON.parse(document.querySelector("#scene").dataset.pose)[1]>y+.55,y) }
    finally { await p.keyboard.up("w") }
    await livePose(p);
    assert.deepEqual(log.requests,[4]);
  });
  await run("import obstructed library position", "/?place=002&view=first&prefetch=off", null,[4,5],async(p,log)=>{
    const state={...save(-281),x:-361,id:"017",outfit:2,ride:2};
    const data={service:"world-ujs",version:1,state,visited:["002","017"]};
    const payload={name:"江苏大学漫游.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))};
    const before=await p.evaluate(()=>localStorage.getItem("world-ujs.walk.v1"));
    async function send(accept) {
      const dialog=p.waitForEvent("dialog");
      const sent=p.locator("#file").setInputFiles(payload);
      const box=await dialog;
      const message=box.message();
      if (accept) await box.accept();
      else await box.dismiss();
      await sent;
      assert.match(message,/附近可步行/);
    }
    await send(false);
    assert.equal(await p.evaluate(()=>localStorage.getItem("world-ujs.walk.v1")),before);
    assert.deepEqual(await pose(p),log.initial);
    const next=p.waitForURL(new URL("/",server.url).href);
    await send(true);
    await next;
    await p.waitForSelector("#scene[data-ready]");
    const [x,y]=await livePose(p);
    assert.equal(Math.hypot(x+361,y+281),8);
    const [saved,visited]=await p.evaluate(()=>["world-ujs.walk.v1","world-ujs.visits.v1"].map(
        name=>JSON.parse(localStorage.getItem(name))));
    assert.deepEqual(saved,{...state,x,y,ride:0});
    assert(visited.includes("002") && visited.includes("017"));
  });
  await run("overview", "/sky-view?prefetch=off",null,[],async(p,log)=>{
    await choose(p,"024");
    await p.click("#mode");
    await p.waitForLoadState("networkidle");
    assert.deepEqual(log.requests,[]);
  });
  result.pass=true;
} finally {
  writeFileSync(join(output,"surface.json"),JSON.stringify(result,null,2)+"\n");
  await browser.close();
  server.stop(true);
}
