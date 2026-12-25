import {chromium} from "@playwright/test";
import {join} from "node:path";
import {writeFileSync} from "node:fs";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--enable-unsafe-swiftshader","--js-flags=--optimize-for-size"]});
try{
  const page=await browser.newPage({viewport:{width:768,height:432}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem("xmu-xiangan:route:v1",
    JSON.stringify({x:-317,z:-526,yaw:Math.PI/2,mode:"car"})));
  await page.goto("http://127.0.0.1:3023/?view=first&prefetch=0&audit=1");
  await page.waitForFunction(()=>window.xaReview && document.body.dataset.detail==="ready" && document.body.dataset.mode==="car");
  const trace=await page.evaluate(async()=>{
    const {camera}=window.xaReview;
    const held=new Set(),frames=[];
    function key(code,down){
      if(held.has(code)===down)return;
      if(down)held.add(code);else held.delete(code);
      window.dispatchEvent(new KeyboardEvent(down?"keydown":"keyup",{code,bubbles:true}));
    }
    const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
    let prev=0,arc=0,last=performance.now(),speed=0,braking=false;
    const start=last;
    try{
      while(performance.now()-start<90000){
        // The driver's eye sits 42 cm to the left of the vehicle centre.
        const yaw=-camera.rotation.y;
        const x=camera.position.x+.42*Math.cos(yaw),z=camera.position.z+.42*Math.sin(yaw),y=camera.position.y;
        const u=x+317,v=z+538,angle=Math.atan2(u,v);
        arc+=wrap(angle-prev);
        prev=angle;
        const exit=arc>2*Math.PI+.85;
        const a=arc+.36;
        const dx=(exit?36:12*Math.sin(a))-u,dz=(exit?-2:12*Math.cos(a))-v;
        const turn=wrap(Math.atan2(dx,-dz)+camera.rotation.y);
        frames.push({x,y,z,arc,speed,exit,r:Math.hypot(u,v)});
        if(exit && u>=29)braking=true;
        if(braking && speed<.01)break;
        key("KeyW",!braking && speed<8);
        key("Space",braking);
        key("KeyA",!braking && turn<-.045);
        key("KeyD",!braking && turn>.045);
        // The render loop may skip animation frames. Measure between
        // distinct simulation updates, never treating a skipped frame as a stop.
        let now,travel;
        do{
          now=await new Promise(requestAnimationFrame);
          travel=Math.hypot(camera.position.x+.42*Math.cos(camera.rotation.y)-x,
            camera.position.z-.42*Math.sin(camera.rotation.y)-z);
        }while(travel<1e-5 && now-last<250);
        speed=travel/Math.max(.001,Math.min(.08,(now-last)/1000));
        last=now;
      }
    }finally{for(const code of held)key(code,false)}
    return frames;
  });
  writeFileSync(join(process.argv[2],"drive.json"),JSON.stringify(trace));
  await page.screenshot({path:join(process.argv[2],"exit.png")});
  const ring=trace.filter(f=>!f.exit),end=trace.at(-1);
  console.log(ring.length,Math.min(...ring.map(f=>f.r)),Math.max(...ring.map(f=>f.r)),end);
  assert.ok(ring.every(f=>f.r>=8 && f.r<=16));
  assert.ok(trace.every(f=>Math.abs(f.y-trace[0].y)<2));
  assert.ok(end.exit && end.x>=-288 && Math.abs(end.z+540)<4 && end.speed<.01);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
