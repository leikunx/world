import {chromium} from "@playwright/test";
import assert from "node:assert/strict";
import {join} from "node:path";
const browser=await chromium.launch({channel:"msedge",args:["--enable-unsafe-swiftshader","--js-flags=--optimize-for-size"]});
try{
  const page=await browser.newPage({viewport:{width:960,height:540}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:3023/?view=first&place=siyuan&prefetch=0&audit=1");
  await page.waitForFunction(()=>window.xaReview?.scene.getObjectByName("SiyuanVestibule") && document.body.dataset.mode==="walk");
  const pose=()=>page.evaluate(()=>{
    const {scene,camera}=window.xaReview;
    return scene.getObjectByName("Sculta_siyuan").worldToLocal(camera.position.clone()).toArray();
  });
  const start=await pose();
  console.log(start);
  assert.ok(Math.hypot(start[0],start[2]-51)<.1);
  assert.match(await page.locator("#where").innerText(),/思源餐厅/);
  await page.screenshot({path:join(process.argv[2],"arrival.png")});
  await page.keyboard.down("w");
  try{
    await page.waitForFunction(()=>{
      const {scene,camera}=window.xaReview;
      return scene.getObjectByName("Sculta_siyuan").worldToLocal(camera.position.clone()).z<36;
    },null,{timeout:45000});
    await page.waitForTimeout(1800);
  }finally{await page.keyboard.up("w")}
  const end=await pose();
  console.log(end);
  assert.ok(end[2]>=34.3 && end[2]<36 && Math.abs(end[0])<.2);
  assert.ok(Math.abs(end[1]-start[1])<.5);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
