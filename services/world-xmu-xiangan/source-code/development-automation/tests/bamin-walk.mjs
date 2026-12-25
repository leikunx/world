import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { readFileSync,writeFileSync } from "node:fs";
import { join } from "node:path";
const read=file=>JSON.parse(readFileSync(new URL("../../../test/dataset/002-八闽园/"+file,import.meta.url)));
const route=read("05-交互场景/步行.json"),place=read("地点.json");
const [x,z]=place.入口世界XZ, yaw=-place.旋转Y;
const key="xmu-xiangan:route:v1";
const start={x:x-Math.sin(yaw)*route.起点[1],z:z+Math.cos(yaw)*route.起点[1],yaw,mode:"walk"};
const browser=await chromium.launch({channel:"msedge",args:["--enable-unsafe-swiftshader","--js-flags=--optimize-for-size"]});
try{
  const page=await browser.newPage({viewport:{width:768,height:432}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  const ready=()=>page.waitForFunction(()=>window.xaReview && document.body.dataset.detail==="ready" && document.body.dataset.mode==="walk");
  const pose=()=>page.evaluate(()=>{
    const {scene,camera}=window.xaReview;
    return scene.getObjectByName("BaminEntrance").worldToLocal(camera.position.clone()).toArray();
  });
  const check=async target=>{
    const p=await pose();
    console.log(target,p);
    assert.ok(Math.hypot(p[0]-target[0],p[2]-target[1])<=route.容差米);
  };
  const url="http://127.0.0.1:3023/?view=first&prefetch=0&audit=1";
  await page.goto(url+"&place=bamin");
  await ready();
  await check(route.起点);
  assert.match(await page.locator("#where").innerText(),/八闽园/);
  const begin=Date.now();
  await page.keyboard.down("w");
  try{
    await page.waitForFunction(end=>{
      const {scene,camera}=window.xaReview;
      return scene.getObjectByName("BaminEntrance").worldToLocal(camera.position.clone()).z<=end+.18;
    },route.终点[1],{timeout:route.超时秒*1000});
  }finally{await page.keyboard.up("w")}
  assert.ok(Date.now()-begin<=route.超时秒*1000);
  await page.waitForFunction(({key,start})=>{
    const p=JSON.parse(localStorage.getItem(key));
    return Math.hypot(p.x-start.x,p.z-start.z)>=4.5;
  },{key,start},{timeout:5000});
  await check(route.终点);
  await page.screenshot({path:join(process.argv[2],"walk.png")});
  const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  writeFileSync(join(process.argv[2],"walk.json"),JSON.stringify(saved));
  await page.goto(url);
  await ready();
  await check(route.终点);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
