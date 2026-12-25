import * as T from "three";
import { interior, programs, type Venue } from "./interior";
import { add, openSheet } from "./ui";

export function visit(id: Venue) {
  const dialog = document.querySelector<HTMLDialogElement>("#sheet")!;
  if (!dialog.open) return;
  const content = openSheet(id === "library" ? "德旺图书馆" : "爱秋体育馆");
  const room = interior(id);
  const renderer = new T.WebGLRenderer({antialias:true});
  const canvas = renderer.domElement;
  canvas.style.cssText = "width:100%;height:min(50dvh,420px);touch-action:none;border-radius:12px";
  canvas.tabIndex = 0;
  canvas.ariaLabel = "室内漫游，拖动观察，WASD 行走";
  content.append(canvas);
  const caption = add(content,"p");
  const row = add(content,"div","","row");
  const held = new Set<string>();
  let x=0,z=room.depth-.8,h=room.rise,yaw=0,pitch=-.03;
  const camera = new T.PerspectiveCamera(72,1,.04,160);
  const limit = Math.PI / 2 - .01;
  let last=0,frame=0;
  function draw(time:number) {
    frame=0;
    if (!dialog.open || !canvas.isConnected) return;
    const dt=last ? Math.min(.25,(time-last)/1000) : 0;
    last=time;
    const axis=(a:string,b:string)=>Number(held.has(a))-Number(held.has(b));
    yaw+=axis("ArrowLeft","ArrowRight")*dt*1.7;
    pitch=T.MathUtils.clamp(pitch+axis("ArrowUp","ArrowDown")*dt*1.5,-limit,limit);
    const forward=axis("KeyW","KeyS"),right=axis("KeyD","KeyA");
    // Preserve collision resolution even when rendering falls below 20 fps.
    const steps=Math.max(1,Math.ceil(dt/.05));
    for(let i=0;i<steps;i++){
    const stride=dt/steps*4/Math.max(1,Math.hypot(forward,right));
    const nx=x+stride*(right*Math.cos(yaw)-forward*Math.sin(yaw));
    const nz=z-stride*(forward*Math.cos(yaw)+right*Math.sin(yaw));
    const a=room.step(nx,z,h);
    if(a!==null){x=nx;h=a}
    const b=room.step(x,nz,h);
    if(b!==null){z=nz;h=b}
    }
    camera.position.set(x,h+1.62,z);
    camera.rotation.set(pitch,yaw,0,"YXZ");
    const floor=Math.round(h/room.rise);
    caption.textContent=(floor+1)+"F · "+programs[id][floor];
    canvas.dataset.position=[x,h,z].map(v=>v.toFixed(2)).join(",");
    canvas.dataset.pitch=pitch.toFixed(3);
    renderer.render(room.scene,camera);
    if(held.size)request();else last=0;
  }
  function request(){if(!frame)frame=requestAnimationFrame(draw)}
  function resize(){
    const w=canvas.clientWidth,d=canvas.clientHeight;
    if(!w||!d)return;
    renderer.setSize(w,d,false);
    camera.aspect=w/d;camera.updateProjectionMatrix();request();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  const inputs = new AbortController();
  const {signal}=inputs;
  const keys={KeyW:"前进",KeyS:"后退",KeyA:"左移",KeyD:"右移",ArrowLeft:"左转",ArrowRight:"右转",ArrowUp:"抬头",ArrowDown:"低头"};
  for(const [code,text] of Object.entries(keys)){
    const key=add(row,"button",text);
    key.style.touchAction="none";
    key.onpointerdown=e=>{key.setPointerCapture(e.pointerId);held.add(code);request()};
    key.onlostpointercapture=()=>held.delete(code);
    key.onclick=e=>{if(e.detail===0){held.add(code);request();setTimeout(()=>held.delete(code),160)}};
  }
  row.style.flexWrap="wrap";
  add(content,"p","拖动观察，WASD 行走，左右方向键转身，上下方向键调整视线。沿楼梯向北上楼，向南下楼。关闭后回到校园原位。室内布局为参考复原。");
  dialog.addEventListener("keydown",e=>{if(Object.hasOwn(keys,e.code)){e.preventDefault();held.add(e.code);request()}},{signal});
  window.addEventListener("keyup",e=>held.delete(e.code),{signal});
  window.addEventListener("blur",()=>held.clear(),{signal});
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return;
    yaw-=e.movementX*.006;pitch=T.MathUtils.clamp(pitch-e.movementY*.006,-limit,limit);request()
  };
  canvas.focus();resize();
  dialog.addEventListener("close",()=>{
    inputs.abort();observer.disconnect();cancelAnimationFrame(frame);
    room.scene.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      o.geometry.dispose();
      for(const m of [o.material].flat()){m.map?.dispose();m.dispose()}
    });
    renderer.dispose();renderer.forceContextLoss();canvas.remove();
  },{once:true});
}
