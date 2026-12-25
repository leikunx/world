import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import {join} from "node:path";
const browser = await chromium.launch({channel:"msedge", args:["--enable-unsafe-swiftshader"]});
try {
  const page = await browser.newPage({viewport:{width:1100,height:800}});
  page.setDefaultTimeout(60000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  const resources=[];
  page.on("request",r=>resources.push(r.url()));
  await page.goto("http://127.0.0.1:3023/?view=first&prefetch=0&audit=1");
  await page.waitForSelector('body[data-camera="first"][data-detail="ready"]');
  await page.waitForFunction(()=>!!window.xaReview);
  await page.waitForFunction(()=>window.xaReview.scene.getObjectByName("SouthAxisSteps")?.material.map?.name==="granite_tile");
  await page.waitForFunction(()=>!!window.xaReview.scene.getObjectByName("SouthGateLeafClusters"));
  const visibleBeds=()=>page.evaluate(()=>{
    let count=0;
    window.xaReview.scene.traverseVisible(o=>{if(o.name==="SouthGateLeafClusters")count++});
    return count;
  });
  const nearBeds=await visibleBeds();
  assert(nearBeds>0 && nearBeds<10,"Only nearby hedge leaves should render");
  await page.screenshot({path:join(process.argv[2],"gate-first.png")});
  assert(!resources.some(r=>r.includes("/visit-")));
  for(const [name,id] of [["德旺馆内漫游","library"],["爱秋馆内漫游","arena"]]){
    await page.keyboard.press("j");
    await page.getByRole("button",{name}).click();
    const canvas=page.locator("dialog canvas[data-position]");
    await canvas.waitFor();
    const initial=await canvas.getAttribute("data-position");
    await page.keyboard.down("w");
    try {await page.waitForFunction(p=>document.querySelector("dialog canvas").dataset.position!==p,initial,{timeout:10000})}
    finally {await page.keyboard.up("w")}
    await canvas.screenshot({path:join(process.argv[2],id+".png")});
    if(id==="library"){
      // Clear the turnstiles before stepping around the column at (0,17).
      for (const [key,axis,target] of [["w",2,24],["d",0,2],["w",2,0.15],["a",0,0.15]]) {
        await page.keyboard.down(key);
        try {
          await page.waitForFunction(([key,axis,target])=>{
            const value=Number(document.querySelector("dialog canvas").dataset.position.split(",")[axis]);
            return key==="d" ? value>=target : value<=target;
          },[key,axis,target],{timeout:60000});
        } finally {await page.keyboard.up(key)}
      }
      await page.keyboard.down("ArrowUp");
      try {
        await page.waitForFunction(()=>Number(document.querySelector("dialog canvas").dataset.pitch)>1.55);
      } finally {await page.keyboard.up("ArrowUp")}
      const [x,,z]=(await canvas.getAttribute("data-position")).split(",").map(Number);
      assert(Math.hypot(x,z)<1,"Skylight camera must be within 1m of the atrium axis");
      await canvas.screenshot({path:join(process.argv[2],"library-up.png")});
      await page.keyboard.down("ArrowDown");
      try {
        await page.waitForFunction(()=>Number(document.querySelector("dialog canvas").dataset.pitch)<.05);
      } finally {await page.keyboard.up("ArrowDown")}
    }
    console.log(id,initial,await canvas.getAttribute("data-position"));
    await page.keyboard.press("Escape");
    await canvas.waitFor({state:"detached"});
    await page.waitForSelector('body[data-camera="first"][data-scene="game"]');
  }
  await page.evaluate(()=>{
    const {camera,frames}=window.xaReview;
    camera.position.set(151,24,-133);
    camera.lookAt(151,20,-173);
    frames.draw();
  });
  await page.waitForFunction(()=>window.xaReview.scene.getObjectByName("MusicSlats")!==undefined);
  assert.deepEqual(errors,[]);
  assert.equal(await visibleBeds(),0);
  console.log("stage slats loaded, near beds",nearBeds);
  for (const [name,x,z] of [
    ["KunluanDetails",69,82],["linDetails",358,-311],["jingfengDetails",500,-480],
    ["observatoryDetails",-466,-104],["poolDetails",0,-562],["aiqiuDetails",-142,-570],
    ["Sculta_siyuan",-306,-614],["Sculta_stadium",662,-290]
  ]) {
    await page.evaluate(([x,z])=>{
      const {camera,frames}=window.xaReview;
      camera.position.set(x,45,z+85);
      camera.lookAt(x,20,z);
      frames.draw();
    },[x,z]);
    await page.waitForFunction(name=>!!window.xaReview.scene.getObjectByName(name),name);
    console.log(name);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
