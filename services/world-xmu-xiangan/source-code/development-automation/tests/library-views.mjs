import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
const read = file => JSON.parse(readFileSync("test/dataset/001-德旺图书馆/" + file + ".json","utf8"));
const view = name => read("02-标准视图/" + name + "/相机参数");
const air = view("02-南面航拍"), map = view("03-校图斜视");
const browser = await chromium.launch({channel:"msedge",args:["--enable-unsafe-swiftshader"]});
try {
  const [width,height] = air.分辨率;
  // The full-resolution photo comparison only needs the offscreen camera.
  const page = await browser.newPage({viewport:{width:width/2,height:height/2}});
  const errors = [];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(m.type()==="error" && /shader|WebGLProgram/i.test(m.text())) errors.push(m.text());
  });
  await page.goto("http://127.0.0.1:3023/?view=first&prefetch=0&audit=1");
  await page.waitForFunction(()=>!!window.xaReview && document.body.dataset.detail==="ready",null,{timeout:90000});
  async function checkWindowLayer(overview) {
    await page.waitForFunction(overview=>{
      const {scene}=window.xaReview;
      const panes=scene.getObjectByName("XA02_OverviewGlass");
      const glass=scene.getObjectByName("XA02_joinery")?.getObjectByName("glass");
      if(!panes || !glass || panes.count!==glass.count)return false;
      let simple=false, detailed=false, palms=false;
      scene.traverseVisible(node=>{
        if(node.name==="SouthAxisPalmOverview")palms=true;
        if(node===panes)simple=true;
        if(node===glass)detailed=true;
      });
      return simple===overview && detailed!==overview && palms===overview;
    },overview,{timeout:30000});
  }
  await checkWindowLayer(false);
  const pool = await page.evaluate(()=>{
    const {camera,scene,renderer} = window.xaReview;
    const plaza=scene.getObjectByName("SouthAxisPlaza");
    const water=plaza.getObjectByName("SouthAxisPlaza_water");
    if(!water.material.defines?.PLAZA_BASIN || !plaza.getObjectByName("SouthBasin"))
      throw Error("Basin detail missing");
    const shot=camera.clone();
    shot.position.copy(plaza.localToWorld(camera.position.clone().set(-20,1.65,21)));
    shot.lookAt(plaza.localToWorld(camera.position.clone().set(-30,.6,2)));
    renderer.render(scene,shot);
    return renderer.domElement.toDataURL();
  });
  writeFileSync(join(process.argv[2],"basin.png"),Buffer.from(pool.split(",")[1],"base64"));
  await page.click("#map");
  await page.waitForSelector('body[data-scene="sandbox"]');
  await checkWindowLayer(true);
  const aerial = await page.evaluate(({air,transform})=>{
    const {camera,scene,renderer} = window.xaReview;
    const root = scene.getObjectByName("XA02_Dewang");
    root.updateWorldMatrix(true,false);
    const world = point => root.position.clone().fromArray(point).applyMatrix4(root.matrixWorld);
    if(world([0,0,0]).distanceTo(root.position.clone().fromArray(transform.平移))>.01 ||
      Math.abs(root.rotation.y-transform.绕Y弧度)>.001) throw Error("XA02 transform drift");
    const shot = camera.clone();
    shot.position.copy(world(air.位置));
    shot.lookAt(world(air.目标));
    shot.fov = air.垂直视野度;
    shot.aspect = air.分辨率[0]/air.分辨率[1];
    shot.updateProjectionMatrix();
    const {width,height}=renderer.domElement;
    try {
      renderer.setDrawingBufferSize(...air.分辨率,1);
      renderer.render(scene,shot);
      return renderer.domElement.toDataURL();
    } finally {
      renderer.setDrawingBufferSize(width,height,1);
    }
  },{air,transform:read("地点").室外变换});
  writeFileSync(join(process.argv[2],"aerial.png"),Buffer.from(aerial.split(",")[1],"base64"));
  const grid = await page.evaluate(origin=>window.captureGrid(...origin),map.格网起点);
  writeFileSync(join(process.argv[2],"grid.png"),Buffer.from(grid.split(",")[1],"base64"));
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
