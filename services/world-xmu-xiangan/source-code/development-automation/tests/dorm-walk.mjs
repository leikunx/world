import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import {join} from "node:path";
const browser=await chromium.launch({channel:"msedge",args:["--enable-unsafe-swiftshader","--js-flags=--optimize-for-size"]});
try{
  for(const [x,z] of [[-430.5,-656],[-426.5,-694]]){
    const page=await browser.newPage({viewport:{width:768,height:432}});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.addInitScript(p=>localStorage.setItem("xmu-xiangan:route:v1",JSON.stringify(p)),
      {x,z:z+10,yaw:0,mode:"walk"});
    await page.goto("http://127.0.0.1:3023/?view=first&prefetch=0&audit=1");
    await page.waitForFunction(()=>window.xaReview && document.body.dataset.detail==="ready" && document.body.dataset.mode==="walk");
    const pose=()=>page.evaluate(()=>window.xaReview.camera.position.toArray());
    const start=await pose();
    console.log("start",start);
    assert.ok(Math.hypot(start[0]-x,start[2]-z-10)<.1);
    await page.keyboard.down("w");
    try{
      await page.waitForFunction(target=>window.xaReview.camera.position.z<=target,z-10,{timeout:60000});
    }finally{
      await page.keyboard.up("w");
      console.log("stop",await pose());
      await page.screenshot({path:join(process.argv[2],"passage"+z+".png")});
    }
    const end=await pose();
    assert.ok(Math.abs(end[0]-x)<.1 && Math.abs(end[1]-start[1])<2);
    assert.deepEqual(errors,[]);
    await page.close();
  }
}finally{await browser.close()}
