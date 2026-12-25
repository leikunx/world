import {chromium} from "@playwright/test";
import {writeFileSync} from "node:fs";
import {join} from "node:path";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--enable-unsafe-swiftshader","--js-flags=--optimize-for-size"]});
try {
  const page=await browser.newPage({viewport:{width:768,height:432}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
  await page.goto("http://127.0.0.1:3023/?view=first&prefetch=0&audit=1");
  await page.waitForFunction(()=>!!window.xaReview && document.body.dataset.detail==="ready");
  const data=await page.evaluate(()=>{
    const {camera,scene,frames,renderer}=window.xaReview;
    const sign=scene.getObjectByName("BaminEntrance");
    const local=(x,y,z)=>sign.localToWorld(camera.position.clone().set(x,y,z));
    camera.position.copy(local(3.3,1.65,14.5));
    camera.lookAt(local(-.5,4.45,0));
    camera.fov=47;
    camera.updateProjectionMatrix();
    frames.draw();
    renderer.render(scene,camera);
    const entrance=renderer.domElement.toDataURL();
    // Preserve the regression view above. Approximate the wider frontal
    // campus photograph XQFG-4 separately, using the plinth and apex.
    camera.position.copy(local(.45,1.65,16.2));
    camera.lookAt(local(-.83,5.31,0));
    camera.fov=45;
    camera.updateProjectionMatrix();
    frames.draw();
    renderer.render(scene,camera);
    return {entrance,frontal:renderer.domElement.toDataURL()};
  });
  for(const [name,url] of Object.entries(data)){
    writeFileSync(join(process.argv[2],name+".png"),Buffer.from(url.split(",")[1],"base64"));
  }
  assert.notEqual(data.entrance===data.frontal,true,"camera views must differ");
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
