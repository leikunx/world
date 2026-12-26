import { boatFactory } from "@libraries/world-actors/boat";
import { canopyFactory } from "@libraries/world-actors/canopy";
import { DriveMotion } from "@libraries/world-actors/drive";
import {TrialRun,trialRecords,clockText,medal,line} from "@libraries/world-actors/trials";
import { bikeFactory } from "@libraries/world-actors/bike";
import { carFactory } from "@libraries/world-actors/car";
import { shadowFactory } from "@libraries/world-actors/shadow";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sets } from "@libraries/world-actors/appearance";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import * as T from "three";
import {decodeMesh} from "./mesh";
import {nearbyFooting} from "./surface";
import {terrainMesh} from "./terrain";
import {campusKmh,vehicleSpeed} from "./traffic.js";
import {detectTier,contextOptions,renderRatio} from "@libraries/world-performance";
const {contact}=shadowFactory({CanvasTexture: T.CanvasTexture,Group: T.Group,Mesh: T.Mesh,MeshBasicMaterial: T.MeshBasicMaterial,PlaneGeometry: T.PlaneGeometry});
const tier=detectTier();
const $=id=>document.getElementById(id),canvas=$("scene");
const scene=new T.Scene(), camera=new T.PerspectiveCamera(), ortho=new T.OrthographicCamera();
const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
const whiteMaterial=new T.MeshStandardMaterial({color:0xeeeae1,flatShading:true,side:T.DoubleSide});
const sun=new T.DirectionalLight(0xffffff,2.1);
sun.position.set(-30,-45,70);
const ambient=new T.HemisphereLight(0xffffff,0xc9d8f0,2.35);ambient.position.set(0,0,1);scene.add(sun,ambient);
function makeMesh(pos,colors){
 const g=new T.BufferGeometry();
 g.setAttribute("position",new T.BufferAttribute(pos,3));
 g.setAttribute("color",new T.BufferAttribute(colors,3,true));
 const m=new T.Mesh(g,material);
 scene.add(m);return m;
}
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),pi=Math.PI;
let timer;
function note(t,delay=2400){clearTimeout(timer);$("notice").textContent=t;if(delay)timer=setTimeout(()=>note("",0),delay)}
async function get(name,priority="high"){
 const res=await fetch("/assets/"+name,{priority});
 if(!res.ok)throw Error(name);
 return res;
}
async function unpack(names,priority){
 const data=[];
 if(priority==="low"){
  for(const n of names){
   if(document.hidden||!navigator.onLine||navigator.connection?.saveData||/2g|3g/.test(navigator.connection?.effectiveType))throw new DOMException("Paused","AbortError");
   data.push(await (await get(n,priority)).arrayBuffer());
  }
 }else data.push(...await Promise.all(names.map(async n=>(await get(n,priority)).arrayBuffer())));
 return new Uint8Array(await new Response(new Blob(data).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}
function createPlayer(prepare){
 const root=new T.Group(),body=new T.Group(),bike=new T.Group(),car=new T.Group();
 root.add(body,bike,car);
 const navy=0x355074,dark=0x202632,skin=0xf2bf98;
 function part(parent,geometry,color,x,y,z){
  const m=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.78}));
  m.position.set(x,y,z);parent.add(m);return m;
 }
 const box=(parent,w,d,h,...args)=>part(parent,new T.BoxGeometry(w,d,h),...args);
 const ball=(parent,r,...args)=>part(parent,new T.SphereGeometry(r,16,12),...args);
 const torso=box(body,.46,.29,.59,0x157e75,0,0,1.13);
 box(body,.36,.16,.45,navy,0,-.18,1.13);
 ball(body,.195,skin,0,0,1.61);ball(body,.201,dark,0,-.022,1.68).scale.z=.8;
 const limbs=[];
 for(const side of [-1,1]){
  const leg=new T.Group(),arm=new T.Group();body.add(leg,arm);
  leg.position.set(.12*side,0,.86);arm.position.set(.29*side,0,1.38);
  box(leg,.18,.21,.75,navy,0,0,-.37);
  box(leg,.19,.32,.13,0xeeeeee,0,.05,-.785);
  box(arm,.125,.17,.52,0x157e75,0,0,-.255);ball(arm,.077,skin,0,0,-.57);
  limbs.push({leg,arm,side});
 }
 bike.rotation.x=car.rotation.x=Math.PI/2;
 const shadow=new T.Group();shadow.rotation.x=Math.PI/2;root.add(shadow);
 contact(shadow,2,2);
 const sprung=new T.Group(),parasol=new T.Group();
 car.add(sprung);parasol.rotation.x=Math.PI/2;root.add(parasol);
 const straps=[-1,1].map(s=>({shoulder:new T.Vector3(.22*s,1.39,0),grip:new T.Vector3(.36*s,1.27,-.23)}));
 const boat=new T.Group();boat.rotation.x=Math.PI/2;root.add(boat);
 const hull=boatFactory({BoxGeometry:T.BoxGeometry,BufferGeometry:T.BufferGeometry,CylinderGeometry:T.CylinderGeometry,Group:T.Group,Mesh:T.Mesh,MeshPhongMaterial:T.MeshPhongMaterial,SphereGeometry:T.SphereGeometry});let jet;
 let wing;
 let motorcycle,turn,brake;
 const cloth=new Map();
 let previous=-1;
 let avatar,mixer,actions,current,animTime=0,settleUntil=0;
 root.install=async bytes=>{
  const asset=await new GLTFLoader().parseAsync(bytes.buffer,"");
  await prepare(asset.scene);
  avatar=asset.scene;
  avatar.rotation.set(Math.PI/2,Math.PI,0);
  avatar.traverse(node=>{
   if(node.isMesh&&node.material.color)cloth.set(node.material,node.material.color.clone());
  });
  root.add(avatar);
  mixer=new T.AnimationMixer(avatar);
  actions=new Map(asset.animations.map(clip=>[clip.name,mixer.clipAction(clip)]));
  canvas.dataset.avatar="ready";
 };
 root.animate=(ride,phase,moving,outfit,steering,speed,airborne,boost,landing,motion,boating)=>{
  boat.visible=boating;
  if(boating){jet??=hull(boat);jet(speed)}

  parasol.visible=landing;
  if(landing){
   wing??=canopyFactory({BufferGeometry:T.BufferGeometry,Color:T.Color,CylinderGeometry:T.CylinderGeometry,DoubleSide:T.DoubleSide,DynamicDrawUsage:T.DynamicDrawUsage,Float32BufferAttribute:T.Float32BufferAttribute,Group:T.Group,LineBasicMaterial:T.LineBasicMaterial,LineSegments:T.LineSegments,MathUtils:T.MathUtils,Mesh:T.Mesh,MeshLambertMaterial:T.MeshLambertMaterial,Vector3:T.Vector3})(parasol,straps);
   wing({canopy:1,glideForward:speed/7,glideRight:steering});
  }
  if(ride===1){
   motorcycle??=bikeFactory({AdditiveBlending: T.AdditiveBlending,BufferAttribute: T.BufferAttribute,BufferGeometry: T.BufferGeometry,Color: T.Color,CylinderGeometry: T.CylinderGeometry,ExtrudeGeometry: T.ExtrudeGeometry,Float32BufferAttribute: T.Float32BufferAttribute,Group: T.Group,MathUtils: T.MathUtils,Mesh: T.Mesh,MeshBasicMaterial: T.MeshBasicMaterial,MeshStandardMaterial: T.MeshStandardMaterial,Quaternion: T.Quaternion,Shape: T.Shape,TorusGeometry: T.TorusGeometry,Vector2: T.Vector2,Vector3: T.Vector3},mergeGeometries).chassis(bike);
   motorcycle.update(performance.now()/1000,{speed,boosted:boost,flying:airborne,falling:false});
  }
  if(ride===2){
   if(!turn){
    const {coachwork,createSportWheels}=carFactory({BoxGeometry: T.BoxGeometry,BufferAttribute: T.BufferAttribute,BufferGeometry: T.BufferGeometry,CircleGeometry: T.CircleGeometry,Color: T.Color,CubicInterpolant: T.CubicInterpolant,CylinderGeometry: T.CylinderGeometry,DoubleSide: T.DoubleSide,DynamicDrawUsage: T.DynamicDrawUsage,ExtrudeGeometry: T.ExtrudeGeometry,Float32BufferAttribute: T.Float32BufferAttribute,Group: T.Group,InstancedMesh: T.InstancedMesh,LatheGeometry: T.LatheGeometry,Material: T.Material,MathUtils: T.MathUtils,Matrix4: T.Matrix4,Mesh: T.Mesh,MeshBasicMaterial: T.MeshBasicMaterial,MeshPhongMaterial: T.MeshPhongMaterial,Object3D: T.Object3D,Shape: T.Shape,ShapeUtils: T.ShapeUtils,Sphere: T.Sphere,Vector2: T.Vector2,Vector3: T.Vector3},mergeGeometries);
    brake=coachwork(sprung,(m,glass)=>{m.shininess=glass?110:90;m.specular.setHex(0xe7efee)});
    turn=createSportWheels(car);
   }
   sprung.rotation.set(motion.pitch,0,motion.roll);turn(phase/2.4/.37,steering*.38);brake(!moving||motion.brake>.1);
  }
  if(avatar){
   if(previous!==outfit){
    for(const [m,original] of cloth){
     const tone=sets[outfit]?.[m.name];
     if(tone)m.color.setHex(tone);else m.color.copy(original);
    }
    previous=outfit;
   }
   avatar.visible=ride!==2;
   const action=actions.get(boating?"Surf":landing?"Drop":ride===1?"Bike":airborne?(moving?"Glide":"Hover"):moving?"Run":"Idle");
   const now=performance.now();
   if(current!==action){
    current?.fadeOut(.16);
    action.reset().play();
    if(current){action.fadeIn(.16);settleUntil=now+180}
    current=action;
   }
   mixer.update(Math.min(.05,(now-animTime)/1000));
   animTime=now;
   if(now<settleUntil)root.userData.wake();

  }
  body.visible=!avatar&&ride!==2;bike.visible=ride===1;car.visible=ride===2;
  shadow.visible=!airborne&&!boating;
  shadow.scale.set(ride===2?2:.76,1,ride===2?3.33:ride===1?1.55:.8);
  body.position.z=ride===1?.16:0;
  for(const {leg,arm,side} of limbs){
   const step=Math.sin(phase)*side*.58;
   leg.rotation.x=ride===1?.7+step*.6:step;
   arm.rotation.x=ride===1?1.04:-step*.72;
  }
 };
 return root;
}
function upload(a){
 const {pos,colors}=decodeMesh(a);
 return makeMesh(pos,colors);
}
export async function main(config,initial,spawn,hill,lake){
 const surface=spawn?.land,land=surface?.data;
 const renderer=new T.WebGLRenderer({canvas,...contextOptions(tier)});
 renderer.outputColorSpace=T.LinearSRGBColorSpace;
 const params=new URLSearchParams(location.search);
 const walk=location.pathname==="/";
 document.body.classList.toggle("walk",walk);
 const {format,views,skyImage,hero,places,stairs,tiles,ranges}=config;
 const base=upload(initial);
 initial=null;
 // Keep a single overview draw. Suppress coarse faces as each complete
 // detail tile arrives, and bring them back on eviction or distant views.
 const spans=Object.entries(ranges);
 if(format!=="UJS4"||spans.length!==Object.keys(tiles).length||
    spans.some(([key,n])=>!Object.hasOwn(tiles,key)||!Number.isSafeInteger(n)||n<0)||
    spans.reduce((sum,[,n])=>sum+n*3,0)!==base.geometry.attributes.position.count)
   throw Error("Invalid overview ranges");
 const baseIndex=new T.BufferAttribute(new Uint32Array(base.geometry.attributes.position.count),1);
 baseIndex.setUsage(T.DynamicDrawUsage);
 base.geometry.setIndex(baseIndex);
 let overviewState;
 function syncOverview(){
  const active=[];
  for(const [key,m] of cache){
   m.visible=(walk||width<=850)&&distance(key)<(walk?285:450);
   if(m.visible)active.push(key);
  }
  const state=active.join("/");
  if(state===overviewState)return;
  overviewState=state;
  let first=0,count=0;
  for(const [key,n] of spans){
   const end=first+3*n;
   if(!cache.get(key)?.visible)for(let i=first;i<end;i++)baseIndex.array[count++]=i;
   first=end;
  }
  base.geometry.setDrawRange(0,count);
  baseIndex.needsUpdate=true;
 }
 const terrain=terrainMesh(new Int16Array(hill.buffer));
 const hills=makeMesh(terrain.pos,terrain.colors);
 hills.geometry.setIndex(new T.BufferAttribute(terrain.indices,1));
 for(const [key,mesh] of Object.entries({base,hills})){
  const bound=config.bounds[key];
  if(bound.length!==4||!bound.every(Number.isFinite)||bound[3]<=0)throw Error("Invalid scene bounds");
  mesh.geometry.boundingSphere=new T.Sphere(new T.Vector3().fromArray(bound),bound[3]);
 }
 const outline=new T.Box3Helper(new T.Box3(),0xff8522);scene.add(outline);
 // Keep the controls responsive and the current player model visible
 // while the driver links the new materials against the actual fog and lights.
 async function prepare(object){
  if(renderer.extensions.has("KHR_parallel_shader_compile"))
   await renderer.compileAsync(object,camera,scene);
 }
 let player,radar,map2;
 let requested=false;
 let third=params.get("view")!=="first",ride=0,stride=0,outfit=0;
 const styles=["海盐橙","极光蓝","落日红"];
 const saveKey="world-ujs.walk.v1",byId=id=>places.find(p=>p[0]===id);
 let place=spawn?.target||byId(params.get("place"))||byId(({south:"003",east:"005"})[params.get("gate")])||places[2];
 let white=!walk&&(params.get("mode")==="whitebox"||params.get("mode")==="white"||(!location.pathname.startsWith("/campus")&&params.get("mode")!=="sandbox"));
 let returning=false,journey=[],x,y,z,yaw,pitch,width,tags=walk?params.get("labels")==="on":params.get("labels")!=="off",guide=false,leg=0,selected=false;
 const isWater=(x,y)=>walk&&!!lake[(Math.round(y)+850)*1800+Math.round(x)+900];
 const steps=new Set();
 if(walk)for(const [start,end] of stairs)for(let i=start;i<end;i++)steps.add(i);
 const onFootOnly=(x,y)=>steps.has((Math.round(y)+850)*1800+Math.round(x)+900);
 const ground=(x,y)=>{
  const i=Math.round(x)+900,j=Math.round(y)+850;
  if(!walk||i<0||i>=1800||j<0||j>=1800)return null;
  const h=land[j*1800+i]||lake[j*1800+i];return h?(h-30)/10:null;
 };
 const motion=new DriveMotion();let previousSpeed=0;
 let destination,selectTarget=false,parked,audio,muted=true,impact=false,travelSpeed=0;
 function sound(hz){
  if(muted||!audio)return;
  const oscillator=audio.createOscillator(),gain=audio.createGain();
  oscillator.type="sine";oscillator.frequency.value=hz;
  gain.gain.setValueAtTime(.045,audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.22);
  oscillator.connect(gain).connect(audio.destination);oscillator.start();oscillator.stop(audio.currentTime+.23);
 }
 $("sound").onclick=async()=>{
  audio??=new AudioContext();await audio.resume();muted=!muted;
  label("sound","游戏音效 · "+(muted?"关":"开"));sound(660);
 };
 let airborne=false,landing=false,targetZ=0,race=null,returnState,category=null,album=[],capturing=false;
 const route=[[-435,-563],[-434,-537],[-420,-447],[-404,-348],[-390,-291],[-397,-253]];
 function focus(p){
  airborne=landing=false;
  place=p;selected=true;
  if(walk){
   x=p[8];y=p[9];z=ground(x,y)+1.7;
   yaw=Math.atan2(p[2]-x,p[3]-y);pitch=clamp(Math.atan2(p[4]-z,Math.hypot(p[2]-x,p[3]-y)),-.1,.42);
   if(p[0]==="015"){yaw=.14;pitch=.035}
   if(p[0]==="018"){yaw=Math.atan2(9,15);pitch=.015}
   if(p[0]==="020"){yaw=82*pi/180;pitch=.18}
   if(p[0]==="034"){yaw=Math.atan2(31,27);pitch=.14}
   if(p[0]==="006"){yaw=Math.atan2(-6.18,45.66);pitch=.035}
   if(p[0]==="003"){yaw=.10;pitch=.055;if(third&&ground(-435,-563)!==null){x=-435;y=-563;z=ground(x,y)+1.7;yaw=-.08;pitch=.13}}
  }else{
   [x,y,z]=p.slice(2,5);width=Math.max(80,Math.max(p[5],p[6],p[7])*2.5);yaw=0;pitch=-.78;
  }
 }
 function full(){x=-40;y=60;z=0;width=Math.max(1900,1830*innerWidth/innerHeight);yaw=0;pitch=-1.08;selected=false}
 if(!walk&&!params.has("place")&&!params.has("gate")){
  full();
  if(location.pathname==="/sky_view"&&!params.has("cam")){
   yaw=-.324;pitch=-.27;width=2099.54098;
  }
 }else if(!walk)focus(place);
 else{
  const s=spawn.saved;
  const nearby=s&&ground(s.x,s.y)===null?await nearbyFooting(surface,s.x,s.y):null;
  if(s&&(nearby||ground(s.x,s.y)!==null)){
   if(!params.has("view"))third=s.third!==false;
   outfit=styles[s.outfit]?s.outfit:0;
   ride=[1,2].includes(s.ride)?s.ride:0;
   [x,y]=nearby||[s.x,s.y];yaw=s.yaw;pitch=s.pitch;z=ground(x,y)+1.7;
   if(ride&&(nearby||isWater(x,y)||overSteps(ride,x,y)))ride=0;
   place=byId(s.id)||place;
   selected=true;
  }else{
   // No clear ground near the old save. Use the normal entry point.
   if(!surface.ready(place[9]))await surface.prepare(place[9]);
   focus(place);
  }
 }
 if(!walk&&params.has("cam")){
  const a=params.get("cam").split(",").map(Number);
  if(a.length===6&&a.every(Number.isFinite)&&Math.abs(a[0])<950&&Math.abs(a[1])<1000&&Math.abs(a[2])<150&&Math.abs(a[3])<1000&&a[4]>=-1.571&&a[4]<=1.571&&a[5]>0&&a[5]<=5000)[x,y,z,yaw,pitch,width]=a;
 }
 let hour=Number(params.get("hour"))||0;
 if(![0,1,2].includes(hour))hour=0;
 let dome;
 async function loadSky(){
  // Bind the dome shader alongside the landscape. Keep the background
  // visible until the photo is decoded, even on the first frame.
  dome=new T.Mesh(new T.SphereGeometry(1200,32,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,colorWrite:false,uniforms:{photo:{value:null}},
    vertexShader:`varying vec3 ray;
     void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D photo;varying vec3 ray;
     void main(){
      vec3 d=normalize(ray);
      float u=fract(atan(-d.y,d.x)*.15915494+.389);
      float v=min(1.,asin(clamp(d.z,0.,1.))*.7576);
      vec3 c=texture2D(photo,vec2(u,v)).rgb*vec3(1.06,1.42,1.72);
      c+=vec3(.012,.085,.163)*(1.-smoothstep(.3,.82,c.g))*(1.-.48*v);
      gl_FragColor=vec4(mix(vec3(.77,.831,.87),c,smoothstep(-.04,.16,d.z)),1.);
     }`
   }));
  dome.renderOrder=-10;scene.add(dome);
  try{
   // ImageBitmap ignores WebGL's flipY flag, so invert the rows at decode.
   const blob=await (await get(skyImage)).blob();
   let map;
   try{
    const bitmap=await createImageBitmap(blob,{imageOrientation:"flipY",premultiplyAlpha:"none",colorSpaceConversion:"none"});
    map=new T.Texture(bitmap);
    map.needsUpdate=true;
   }catch{
    const url=URL.createObjectURL(blob);
    try{map=await new T.TextureLoader().loadAsync(url)}
    finally{URL.revokeObjectURL(url)}
   }
   map.colorSpace=T.SRGBColorSpace;
   dome.material.uniforms.photo.value=map;
   dome.material.colorWrite=true;
   wake();
  }catch{scene.remove(dome);note("天空纹理加载失败，使用纯色天空")}
 }
 const times=["日间","黄昏","夜晚"];
 const sky=[[.80,.88,.93],[1,.74,.54],[.085,.14,.24]];
 const modeName=()=>walk?"校园漫游":white?"校园白模":"校园沙盘";
 function updateTime(){
  $("hour").hidden=white;
  $("hour").textContent=times[hour];
  document.title=modeName()+" · 江苏大学";
 }
 function path(url){
  const link=new URL(url,location.origin);
  if(hour)link.searchParams.set("hour",hour);
  if(params.has("prefetch"))link.searchParams.set("prefetch",params.get("prefetch"));
  return link.href;
 }
 $("hour").onclick=()=>{
  hour=(hour+1)%3;updateTime();
  const link=new URL(location.href);link.searchParams.set("hour",hour);
  history.replaceState(null,"",link);wake();
 };
 $("resume").hidden=walk;
 $("resume").onclick=()=>location.href=path("/");
 let capture=false;
 $("photo").onclick=()=>{$("help").close();capture=true;wake()};
 updateTime();
 const cache=new Map(),loading=new Set(),failed=new Set();
 let queue=[],frame=0,last=0,dirty=false,saveTimer,previous="",basis;
 const keys=new Set();
 function save(){
  if(!walk||!dirty||race||airborne)return;
  try{localStorage.setItem(saveKey,JSON.stringify({x,y,yaw,pitch,third,ride,outfit,id:place[0]}));dirty=false}catch{}
 }
 let linkTimer;
 function change(immediate=true){
  if(walk&&!race&&!airborne){dirty=true;clearTimeout(saveTimer);saveTimer=setTimeout(save,420)}
  else if(!walk){
   clearTimeout(linkTimer);
   const sync=()=>{
   const q=new URLSearchParams(location.search);q.set("mode",white?"whitebox":"sandbox");
   if(selected)q.set("place",place[0]);else q.delete("place");
   q.delete("gate");q.set("labels",tags?"on":"off");
   q.set("cam",[x,y,z,yaw,pitch,width].map(n=>n.toFixed(5)).join(","));
   history.replaceState(null,"","?"+q);
   };
   if(immediate)sync();else linkTimer=setTimeout(sync,120);
  }
  wake();
 }
 function wake(){if(!frame&&!document.hidden)frame=requestAnimationFrame(render)}
 function pump(){
  if(document.hidden||!navigator.onLine)return;
  while(queue.length&&loading.size<2){
   const {k,low}=queue.shift();
   if(cache.has(k)||loading.has(k)||failed.has(k))continue;
   const net=navigator.connection;
   if(low&&(params.get("prefetch")==="off"||net?.saveData||/2g|3g/.test(net?.effectiveType)))continue;
   loading.add(k);
   unpack(tiles[k],low?"low":"high").then(a=>{
    cache.set(k,upload(a));
    if(cache.size>24){
      const far=[...cache.keys()].sort((a,b)=>distance(b)-distance(a))[0];
      const old=cache.get(far);scene.remove(old);old.geometry.dispose();cache.delete(far);
    }
    wake();
   }).catch(error=>{if(error.name==="AbortError"){previous="";return}failed.add(k);note("局部模型载入失败，点击说明重试")}).finally(()=>{loading.delete(k);pump()});
  }
 }
 function distance(k){
  const [i,j]=k.split(",").map(Number);return Math.hypot((i+.5)*150-x,(j+.5)*150-y);
 }
 function stream(){
  const key=Math.floor(x/25)+":"+Math.floor(y/25)+":"+(walk?0:Math.round(width/50));
  if(key===previous)return;previous=key;
  const near=walk?190:Math.min(320,width*.7+100);
  queue=Object.keys(tiles).filter(k=>distance(k)<near+65).sort((a,b)=>distance(a)-distance(b)).map(k=>({k,low:distance(k)>near}));
  if(!walk&&width>850)queue=[];
  pump();
 }
 function button(parent,title,action){
  const b=document.createElement("button");b.textContent=title;b.onclick=action;parent.append(b);return b;
 }
 // Keep an explicit jump at the old position until the destination is safe.
 // A later choice or dismissal supersedes any delayed response.
 let travelTicket=0,travelPending=false,waitingForFloor=false,floorError=false;
 function cancelTravel(){
  travelTicket++;
  if(travelPending){travelPending=false;note("",0)}
 }
 function arriveAt(north,arrive,margin=10,dialog){
  cancelTravel();
  const ticket=travelTicket;
  if(!walk||surface.ready(north,margin)){arrive();return}
  travelPending=true;
  note("正在加载目的地地面…",0);
  surface.prepare(north,margin).then(()=>{
   if(ticket!==travelTicket||race||(dialog&&!dialog.open))return;
   travelPending=false;
   note("",0);
   arrive();
  },()=>{
   if(ticket===travelTicket){travelPending=false;note("目的地地面加载失败，请重新选择")}
  });
 }
 function needFloor(){
  if(surface.ready(y))return false;
  if(!waitingForFloor&&!floorError){
   waitingForFloor=true;
   const start=y;
   surface.prepare(y).then(()=>{
    waitingForFloor=false;
    wake();
   },()=>{
    waitingForFloor=false;
    if(y===start){floorError=true;note("地面加载失败，请打开说明重试")}
    else wake();
   });
  }
  return true;
 }
 function choose(p){
  if(race)return;
  if(selectTarget){
   cancelTravel();destination=p;selectTarget=false;$("picker").close();wake();return;
  }
  guide=false;
  arriveAt(p[9],()=>{
   const picker=$("picker").open;
   focus(p);$("picker").close();change();
   if(!picker&&walk)note("已到达 "+p[1]);
  },10,$("picker").open?$("picker"):null);
 }
 function list(){
  $("list").replaceChildren();
  for(const p of places.filter(p=>(!category||category.test(p[1]+p[10]))&&(p[0]+p[1]+p[10]).includes($("query").value.trim()))){
   const b=button($("list"),p[1],()=>choose(p));const s=document.createElement("span");s.textContent=(visited.has(p[0])?"已到达 · ":"")+p[0];b.append(s);
  }
 }
 $("choose").onclick=()=>{cancelTravel();guide=false;keys.clear();$("query").value="";list();$("picker").showModal()};
 for(const [name,filter] of [["全部",null],["院系导览",/学院|教学|实验|研究|三江楼/],["江大风景",/湖|河|桥|园|广场|门/],["运动场馆",/场|体育|游泳/]]){
  button($("categories"),name,()=>{category=filter;$("query").value="";list()});
 }
 for(const dlg of [$("picker"),$("trials")]){
  dlg.addEventListener("cancel",cancelTravel);
  dlg.querySelector("[data-close]")?.addEventListener("click",cancelTravel);
 }
 $("picker").onclose=()=>{selectTarget=false};
 $("navigate").onclick=()=>{$("help").close();selectTarget=true;$("choose").click()};
 $("target").onclick=()=>{
  if(!destination)return;
  yaw=Math.atan2(destination[8]-x,destination[9]-y);pitch=airborne?-.32:.05;change();
 };
 $("query").oninput=list;
 $("info").onclick=()=>{
  cancelTravel();guide=false;keys.clear();failed.clear();floorError=false;previous="";wake();
  $("detail").textContent=place[0]+" · "+place[1]+"　模型包围高度约 "+place[7].toFixed(1)+" 米。C 级模型参考，尚未实测。";
  $("help").showModal();
 };
 document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>b.closest("dialog").close());
 $("home").onclick=()=>{$("help").close();choose(byId("003"))};
 $("share").onclick=async()=>{
  if(!walk)change();
  const url=walk?path("/?place="+place[0]):location.href;
  try{await navigator.clipboard.writeText(url);$("share").textContent="已复制地点链接"}catch{prompt("复制链接",url)}
 };
 $("mode").onclick=()=>{if(walk){save();location.href=path("/sky-view?mode=sandbox&place="+place[0])}else{white=!white;updateTime();change()}};
 $("go").onclick=()=>{if(walk){save();location.href=path("/sky-view")}else location.href=path(selected?"/?place="+place[0]:"/")};
 $("viewTools").hidden=walk;
 let viewData,viewId="",viewIndex=-1,sequence=0;
 async function viewpoint(direction){
  const id=place[0],ticket=++sequence;
  try{
   viewData??=unpack(views).then(b=>JSON.parse(new TextDecoder().decode(b)));
   const list=(await viewData)[id];
   if(ticket!==sequence||place[0]!==id)return;
   if(!list?.length){note("暂无标准机位");return}
   if(viewId!==id){viewId=id;viewIndex=direction<0?0:-1}
   viewIndex=(viewIndex+direction+list.length)%list.length;
   const [title,eye,target,up,height]=list[viewIndex];
   if(!(height>0)){note("该机位未提供正交高度");return}
   const dir=new T.Vector3(...target).sub(new T.Vector3(...eye)).normalize();
   yaw=Math.abs(dir.z)>.99999?Math.atan2(up[0],up[1]):Math.atan2(dir.x,dir.y);
   pitch=Math.asin(dir.z);width=height*Math.max(16/9,innerWidth/innerHeight);
   [x,y,z]=target;
   // The sports area moved. Keep the original inspection vectors archived
   // and recenter only the interactive viewer on the new bounding volumes.
   if(id==="018"||id==="019"){
    [x,y,z]=place.slice(2,5);
    width=Math.max(width,Math.hypot(place[5],place[6],place[7])*1.07*Math.max(1,innerWidth/innerHeight));
   }
   selected=true;change();note(place[1]+" · "+title);
  }catch{viewData=null;note("机位数据加载失败，请重试")}
 }
 $("previous").onclick=()=>viewpoint(-1);
 $("next").onclick=()=>viewpoint(1);
 $("lake").onclick=()=>choose(byId("041"));
 $("refocus").onclick=()=>choose(place);
 $("tag").onclick=()=>{tags=!tags;change()};
 $("north").onclick=()=>{yaw=0;change()};
 $("all").onclick=()=>{full();change()};
 $("top").onclick=()=>{pitch=-pi/2;yaw=0;change()};
 function zoom(k,instant=true){width=clamp(width*k,25,5000);change(instant)}
 $("plus").onclick=()=>zoom(.7);$("minus").onclick=()=>zoom(1.4);
 $("mini").hidden=!walk;
 $("mini").onclick=()=>{$("compact").hidden=!$("compact").hidden;wake()};
 $("compact").onclick=e=>{
  if(race)return;
  const r=$("compact").getBoundingClientRect();
  const a=((e.clientX-r.left)*520/r.width-270)/.27,b=(270-(e.clientY-r.top)*520/r.height)/.27;
  const nearest=places.reduce((best,p)=>Math.hypot(p[2]-a,p[3]-b)<Math.hypot(best[2]-a,best[3]-b)?p:best);
  $("compact").hidden=true;choose(nearest);
 };

 function drawCompact(){
  map2??=$("compact").getContext("2d");
  map2.fillStyle="#163840";map2.fillRect(0,0,520,520);
  map2.save();map2.translate(270,270);map2.scale(.27,-.27);
  for(const p of places){
   map2.fillStyle=visited.has(p[0])?"#f7c25b":"#94bbaf";
   map2.fillRect(p[2]-p[5]/2,p[3]-p[6]/2,p[5],p[6]);
  }
  if(destination){
   map2.beginPath();map2.strokeStyle="#ffba40";map2.lineWidth=6;
   map2.moveTo(x,y);map2.lineTo(destination[8],destination[9]);map2.stroke();
  }
  map2.strokeStyle="#fbf1ce";map2.lineWidth=6;map2.beginPath();
  for(const q of route)map2.lineTo(...q);map2.stroke();map2.restore();
  map2.fillStyle="white";map2.font="16px sans-serif";
  for(const p of places.slice(0,3))map2.fillText(p[1],270+p[2]*.27,260-p[3]*.27);
  map2.save();map2.translate(270+x*.27,270-y*.27);map2.rotate(yaw);
  map2.fillStyle="#ff845c";map2.beginPath();map2.moveTo(0,-12);map2.lineTo(8,9);map2.lineTo(-8,9);map2.fill();map2.restore();
 }

 const records=trialRecords("world-ujs");
 const gate=new T.Mesh(new T.TorusGeometry(1,.045,8,48),new T.MeshBasicMaterial({color:0xffba39}));
 gate.visible=false;scene.add(gate);
 const courses=[
  ["track","中轴百米 · 短跑",100,14,22],
  ["drive","中轴泊车 · 驾驶",84,9,14],
  ["tunnel","校园穿梭 · 摩托",110,17,23],
  ["flight","凌空追风 · 飞翼",300,10,18]
 ].map(([id,name,length,gold,silver])=>{
  const air=id==="flight",yaw=Math.atan2(16,99);
  const point=d=>({x:-420+Math.sin(yaw)*d,z:-447+Math.cos(yaw)*d,altitude:air?48:undefined});
  return {id,name,gold,silver,yaw,origin:point(0),width:air?9:4,gates:Array.from({length:5},(_,i)=>point(length*(i+1)/5))};
 });
 function restrict(active){
  for(const id of ["flight","drive","vehicle","guide","outfit","choose","go","mode","home","import","export","trialOpen","navigate","mini","pier"])$(id).disabled=active;
 }
 function startRace(course){
  $("trials").close();$("compact").hidden=true;impact=false;save();keys.clear();guide=false;
  returnState={x,y,z,yaw,pitch,ride,third,airborne,landing,targetZ,place};
  race=new TrialRun(course);restrict(true);
  x=course.origin.x;y=course.origin.z;yaw=course.yaw;pitch=.06;third=true;
  airborne=course.id==="flight";landing=false;
  z=targetZ=airborne?48:ground(x,y)+1.7;
  ride=course.id==="drive"?2:course.id==="track"?0:1;
  $("raceHud").hidden=false;gate.visible=true;last=performance.now();wake();
 }
 function exitRace(){
  if(!race)return;
  ({x,y,z,yaw,pitch,ride,third,airborne,landing,targetZ,place}=returnState);
  race=null;restrict(false);keys.clear();gate.visible=false;$("raceHud").hidden=true;wake();
 }
 function tickRace(dt){
  const speed=Math.hypot(x-race.previous.x,y-race.previous.z)/Math.max(dt,.001);
  const hit=!airborne&&speed<.01&&(keys.has("w")||keys.has("s"));
  const prior=race.index;
  race.step(dt,{x,z:y},z,speed,hit&&!impact?1:0);
  impact=hit;if(prior!==race.index)sound(700+race.index*60);
  if(race.finished||race.expired){
   const result=race.result();
   if(result){
    const best=records.recordRun(race.course,result);
    note(medal(race.course,result.time)+" · "+clockText(result.time)+(best==="record"?" · 个人最佳":""),6000);
   }else note("挑战超时");
   exitRace();return;
  }
  const g=race.target,n=line(race.course,race.index);
  gate.position.set(g.x,g.z,g.altitude??(ground(g.x,g.z)??0)+1.7);
  gate.scale.set(race.course.width,airborne?9:2.5,1);
  gate.rotation.set(Math.PI/2,0,0);
  gate.rotateY(Math.atan2(-n.x,n.z));
  label("split",(race.parking?"停车 0.32 秒":race.missed?"返回漏过的门":(race.index+1)+" / 5")+" · "+Math.round(Math.hypot(g.x-x,g.z-y))+" m · "+clockText(race.score));
  if(race.elapsed)wake();
 }
 $("leave").onclick=exitRace;
 $("trialOpen").onclick=()=>{
  cancelTravel();$("help").close();guide=false;keys.clear();$("courses").replaceChildren();
  for(const c of courses){
   const best=records.personalBest(c);
   button($("courses"),c.name+"　"+(best?clockText(best.time):"未挑战"),()=>arriveAt(c.origin.z+55,()=>startRace(c),65,$("trials")));
  }
  $("trials").showModal();
 };
 $("showMap").onclick=()=>{$("help").close();$("mini").click()};
 $("center").onclick=()=>{$("help").close();yaw=0;pitch=airborne?-.22:.06;change()};
 for(const dialog of document.querySelectorAll("dialog")){
  dialog.addEventListener("close",()=>{last=performance.now();wake()});
 }
 function showAlbum(){
  $("help").close();keys.clear();guide=false;
  const box=$("photos");box.replaceChildren();
  if(!album.length)box.textContent="尚未留影";
  for(const photo of album){
   const a=document.createElement("a"),img=new Image();
   a.download=photo.title;a.href=img.src=photo.url;img.alt=photo.title;
   a.append(img,"下载 "+photo.title);box.append(a);
  }
  $("album").showModal();
 }
 $("albumOpen").onclick=showAlbum;
 $("shoot").onclick=()=>{$("album").close();capturing=true;capture=true;wake()};
 $("export").onclick=()=>{
  save();
  const data={service:"world-ujs",version:1,state:JSON.parse(localStorage.getItem(saveKey)||"null")??{x,y,yaw,pitch,ride,outfit,third,id:place[0]},visited:[...visited]};
  const a=document.createElement("a");a.download="江苏大学漫游.json";
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 };
 $("import").onclick=()=>$("file").click();
 $("file").onchange=async e=>{
  const file=e.target.files[0];e.target.value="";if(!file)return;
  try{
   if(file.size>65536)throw Error();
   const data=JSON.parse(await file.text()),s=data.state;
   if(data.service!=="world-ujs"||data.version!==1||!byId(s.id)||![s.x,s.y,s.yaw,s.pitch].every(Number.isFinite)||Math.abs(s.pitch)>1.36||![0,1,2].includes(s.ride)||![0,1,2].includes(s.outfit)||typeof s.third!=="boolean"||!Array.isArray(data.visited)||!data.visited.every(id=>!!byId(id)))throw Error();
   await surface.prepare(s.y);
   let message="用导入的漫游位置和探索记录替换当前进度？";
   if(ground(s.x,s.y)===null){
    const nearby=await nearbyFooting(surface,s.x,s.y);
    if(!nearby)throw Error();
    [s.x,s.y]=nearby;s.ride=0;
    message="原位置已被遮挡，将移到附近可步行处。用导入的漫游位置和探索记录替换当前进度？";
   }else if(isWater(s.x,s.y))s.ride=0;
   if(!confirm(message))return;
   localStorage.setItem("world-ujs.visits.v1",JSON.stringify(data.visited));
   localStorage.setItem(saveKey,JSON.stringify(s));dirty=false;location.href="/";
  }catch{alert("无法读取该江大存档，请检查文件。")}
 };

 const visited=new Set();
 try{for(const id of JSON.parse(localStorage.getItem("world-ujs.visits.v1")||"[]"))if(byId(id))visited.add(id)}catch{}
 let lastCheck;
 function discover(){
  if(lastCheck&&Math.hypot(x-lastCheck[0],y-lastCheck[1])<1)return;
  lastCheck=[x,y];
  for(const p of places){
   if(visited.has(p[0])||Math.min(Math.hypot(x-p[8],y-p[9]),p[0]==="003"?Math.hypot(x+435,y+563):Infinity)>5)continue;
   visited.add(p[0]);sound(880);
   try{localStorage.setItem("world-ujs.visits.v1",JSON.stringify([...visited]))}catch{}
  }
  label("choose","探索进度 "+visited.size+" / "+places.length);
 }
 function map(){
  radar??=$("radar").getContext("2d");
  if(!airborne&&!race)discover();
  if(!$("compact").hidden)drawCompact();
  radar.fillStyle="#18493e";radar.fillRect(0,0,114,114);
  radar.fillStyle="#8cb4a6";
  for(const p of places)radar.fillRect(57+(p[2]-x-p[5]/2)*.16,57-(p[3]-y+p[6]/2)*.16,p[5]*.16,p[6]*.16);
  radar.strokeStyle="#fada92";radar.lineWidth=3;radar.beginPath();
  for(const [a,b] of [[-452,-581],...route])radar.lineTo(57+(a-x)*.16,57-(b-y)*.16);
  radar.stroke();radar.save();radar.translate(57,57);radar.rotate(yaw);
  radar.fillStyle="white";radar.beginPath();radar.moveTo(0,-14);radar.lineTo(10,11);radar.lineTo(0,7);radar.lineTo(-10,11);radar.fill();radar.restore();
 }
 $("guide").onclick=()=>{
  if(race||airborne)return;
  if(guide){guide=false;wake();return}
  const back=Math.hypot(x+397,y+253)<15;
  arriveAt(back?-253:third?-563:-581,()=>beginTour(back));
 };
 function beginTour(back){
  returning=back;
  journey=third?[...route]:[[-452,-581],...route];
  if(returning)journey.reverse();
  focus(byId(returning?"002":"003"));
  [x,y]=journey.shift();z=ground(x,y)+1.7;
  ride=0;guide=true;leg=0;pitch=.075;
  yaw=Math.atan2(journey[0][0]-x,journey[0][1]-y);
  note(returning?"沿中轴返回一号门":"从一号门沿中轴步行至图书馆");
  change();
 };
 function tour(dt){
  const [a,b]=journey[leg],dx=a-x,dy=b-y,d=Math.hypot(dx,dy);
  const k=Math.min(1,dt*6/Math.max(.0001,d));
  const g=ground(x+dx*k,y+dy*k);
  if(g===null||Math.abs(g+1.7-z)>.66){guide=false;note("前方无法通行");return}
  stride+=d*k*2.4;x+=dx*k;y+=dy*k;z=g+1.7;
  if(k===1){
   if(++leg===journey.length){
    guide=false;place=byId(returning?"003":"002");yaw=returning?(third?-.24:0):.16;pitch=.15;
    note("已到达"+place[1]);
   }else yaw=Math.atan2(journey[leg][0]-x,journey[leg][1]-y);
  }
  change();
 }
 $("guide").hidden=!walk;$("move").hidden=!walk;$("orbit").hidden=walk;
 $("hint").textContent=walk?"WASD 行走 · 拖动转向 · Shift 快走":"拖动旋转 · Shift 平移 · 滚轮缩放";
 $("go").textContent=walk?"校园总览":"进入漫游";
 function project(p){
  const {r,u,h,w}=basis;
  const target=p[0]==="015"?[247,-460,4]:p[0]==="034"?[49,-465,4]:[p[2],p[3],p[4]+p[7]/2+3];
  if(walk){
   const pt=new T.Vector3(...target).applyMatrix4(camera.matrixWorldInverse);
   const depth=-pt.z;
   pt.applyMatrix4(camera.projectionMatrix);
   return [innerWidth*(1+pt.x)/2,innerHeight*(1-pt.y)/2,depth];
  }
  const v=[target[0]-x,target[1]-y,target[2]-z];
  const dot=a=>a.reduce((s,c,i)=>s+c*v[i],0);
  const d=1;
  return [innerWidth*(1+dot(r)*w/d)/2,innerHeight*(1-dot(u)*h/d)/2,d];
 }
 const pins=new Map();
 function labels(){
  const layer=$("labels");
  if(!tags||guide)layer.replaceChildren();
  if(!tags||guide)return;
  const used=[];
  for(const p of [place,...places]){
   if(used.length>=6)break;
   if(walk&&(Number(p[0])>100||Math.hypot(x-p[2],y-p[3])>150))continue;
   if(!walk&&width>850&&Number(p[0])>20)continue;
   const [a,b,d]=project(p);
   if(d<1||a<60||a>innerWidth-60||b<125||b>innerHeight-135||used.some(([x,y])=>Math.abs(a-x)<137&&Math.abs(b-y)<45))continue;
   let el=pins.get(p);
   if(!el){el=button(layer,p[1],()=>choose(p));pins.set(p,el)}
   if(!el.isConnected)layer.append(el);
   el.style.transform="translate(calc("+Math.round(a)+"px - 50%),calc("+Math.round(b)+"px - 100%))";
   el.style.left="0";el.style.top="0";el.classList.toggle("on",p===place&&selected);
   el.visible=true;
   used.push([a,b]);
  }
  for(const el of [...layer.children]){
   if(!el.visible)el.remove();
   el.visible=false;
  }
 }
 $("outfit").hidden=!walk;
 $("outfit").onclick=()=>{outfit=(outfit+1)%styles.length;third=true;ride=0;note(styles[outfit]);change()};
 $("drive").hidden=!walk;
 $("pier").onclick=()=>{
  $("help").close();guide=false;
  arriveAt(-50,()=>{
   focus(byId("041"));ride=0;third=true;x=361;y=-50;z=ground(x,y)+1.7;yaw=0;pitch=.07;
   change();note("静湖岸边 · 向前步行自动上艇");
  });
 };
 $("parked").disabled=true;
 $("parked").onclick=()=>{
  if(!parked||race)return;
  cancelTravel();$("help").close();airborne=landing=false;guide=false;
  [x,y,z,yaw]=parked;pitch=.06;ride=2;third=true;change();
 };
 function overSteps(mode,x,y){
  if(onFootOnly(x,y))return true;
  const s=Math.sin(yaw),c=Math.cos(yaw);
  // Wheel hubs are 0.78 ahead and 0.77 behind the bike origin.
  if(mode===1)return onFootOnly(x+.78*s,y+.78*c)||onFootOnly(x-.77*s,y-.77*c);
  if(mode===2)for(const lateral of [-.88,0,.88])for(const length of [-1.7,1.7]){
   if(onFootOnly(x+lateral*c+length*s,y-lateral*s+length*c))return true;
  }
  return false;
 }
 function mayBoard(mode){
  if(airborne)return false;
  if(overSteps(mode,x,y)){note("台阶和门廊仅限步行，请回到路面再上车");return false}
  return true;
 }
 $("drive").onclick=()=>{if(ride!==2&&!mayBoard(2))return;
  if(ride===2){parked=[x,y,z,yaw];$("parked").disabled=false}
  sound(220);ride=ride===2?0:2;third=true;guide=false;pitch=.06;
  if(ride)note("校内限速 "+campusKmh+" km/h · 行人优先");
  change()};
 $("camera").hidden=$("vehicle").hidden=!walk;
 $("camera").onclick=()=>{third=!third;pitch=third?.04:0;change()};
 $("vehicle").onclick=()=>{
  if(!airborne&&ride!==1&&!mayBoard(1))return;
  ride=ride===1?0:1;third=true;guide=false;pitch=.04;
  if(ride)note("校内限速 "+campusKmh+" km/h · 学生禁止骑行摩托车",3400);
  change();
 };
 $("flight").hidden=$("menuGrid").hidden=!walk;
 $("flight").onclick=()=>{
  if(race)return;
  cancelTravel();guide=false;
  if(landing){landing=false;targetZ=Math.max(32,z+12);wake();return}
  if(airborne){
   const floor=ground(x,y);
   if(floor===null){note("请移到可步行的地面上方");return}
   ride=0;landing=true;targetZ=floor+1.7;keys.clear();
  }else{
   save();airborne=true;ride=ride===2?0:ride;targetZ=Math.max(z+20,32);third=true;pitch=-.22;
  }
  wake();
 };
 function fly(dt){
  if(!landing){
   const speed=keys.has("shift")?46:18;
   const side=+keys.has("d")- +keys.has("a"),front=+keys.has("w")- +keys.has("s");
   const step=dt*speed/Math.max(1,Math.hypot(side,front));
   x=clamp(x+step*(side*Math.cos(yaw)+front*Math.sin(yaw)),-890,880);
   y=clamp(y+step*(front*Math.cos(yaw)-side*Math.sin(yaw)),-830,930);
   targetZ=clamp(targetZ+(+keys.has(" ")- +keys.has("q"))*dt*18,Math.max(6,(ground(x,y)??0)+3),230);
  }
  if(landing){
   const forward=+keys.has("w")- +keys.has("s"),side=+keys.has("d")- +keys.has("a");
   const a=x+dt*6*(Math.sin(yaw)*forward+Math.cos(yaw)*side);
   const b=y+dt*6*(Math.cos(yaw)*forward-Math.sin(yaw)*side);
   const floor=ground(a,b);
   if(floor!==null){x=a;y=b;targetZ=floor+1.7}
  }
  z+=clamp(targetZ-z,-dt*(landing?8:24),dt*24);
  if(landing&&Math.abs(z-targetZ)<.001){airborne=landing=false;pitch=.06;change()}
  else if(z!==targetZ||keys.size)wake();
 }
 for(const [id,k] of [["rise"," "],["sink","q"],["boost","shift"]]){
  const el=$(id);
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);keys.add(id==="boost"&&ride&&!airborne?" ":k);wake()};
  el.onlostpointercapture=el.onpointercancel=el.onpointerup=()=>{keys.delete(k);if(id==="boost")keys.delete(" ");wake()};
 }
 function move(dt){
  let dx=Number(keys.has("d"))-Number(keys.has("a")),dy=Number(keys.has("w"))-Number(keys.has("s"));
  let speed=(keys.has("shift")?8:3.6)*dt;
  if(isWater(x,y)){speed=(keys.has("shift")?14:7)*dt/Math.max(1,Math.hypot(dx,dy))}
  else if(ride){
   if(dx){yaw+=dx*dt*(ride===2?1.35:1.95)*(dy<0?-1:1);change()}
   dx=0;
   speed=vehicleSpeed(ride,!!race,dy<0,keys.has(" "))*dt;
  }else speed/=Math.max(1,Math.hypot(dx,dy));
  const vx=(dx*Math.cos(yaw)+dy*Math.sin(yaw))*speed,vy=(dy*Math.cos(yaw)-dx*Math.sin(yaw))*speed;
  // Avoid sliding along a closed door, a handrail or the side of a
  // staircase when the forward motion is blocked. Explicit turns still work.
  if(ride&&overSteps(ride,x+vx,y+vy))return;
  const direct=onFootOnly(x,y)||onFootOnly(x+vx,y+vy);
  for(const [a,b] of direct?[[x+vx,y+vy]]:[[x+vx,y+vy],[x+vx,y],[x,y+vy]]){
   const g=ground(a,b);
   if(ride&&(isWater(a,b)||((a!==x+vx||b!==y+vy)&&overSteps(ride,a,b))))continue;
   if(ride===2&&[-1,1].some(i=>[-1,1].some(j=>{
    const px=i*.88,py=j*1.7;
    const floor=ground(a+px*Math.cos(yaw)+py*Math.sin(yaw),b-px*Math.sin(yaw)+py*Math.cos(yaw));
    return floor===null||Math.abs(floor-g)>.66;
   })))continue;
   if(g!==null&&Math.abs(g+1.7-z)<.66&&(a!==x||b!==y)){stride+=Math.hypot(x-a,y-b)*2.4;x=a;y=b;z=g+1.7;change();break}
  }
 }
 function label(id,value){if($(id).textContent!==value)$(id).textContent=value}
 function flag(id,key,value){const el=$(id);if(el[key]!==!!value)el[key]=!!value}
 function render(now){
  frame=0;
  if(guide&&[...keys].some(k=>k!=="shift"))guide=false;

  const dt=Math.max(0,Math.min(.05,(now-last)/1000));
  const oldX=x,oldY=y,oldYaw=yaw;
  const paused=document.hidden||!!document.querySelector("dialog[open]");
  if(!paused&&walk&&!needFloor()){
   if(guide)tour(dt);
   if(airborne)fly(dt);else if(keys.size)move(dt);
   if(race)tickRace(dt);
  }
  travelSpeed=dt>0?Math.hypot(x-oldX,y-oldY)*3.6/dt:0;
  if(ride===2&&!paused){
   motion.step(dt,previousSpeed,travelSpeed/3.6,yaw-oldYaw,keys.has(" "));
   previousSpeed=travelSpeed/3.6;
   if(Math.abs(motion.pitch)+Math.abs(motion.roll)>.0001)wake();
  }else{motion.reset();previousSpeed=0}
  last=now;
  const ratio=innerWidth/innerHeight,dpr=renderRatio(tier,innerWidth,innerHeight,devicePixelRatio);
  const W=Math.round(innerWidth*dpr),H=Math.round(innerHeight*dpr);
  if(canvas.width!==W||canvas.height!==H)renderer.setSize(W,H,false);
  const s=Math.sin(yaw),c=Math.cos(yaw),t=Math.sin(pitch),b=Math.cos(pitch);
  const f=[s*b,c*b,t],r=[c,-s,0],u=[-s*t,-c*t,b];
  const w=walk?Math.min(2.5,1.732/ratio):2/width,h=w*ratio;
  basis={f,r,u,w,h};
  const cam=walk?camera:ortho;
  const forward=new T.Vector3(...f);
  cam.position.set(x,y,z);
  if(walk){
   cam.fov=T.MathUtils.radToDeg(2*Math.atan(1/h));cam.aspect=ratio;cam.near=.09;cam.far=1600;
  }else{
   Object.assign(cam,{left:-width/2,right:width/2,top:width/ratio/2,bottom:-width/ratio/2,near:.1,far:6000});
   cam.position.addScaledVector(forward,-3000);
  }
  if(player)player.visible=walk&&third;
  if(walk&&third){
   // The player and its contact shadow are absent from overview and first-person views.
   if(!player){
    player=createPlayer(prepare);
    player.userData.wake=wake;
    scene.add(player);
   }
   player.position.set(x,y,z-1.7);player.rotation.z=-yaw;
   if(!requested&&ride!==2){
    requested=true;
    unpack(hero).then(player.install).then(wake).catch(e=>{console.warn(e);note("人物资源未载入，暂用简模")});
   }
   const steer=Number(keys.has("d"))-Number(keys.has("a"));
   const speed=Number(keys.has("w"))-Number(keys.has("s"));
   player.animate(ride,stride,guide||!!speed||(!ride&&!!steer),outfit,steer,speed*7,airborne,keys.has("shift"),landing,motion,!airborne&&isWater(x,y));
   const back=landing?10:ride===2?7:ride===1?5:4;
   for(let i=.25;i<=back;i+=.25){
    if(!airborne&&ground(x-s*i,y-c*i)===null)break;
    cam.position.set(x-s*i,y-c*i,z+i*.27);
   }
   forward.z-=landing?.39:.29;forward.normalize();
  }
  cam.up.set(...u);cam.lookAt(cam.position.clone().add(forward));cam.updateProjectionMatrix();
  scene.background=new T.Color(...sky[white?0:hour]);
  scene.fog=walk?new T.Fog(scene.background,90,520):null;
  material.color.setRGB(...[[1,1,1],[1.1,.81,.64],[.34,.48,.72]][hour]);
  sun.intensity=white?1.2:[2.1,1.4,.4][hour];
  ambient.intensity=white?2.15:[2.35,1.8,1.2][hour];
  scene.overrideMaterial=white?whiteMaterial:null;
  outline.visible=!walk&&selected&&!white;
  if(outline.visible)outline.box.setFromCenterAndSize(new T.Vector3(...place.slice(2,5)),new T.Vector3(...place.slice(5,8)));
  syncOverview();
  if(walk&&hour===0&&!dome&&!document.hidden)loadSky();
  if(dome){dome.position.copy(cam.position);dome.visible=hour===0}
  renderer.render(scene,cam);
  if(capture){
   capture=false;
   const title="江苏大学-"+modeName()+"-"+(white?"白模":times[hour])+".png";
   canvas.toBlob(blob=>{
    if(!blob){note("留影失败");return}
    if(capturing){
     capturing=false;
     album.unshift({title,url:URL.createObjectURL(blob)});
     if(album.length>3)URL.revokeObjectURL(album.pop().url);
     showAlbum();return;
    }
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);
    a.download=title;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
   });
  }
  stream();labels();
  label("name",selected?place[1]:"学府路校区");
  $("compass").style.transform="rotate("+(-yaw)+"rad)";
  $("tag").classList.toggle("on",tags);
  label("mode",walk?"沙盘":white?"彩色沙盘":"白模");
  $("guide").classList.toggle("on",guide);
  if(walk){
   flag("air","hidden",!airborne&&!matchMedia("(pointer:coarse)").matches);
   flag("rise","hidden",!airborne||landing);
   flag("sink","hidden",!airborne||landing);
   label("boost",ride&&!airborne?"刹车":"加速");
   flag("drive","disabled",airborne||!!race||isWater(x,y));
   flag("vehicle","disabled",!!race||(!airborne&&isWater(x,y)));
   flag("guide","disabled",airborne||!!race);
   label("flight",landing?"复飞":airborne?"降落":"腾云");
   if(destination&&!race){
    const dx=destination[8]-x,dy=destination[9]-y,d=Math.hypot(dx,dy);
    const bearing=Math.atan2(dx,dy)-yaw;
    const arrow="↑↗→↘↓↙←↖"[(Math.round(bearing*4/Math.PI)%8+8)%8];
    if(d<5&&!airborne){note("已到达 "+destination[1]);destination=null;sound(990)}
    else label("target",arrow+" "+destination[1]+" · "+Math.round(d)+" m");
   }
   flag("target","hidden",!destination||!!race);
   map();label("camera",third?"第一人称":"第三人称");
   label("vehicle",ride===1?"下摩托":"摩托");label("drive",ride===2?"下车":"上车");
  }
  label("guide",guide?"停止":Math.hypot(x+397,y+253)<15?"返程":"导览");
  if(guide){
   const dist=journey.slice(leg).reduce((sum,p,i)=>sum+Math.hypot(p[0]-(i?journey[leg+i-1][0]:x),p[1]-(i?journey[leg+i-1][1]:y)),0);
   label("status",(returning?"一号门 ":"图书馆 ")+Math.ceil(dist)+" m");
  }else label("status",walk&&!airborne&&isWater(x,y)?"驾艇":airborne?Math.round(z)+" m":ride&&travelSpeed>0?Math.round(travelSpeed)+" km/h":walk?["步行","骑行","驾驶"][ride]:Math.round(width)+" m");
  if(!canvas.dataset.ready)canvas.dataset.ready="true";
  canvas.dataset.pose=JSON.stringify([x,y,z,yaw,pitch,width]);
 }
 const pointers=new Map();
 function beginDrag(e){
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,[e.clientX,e.clientY,0,e.target.closest("#labels button")]);
 }
 canvas.onpointerdown=beginDrag;
 $("labels").onpointerdown=beginDrag;
 canvas.onpointermove=e=>{
  const a=pointers.get(e.pointerId);if(!a)return;
  const dx=e.clientX-a[0],dy=e.clientY-a[1];
  const other=[...pointers.values()].find(v=>v!==a);
  if(!walk&&other){
   const dist=Math.hypot(e.clientX-other[0],e.clientY-other[1]);
   if(dist>5)zoom(Math.hypot(a[0]-other[0],a[1]-other[1])/dist,false);
   other[2]=20;
  }else if(!walk&&e.shiftKey){
   x=clamp(x+(-dx*Math.cos(yaw)+dy*Math.sin(yaw))*width/innerWidth,-890,800);
   y=clamp(y+(dx*Math.sin(yaw)+dy*Math.cos(yaw))*width/innerWidth,-810,930);
  }else{
   yaw+=dx*.006;pitch=clamp(pitch-dy*.005,walk?-1.35:-pi/2,walk?1.25:-.15);
  }
  pointers.set(e.pointerId,[e.clientX,e.clientY,a[2]+Math.abs(dx)+Math.abs(dy),a[3]]);change(false);
 };
 canvas.onpointerup=e=>{
  const a=pointers.get(e.pointerId);pointers.delete(e.pointerId);
  if(a&&a[2]<5&&a[3]){a[3].click();return}
  if(!walk&&a&&a[2]<5){
   let best=Infinity,hit;
   for(const p of places){
    const [X,Y]=project(p);
    const d=Math.hypot(e.clientX-X,e.clientY-Y);
    if(d<Math.max(22,Math.min(100,p[5]/width*innerWidth))&&d<best){best=d;hit=p}
   }
   if(hit)choose(hit);
  }
 };
 canvas.onpointercancel=e=>pointers.delete(e.pointerId);
 $("labels").onwheel=canvas.onwheel=e=>{if(!walk)zoom(Math.exp(clamp(e.deltaY,-250,250)*.0015),false)};
 const key=e=>({ArrowUp:"w",ArrowDown:"s",ArrowLeft:"a",ArrowRight:"d"})[e.key]||e.key.toLowerCase();
 window.onkeydown=e=>{
  if(walk&&e.key===" "&&!document.querySelector("dialog[open]"))e.preventDefault();
  if(e.ctrlKey||e.metaKey||e.altKey||document.querySelector("dialog[open]"))return;
  if(!walk&&!e.repeat){
   if(key(e)==="h")$("info").click();
   if(e.key==="ArrowLeft")$("previous").click();
   if(e.key==="ArrowRight")$("next").click();
  }
  if(walk&&!e.repeat&&key(e)==="escape"){e.preventDefault();if(!$("compact").hidden)$("compact").hidden=true;else $("info").click();return}
  if(walk&&!e.repeat&&key(e)==="r"){$("trialOpen").click();return}
  if(walk&&!race&&!e.repeat&&key(e)==="g")$("target").click();
  if(walk&&!e.repeat&&key(e)==="c")$("center").click();
  if(walk&&!e.repeat&&key(e)==="f")$("flight").click();
  if(walk&&!e.repeat&&key(e)==="e")$("drive").click();
  if(walk&&!e.repeat&&key(e)==="m")$("mini").click();
  if(walk&&!e.repeat&&key(e)==="t")$("outfit").click();
  if(walk&&!e.repeat&&key(e)==="v")$("camera").click();
  if(walk&&!e.repeat&&key(e)==="b")$("vehicle").click();
  if(!e.repeat&&key(e)==="n"&&!white)$("hour").click();
  if(!e.repeat&&key(e)==="p")$(walk?"albumOpen":"photo").click();
  if(walk&&!document.querySelector("dialog[open]")&&["w","a","s","d","shift"," ","q"].includes(key(e))){cancelTravel();keys.add(key(e));wake()}};
 window.onkeyup=e=>{if(keys.delete(key(e)))wake()};
 for(const b of $("move").children){
  b.onpointerdown=e=>{cancelTravel();b.setPointerCapture(e.pointerId);keys.add(b.dataset.k);wake()};
  b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>{if(keys.delete(b.dataset.k))wake()};
 }
 window.onblur=()=>{cancelTravel();guide=false;keys.clear();pointers.clear();save();wake()};
 window.onpagehide=save;
 window.onresize=wake;
 navigator.connection?.addEventListener("change",()=>{previous="";wake()});
 window.ononline=()=>{failed.clear();floorError=false;previous="";wake()};
 document.onvisibilitychange=()=>{last=performance.now();if(document.hidden)window.onblur();else{previous="";wake()}};
 note("",0);wake();
}
