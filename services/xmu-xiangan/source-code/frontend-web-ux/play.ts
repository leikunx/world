import {onStairs} from "./south-axis";
﻿import * as T from "three";

const key = "xmu-xiangan:route:v1";
const spawn = { x: -50, z: 350, yaw: 0, mode: "walk" };
const labels = { walk: "步行", car: "驾驶", fly: "飞行" };
export function surface(model) {
  model.updateMatrixWorld(true);
  // Index static triangles in XZ cells. Share the original vertex buffers and
  // preserve mesh and triangle order for equal-height intersections.
  const size = 32;
  const ready = new Map<string, T.Mesh[]>();
  const sources: { mesh: T.Mesh; bounds: T.Box3; groups?: Map<string, number[]> }[] = [];
  model.traverse((mesh) => {
    if (!mesh.isMesh || mesh.userData.visualProxy) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const bounds = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    sources.push({ mesh, bounds: bounds.expandByScalar(1e-6) });
  });
  const point = new T.Vector3();
  const box = new T.Box3();
  function partition(mesh: T.Mesh) {
    const { index, attributes } = mesh.geometry;
    const count = index?.count ?? attributes.position.count;
    const groups = new Map<string, number[]>();
    for (let i = 0; i < count; i += 3) {
      box.makeEmpty();
      for (let j = i; j < i + 3; j++) {
        const vertex = index ? index.getX(j) : j;
        point.fromBufferAttribute(attributes.position, vertex).applyMatrix4(mesh.matrixWorld);
        box.expandByPoint(point);
      }
      box.expandByScalar(1e-6);
      for (let u = Math.floor(box.min.x / size); u <= Math.floor(box.max.x / size); u++) {
        for (let v = Math.floor(box.min.z / size); v <= Math.floor(box.max.z / size); v++) {
          const id = u + "," + v;
          if (!groups.has(id)) groups.set(id, []);
          const indices = groups.get(id)!;
          for (let j = i; j < i + 3; j++) indices.push(index ? index.getX(j) : j);
        }
      }
    }
    return groups;
  }
  // Only partition a mesh when a visited cell overlaps its world bounds.
  function candidatesFor(u: number, v: number) {
    const id = u + "," + v;
    const cached = ready.get(id);
    if (cached) return cached;
    const meshes: T.Mesh[] = [];
    for (const source of sources) {
      const { mesh, bounds } = source;
      if (
        bounds.max.x < u * size ||
        bounds.min.x >= (u + 1) * size ||
        bounds.max.z < v * size ||
        bounds.min.z >= (v + 1) * size
      )
        continue;
      const count = mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count;
      if (count <= 120) {
        meshes.push(mesh);
        continue;
      }
      source.groups ??= partition(mesh);
      const indices = source.groups.get(id);
      if (!indices) continue;
      source.groups.delete(id);
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position", mesh.geometry.attributes.position);
      geometry.setIndex(indices);
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      geometry.boundingSphere = mesh.geometry.boundingSphere;
      const part = new T.Mesh(geometry, mesh.material);
      part.name = mesh.name;
      part.matrixWorld.copy(mesh.matrixWorld);
      meshes.push(part);
    }
    ready.set(id, meshes);
    return meshes;
  }
  const ray = new T.Raycaster();
  ray.ray.direction.set(0, -1, 0);
  return (x, z) => {
    ray.ray.origin.set(x, 140, z);
    const candidates = candidatesFor(Math.floor(x / size), Math.floor(z / size));
    if (!candidates.length) return null;
    const hit = ray
      .intersectObjects(candidates, false)
      // Painted center lines are raised for visibility in the GLB, not physical steps.
      .find((o) => !o.object.name.startsWith("EastLintel") && o.object.material.name !== "fff9db");
    if (!hit || hit.object.material.name === "51baba" || hit.object.name.startsWith("BridgeRail"))
      return null;
    const h = hit.point.y;
    if (hit.object.name.startsWith("XA01") && h > 10 && Math.abs(z - 310) < 6) {
      if ([306, 329, 367, 432, 470, 493].some((a) => Math.abs(x - (a - 500) / 2) < 3)) return null;
      return 0.4 + (model.userData.elevation?.(x, z) ?? 0);
    }
    return h;
  };
}

export function setupPlay(model, camera, controls, canvas, draw, stop, focus, status, setRoom?:(s:T.Scene|null)=>void) {
  type Venue="library"|"arena";
  let room:ReturnType<typeof import("./interior").interior>|undefined;
  let venue:Venue="library",request=0;
  const cache=new Map<Venue,NonNullable<typeof room>>();
  let outside=spawn;
  let titles:string[]=[];
  const indoorButton=document.querySelector<HTMLButtonElement>("#inside");
  const guide=document.querySelector<HTMLElement>("#floorGuide");
  let sitting=false;
  function interact(){
    if(!room||!guide)return;
    const floor=Math.round(groundHeight!/room.rise);
    const target=room.walls.find(w=>w.label&&w.floor===floor&&Math.abs(p.x-w.x)<w.w/2+2&&Math.abs(p.z-w.z)<w.d/2+2);
    if(sitting||target?.label==="座位"||target?.label==="报告厅座位"){
      sitting=!sitting;needsDraw=true;wake();return;
    }
    if(room.gym&&floor===0&&Math.abs(p.x)<10&&Math.abs(p.z)<19){
      const state=room,start=performance.now(),x=p.x,z=p.z,yaw=p.yaw;
      const bounce=(now:number)=>{
        if(room!==state)return;
        const t=Math.min(1,(now-start)/1200);
        state.ball.position.set(x+(1+t*3)*Math.sin(yaw),.12+1.45*(1-t)*Math.abs(Math.cos(2.5*Math.PI*t)),z-(1+t*3)*Math.cos(yaw));
        draw();if(t<1)requestAnimationFrame(bounce);
      };
      requestAnimationFrame(bounce);return;
    }
    if(!guide.hidden){guide.hidden=true;return;}
    guide.hidden=false;
    guide.textContent=target?.label==="书架"?titles[floor]+"\n"+(p.x<0?"西侧 C 区":"东侧 A 区")+" · "+(floor===2?(p.x<0?"G–I、K 类":"A–F 类"):floor===3?(p.x<0?"R4–Z 类":"N–R3 类"):"储存书库") :
      target?.label==="总服务台"?"总服务台 · 二层北厅\n西侧为读者服务区，东侧为信息共享空间。\n沿北厅弧梯可前往三层艺术空间。":
      room.gym?"进入一层比赛场地后按 Q 拍球。":"靠近书架按 Q 查看分区，靠近座位按 Q 坐下或起身。";
  }
  function toggleGuide(){
    if(!guide||!room)return;
    guide.hidden=!guide.hidden;
    guide.textContent=(room.gym?"爱秋体育馆 · 内梯为估算":"德旺图书馆 · 依据 2024 楼层示意图")+"\n"+titles.map((t,i)=>(i+1)+"F  "+t).join("\n")+"\n\n"+(room.gym?"从南门沿看台两侧走向东西角楼梯。":"南北厅各有东西两组楼梯。北厅弧梯连通 2–4 层。")+"\n面向北从梯段南端上楼，反向下楼。\nG 关闭导览 · R 返回馆外";
  }
  function entrance(){
    if(!setRoom||p.mode!=="walk")return;
    if(Math.abs(p.x+67)<16&&p.z>135&&p.z<174)return "library";
    if(Math.abs(p.x+78)<15&&p.z> -4&&p.z<24)return "library";
    if(Math.abs(p.x+142)<13&&p.z> -534&&p.z< -504)return "arena";
  }
  async function indoor(id:Venue){
    const token=++request;
    const mod=await import("./interior");
    if(token!==request)return;
    const next=cache.get(id)??mod.interior(id);
    cache.set(id,next);
    outside=active?{...p}:{...spawn,x:id==="library"?-67:-142,z:id==="library"?166:-505,yaw:0,mode:"walk"};
    const north=id==="library"&&outside.z<24;
    stop();
    room=next;venue=id;titles=mod.programs[id];
    setRoom?.(room.scene);
    enter({...spawn,x:0,z:(north?-1:1)*(room.depth-2),yaw:north?Math.PI:0,mode:"walk"},id==="arena"?-.27:-.08,true);
  }
  function useDoor(){
    if(room){const back=outside;exit();enter(back);return;}
    const id=entrance();if(id)void indoor(id);
  }

  const base = model.userData.elevation ?? (() => 0);
  let sample: ReturnType<typeof surface> | undefined;
  function ground(x: number, z: number) {
    sample ??= surface(model);
    return sample(x, z);
  }
  // The campus is static. Keep the height of the last accepted ground step.
  let groundHeight: number | null = null;
  let p = { ...spawn },
    active = false,
    frame: number | undefined,
    last,
    altitude = 0,
    pitch = 0,
    dirty = false;
  let needsDraw = true;
  const keys = new Set<string>();
  const pointers = new Map<number, string>();
  let drag: PointerEvent | null = null;
  function resetInput() {
    keys.clear();
    pointers.clear();
    drag = null;
    save();
  }
  function pressed(code: string) {
    if (keys.has(code)) return true;
    for (const held of pointers.values()) if (held === code) return true;
    return false;
  }
  const panel = document.querySelector("#play");
  const start = document.querySelector("#start");
  const resume = document.querySelector("#resume");
  function inBounds(x: number, z: number) {
    return x > -1230 && x < 805 && z > -1280 && z < 510;
  }
  function canLand(mode: string, x: number, z: number, h: number | null) {
    if (mode === "fly") return true;
    if(mode==="car" && onStairs(x,z))return false;
    return h != null && (h <= base(x, z) + 1.6 || (mode === "walk" && roof(x, z)));
  }
  function read() {
    try {
      const s = JSON.parse(localStorage.getItem(key));
      if (
        s &&
        [s.x, s.z, s.yaw].every(Number.isFinite) &&
        typeof s.mode === "string" &&
        Object.hasOwn(labels, s.mode) &&
        inBounds(s.x, s.z) &&
        canLand(s.mode, s.x, s.z, s.mode === "fly" ? null : ground(s.x, s.z))
      )
        return s;
    } catch {}
  }
  resume.hidden = !read();
  function save() {
    if (room||!active || !dirty) return;
    try {
      localStorage.setItem(key, JSON.stringify(p));
      resume.hidden = false;
      dirty = false;
    } catch {
      status.textContent = "浏览器未允许保存位置";
    }
  }
  function exit() {
    request++;
    if (!active) return;
    resetInput();
    sitting=false;
    if(guide)guide.hidden=true;
    if(room){room=undefined;setRoom?.(null);}
    active = false;
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    document.body.classList.remove("playing");
    panel.hidden = true;
    camera.fov = 44;
  }
  function show() {
    document.body.dataset.mode = p.mode;
    status.textContent =
      labels[p.mode] +
      (p.mode === "walk" ? " · Shift 跑步" : "") +
      " · W/S 前后 · A/D 转向 · 拖动看四周";
    panel.querySelector("#car").textContent = p.mode === "car" ? "下车 E" : "驾驶 E";
    panel.querySelector("#fly").textContent = p.mode === "fly" ? "降落 F" : "飞行 F";
  }
  function change(mode) {
    if(room)return;
    const height = mode === "fly" ? null : ground(p.x, p.z);
    if (!canLand(mode, p.x, p.z, height)) {
      status.textContent =
        mode === "car" ? "请先移到平坦的陆地上" : "这里无法降落，请移到楼顶或空地";
      return;
    }
    groundHeight = height;
    pitch = mode === "fly" ? -0.55 : 0;
    p.mode = mode;
    needsDraw = true;
    wake();
    dirty = true;
    show();
    save();
  }
  function roof(x, z) {
    const ray = new T.Raycaster(new T.Vector3(x, 140, z), new T.Vector3(0, -1, 0));
    const name = ray.intersectObject(model, true)[0]?.object.name || "";
    return /^(Building|XA02|XA04|XA0[6-9]|XA1[0126]|Xuewu|Wenxuan|Kunluan)/.test(name);
  }
  function command(id) {
    if(id==="interact")return interact();
    if(id==="guide")return toggleGuide();
    if(id==="inside")return useDoor();
    if (id === "map") {
      focus(0);
      return;
    }
    if (id === "fly") change(p.mode === "fly" ? "walk" : "fly");
    if (id === "car") change(p.mode === "car" ? "walk" : "car");
  }
  function cameraHeight(h) {
    if(room)return h+(sitting?1.12:1.65);
    return p.mode === "fly" ? base(p.x, p.z) + 84 : (h ?? 0) + (p.mode === "car" ? 1.55 : 1.9);
  }
  function wake() {
    if (!active || frame !== undefined) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = undefined;
    const dt = T.MathUtils.clamp((now - last) / 1000, 0, 0.08);
    last = now;
    const axis = (a, b) => Number(pressed(a)) - Number(pressed(b));
    const turn = axis("KeyD", "KeyA"),
      throttle = axis("KeyW", "KeyS");
    if (!turn && !throttle && !needsDraw) return;
    p.yaw += turn * dt * 1.55;
    if(throttle)sitting=false;
    if (turn || throttle) dirty = true;
    const running = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const d = throttle * dt * { walk: running ? 8 : 5, car: 20, fly: 43 }[p.mode];
    let h = groundHeight;
    for (let i = 0; i < Math.ceil(Math.abs(d) / (room?.scene ? .12 : .5)); i++) {
      const step = d / Math.ceil(Math.abs(d) / (room?.scene ? .12 : .5));
      if (p.mode === "fly" && altitude < base(p.x, p.z) + 65) break;
      const x = p.x + step * Math.sin(p.yaw),
        z = p.z - step * Math.cos(p.yaw);
      if (!inBounds(x, z) || (p.mode==="car" && onStairs(x,z))) break;
      const next = room ? room.step(x,z,h!) : p.mode === "fly" ? null : ground(x, z);
      if (p.mode !== "fly" && (next == null || h == null || Math.abs(h - next) > 1.1)) break;
      p.x = x;
      p.z = z;
      h = next;
    }
    groundHeight = h;
    const target = cameraHeight(h);
    altitude = T.MathUtils.lerp(altitude, target, 1 - Math.exp(-dt * 5));
    needsDraw = Math.abs(target - altitude) > 0.001;
    if (!needsDraw) altitude = target;
    camera.position.set(p.x, altitude, p.z);
    camera.rotation.set(pitch, -p.yaw, 0, "YXZ");
    if(indoorButton){
      const action=panel.querySelector("#interact");if(action){action.hidden=!room;action.textContent=sitting?"起身 Q":"互动 Q";}
      const info=panel.querySelector("#guide");if(info)info.hidden=!room;
      indoorButton.hidden=!room&&!entrance();
      indoorButton.textContent=room?"出馆 R":"入馆 R";
      for(const id of ["car","fly"]){
        const b=panel.querySelector("#"+id);if(b)b.hidden=!!room;
      }
    }
    if(room){
      const f=Math.round(h!/room.rise);
      const meter=document.querySelector("#altimeter");
      const nearest=room.walls.find(w=>w.label&&w.floor===f&&Math.abs(p.x-w.x)<w.w/2+2&&Math.abs(p.z-w.z)<w.d/2+2);
      if(meter)meter.textContent=(venue==="library"?"德旺":"爱秋")+" · "+(f+1)+"F · "+(nearest?.label||titles[f])+" · "+h!.toFixed(2)+" m";
      status.textContent="W/S 行走 · A/D 转向 · 拖动环视 · 沿踏步上下楼";
    }else if (model.userData.elevation) {
      const meter = document.querySelector("#altimeter");
      if (meter) meter.textContent = "地面海拔约 " + Math.round(base(p.x, p.z)) + " 米";
    }
    draw();
    if (turn || throttle || needsDraw) frame = requestAnimationFrame(tick);
  }
  function enter(s,initialPitch=0,inside=false) {
    if(!inside)stop();
    active = true;
    controls.enabled = false;
    panel.hidden = false;
    document.body.classList.add("playing");
    p = { ...s };
    pitch = s.mode === "fly" ? -0.55 : initialPitch;
    groundHeight = room ? room.rise : p.mode === "fly" ? null : ground(p.x, p.z);
    altitude = cameraHeight(groundHeight);
    camera.fov = 70;
    last = performance.now();
    show();
    needsDraw = true;
    tick(last);
  }
  start.onclick = () => enter(spawn);
  resume.onclick = () => enter(read() ?? spawn);
  window.addEventListener("keydown", (e) => {
    if (!active || e.repeat) return;
    if (["KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "ShiftRight"].includes(e.code)) {
      keys.add(e.code);
      wake();
    }
    if (e.code === "Escape") command("map");
    if (e.code === "KeyQ")interact();
    if (e.code === "KeyG")toggleGuide();
    if (e.code === "KeyR")useDoor();
    if (e.code === "KeyE") command("car");
    if (e.code === "KeyF") command("fly");
  });
  window.addEventListener("keyup", (e) => {
    if (keys.delete(e.code)) wake();
    save();
  });
  window.addEventListener("blur", resetInput);
  window.addEventListener("pagehide", resetInput);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) resetInput();
  });
  for (const b of panel.querySelectorAll("button")) {
    const code = b.dataset.key;
    if (!code) {
      b.onclick = () => command(b.id);
      continue;
    }
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, code);
      wake();
    };
    b.onlostpointercapture = (e) => {
      if (pointers.delete(e.pointerId)) wake();
      save();
    };
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (active && !drag) {
      canvas.setPointerCapture(e.pointerId);
      drag = e;
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!active || drag?.pointerId !== e.pointerId) return;
    p.yaw += (e.clientX - drag.clientX) * 0.005;
    pitch = T.MathUtils.clamp(pitch - (e.clientY - drag.clientY) * 0.005, -1.45, 1.35);
    dirty = true;
    needsDraw = true;
    wake();
    drag = e;
  });
  canvas.addEventListener("lostpointercapture", (e) => {
    if (drag?.pointerId !== e.pointerId) return;
    drag = null;
    save();
  });
  return Object.assign(exit, {
    indoor,
    walkAt(x:number,z:number,yaw:number){enter({x,z,yaw,mode:'walk'},-.08);},
    shoreWalk() { enter({x:220,z:-98.75,yaw:-2.08,mode:'walk'},-.16); },
    libraryWalk() {
      enter({x:-67,z:166,yaw:0,mode:"walk"});
    },
    visit(x: number, z: number) {
      enter({ x, z: z + 54, yaw: 0, mode: "fly" });
    },
  });
}
