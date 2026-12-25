import {reserved} from "./land-cover";
import {streets,onStreet,pathHeight} from "./streets";
import {crossings,bridgeModel,westPool,lakeLevel} from "./waterways";
import jingfeng from "./jingfeng.json";
import {collegeParts} from "./college-parts";
import {engineering} from "./bamin";
﻿import {poolBrickMap,poolBrickUV} from "./pool-brick";
import { baminGarden, gardenTrees, inGardenWater, onGardenPath } from "./bamin";
import { phaseTwo } from "./phase-two";
import { trails } from "./hill";
import { college } from "./college";
import { siyuan } from "./siyuan";
import {circle} from "./siyuan-layout";
import { plazaStone } from "./plaza-stone";
import { aiqiu } from "./aiqiu";
import { natatorium, isPoolGlass, poolGlassMaterial, poolGlazing } from "./natatorium";
import { golfRange } from "./golf";
import { drape, nearCollegeRoad } from "./terrain";
import { pondGeometry, inPond } from "./lakeside";
import { elevation } from "./elevation";
import roads from "./roads.json";
import * as T from "three";
import sites from "./sites.json";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const districts = [
  ["西南山地", -920, 153],
  ["西区宿舍", -752, -436],
  ["博学与映雪", -482, -642],
  ["北区场馆", -104, -572],
  ["芙蓉与南安", 420, -593],
  ["二期运动场", -935, -351],
  ["西区教学楼", -548, 98],
  ["国际学术交流中心", -638, 351],
  ["八闽园", 0, -989],
  ["信息学院", -1095, 186],
] as const;

export function furongReturn(site:(typeof sites)[number]){
  if(site.id!==383135 && site.id!==383136)return undefined;
  const w=site.id===383135?13:19;
  const angle=-.75;
  return {...site,angle,w,d:10,
    x:site.x+site.w/2-3+Math.cos(angle)*w/2,
    z:site.z-Math.sin(angle)*w/2};
}

// UVs represent bays and floors. Keep windows at a consistent human scale.
export function facade(brick: boolean, boxue=false) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  rect(0, 0, 256, 256, brick ? "#b9694c" : "#e7d7b9");
  for (let y = 0; y < 256; y += 8) {
    rect(0, y, 256, 1, "#ffffff30");
    for (let x = y % 16 ? 16 : 0; x < 256; x += 32) rect(x, y, 1, 8, "#ffffff25");
  }
  rect(26, 30, 204, 163, "#5e5045");
  const g = ctx.createLinearGradient(0, 38, 0, 180);
  g.addColorStop(0, "#324354");
  g.addColorStop(0.55, "#78939d");
  g.addColorStop(1, "#41555a");
  ctx.fillStyle = g;
  ctx.fillRect(34, 38, 188, 145);
  for (const x of [32, 94, 158, 220]) rect(x, 36, 4, 149, "#e9ddcd");
  rect(32, 82, 192, 5, "#e9ddcd");
  rect(20, 190, 216, 8, "#fff4e2");
  rect(17, 198, 220, 7, "#00000050");
  rect(0, 236, 256, 20, "#fff5e2");
  rect(0, 0, 256, 14, "#00000033");
  if(boxue){
    // Paired narrow window openings on cool grey tiled walls (z19 435200/251261).
    rect(0,0,256,256,"#b9b8b6");
    for(let i=0;i<256;i+=12){
      rect(i,0,1,256,"#77757540");
      rect(0,i,256,1,"#ffffff36");
    }
    for(const x of [24,141]){
      rect(x-5,43,96,145,"#dedbd8");
      rect(x,48,86,136,"#303539");
      rect(x+6,56,74,121,"#47575d");
      rect(x+9,60,30,112,"#607077");
      rect(x+40,54,4,124,"#a4a6a5");
      rect(x+5,90,76,4,"#a4a6a5");
      rect(x-7,187,100,7,"#8a8785");
      rect(x-7,183,100,5,"#efece9");
    }
    rect(0,0,256,9,"#00000030");
  }
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return new T.MeshStandardMaterial({ map: tex, roughness: 0.72 });
}
export function extendCampus(
  model: T.Group,
  makeFacade = facade,
  inspect?: (site: (typeof sites)[number], geometry: T.BufferGeometry) => void,
) {
  let active: (typeof sites)[number] | undefined;
  const plaster = makeFacade(false),
    boxueWall = makeFacade(false,true),
    brick = makeFacade(true);
  const yingxueWall=boxueWall.clone();
  yingxueWall.color.setRGB(1.42,1.45,1.52);
  const batches = new Map<string, { material: T.Material; parts: T.BufferGeometry[] }>();
  let pad: number | undefined;
  let turn: {x:number;z:number;angle:number}|undefined;
  function put(g: T.BufferGeometry, color: string | T.Material, roof = false) {
    if(turn)g.translate(-turn.x,0,-turn.z).rotateY(turn.angle).translate(turn.x,0,turn.z);
    if (active?.angle)
      g.translate(-active.x, 0, -active.z).rotateY(active.angle).translate(active.x, 0, active.z);
    if (pad !== undefined) g.translate(0, pad, 0);
    else drape(g);
    if (active && roof) inspect?.(active, g);
    const key = (roof ? "Building" : "Ground") + (typeof color === "string" ? color : color.uuid);
    if (!batches.has(key))
      batches.set(key, {
        material:
          typeof color === "string"
            ? new T.MeshStandardMaterial({ color: "#" + color, name: color })
            : color,
        parts: [],
      });
    batches.get(key)!.parts.push(g);
  }
  function box(
    x: number,
    z: number,
    w: number,
    d: number,
    y: number,
    h: number,
    color: string | T.Material,
    roof = false,
    angle = 0,
  ) {
    put(
      new T.BoxGeometry(
        w,
        h,
        d,
        pad === undefined ? Math.ceil(w / 5) : 1,
        1,
        pad === undefined ? Math.ceil(d / 5) : 1,
      )
        .rotateY(angle)
        .translate(x, y + h / 2, z),
      color,
      roof,
    );
  }
  function wing(
    x: number,
    z: number,
    w: number,
    d: number,
    floors: number,
    red: boolean,
    segmented = false,
  ) {
    const h = floors * 3.6;
    const g = new T.BoxGeometry(w, h, d),
      uv = g.attributes.uv;
    const tallDorm=floors===12 && active?.name.startsWith("映雪");
    const boxue=active?.name.startsWith("博学") || tallDorm;
    // The dorm texture already contains two openings. The long facade
    // has about sixteen openings across 61 m in the z19 oblique view.
    for (let i = 0; i < uv.count; i++){
      const span=i<8?d:w;
      uv.setXY(i,uv.getX(i)*Math.max(1,Math.round(span/(boxue?7.6:3.4))),uv.getY(i)*floors);
    }
    // Two metres wall-to-wall at the paired dorm ends. Keep the long
    // eaves on the facades but use a shallow verge over these passages.
    const paired=active && ["博学4","博学5","映雪5","映雪6"].includes(active.name);
    put(g.translate(x, h / 2, z), tallDorm ? yingxueWall : boxue ? boxueWall : red ? brick : plaster, true);
    box(x, z, w + 0.7, d + 0.7, 0, 0.72, "a79887", true);
    box(x, z, w + (paired ? .56 : 1.8), d + 1.8, h, 0.6, "f3e7cf", true);
    if (floors >= 5) {
      for (let floor = 1; floor < floors; floor++) {
        if(!boxue) box(x, z, w + 0.7, d + 0.7, floor * 3.6 - 0.18, 0.22, "e9e2d2", true);
      }
      for (const side of [-1, 1]) {
        box(x + side * (w / 2 - 0.45), z, 0.94, d + 0.8, 0, h, boxue?"c9c6c4":"f4efe6", true);
        if(boxue){
          // z19 435199–435201 / 251260–251262: narrow openings along
          // the rear edge of the gable, with a broad uninterrupted wall.
          const face=x+side*(w/2+.02),rear=z-d/2+1.65;
          for(let level=0;level<floors;level++){
            const base=level*3.6+1.12;
            box(face+side*.035,rear,.08,1.18,base,1.45,"46545a",true);
            box(face+side*.09,rear,.11,1.36,base-.1,.12,"eeeae4",true);
            box(face+side*.082,rear,.04,1.18,base+1,.065,"b4b1ad",true);
          }
          for(const edge of [-1,1])
            box(face+side*.035,z+edge*(d/2+.13),.13,.17,0,h,"eeeae4",true);
        }
        box(x + side * 2.6, z + d / 2 + 0.64, 0.38, 1.25, 0, 3.2, "cac5ba", true);
      }
      if (w > 24 && !boxue)
        for (const side of [-1, 1]) {
          const tx = x + side * w * 0.29;
          box(tx, z + d / 2 + 0.15, 3.1, 1.2, 0, h + 0.5, "e5d9c4", true);
          box(tx, z + d / 2 + 0.79, 1.9, 0.12, 1, h - 1.6, "52717a", true);
          for (let j = 1; j <= floors; j++)
            box(tx, z + d / 2 + 0.86, 2.6, 0.3, j * 3.6 - 0.4, 0.25, "ece5da", true);
        }
    }
    if (segmented) {
      const count = Math.round(w / 12);
      const span = w / count;
      for (let i = 0; i < count; i++) {
        const cx = x - w / 2 + (i + 0.5) * span;
        const y = h + 0.6 + (i % 2) * 0.65;
        box(cx, z, span, d, h + 0.55, y - h + 0.4, "f3e7cf", true);
        for (const side of [-1, 1]) {
          const gable = new T.BufferGeometry();
          gable.setAttribute(
            "position",
            new T.Float32BufferAttribute([0, 0, -6.3, 0, 0, 6.3, 0, 2.85, 0], 3),
          );
          gable.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
          gable.setIndex(side === 1 ? [0, 2, 1] : [0, 1, 2]);
          gable.computeVertexNormals();
          put(gable.translate(cx + (side * span) / 2, y + 0.14, z), "f3e7cf", true);
          put(
            new T.BoxGeometry(span + 0.1, 0.24, 7.2)
              .rotateX(side * 0.42)
              .translate(cx, y + 1.55, z + side * 3.25),
            "b45031",
            true,
          );
          box(cx - span / 2, z + (side * d) / 2, 0.45, 0.8, 0, h + 0.5, "f3e7cf", true);
        }
        box(cx, z, span + 0.1, 0.4, y + 2.95, 0.22, "993d28", true);
      }
    } else if (active?.kind === "hall") {
      const pitch = Math.atan2(3.3, d / 2 + 0.6);
      const slope = Math.hypot(3.3, d / 2 + 0.6);
      const panels = Math.floor((w * (active.name.startsWith("芙蓉")?.74:.52)) / 3);
      const panelY=h+3.9-2.1*Math.tan(pitch);
      const glass = /南安|博学|映雪|芙蓉/.test(active.name);
      for (const sign of [-1, 1]) {
        const end = new T.BufferGeometry();
        end.setAttribute(
          "position",
          new T.Float32BufferAttribute([0, 0, -d / 2, 0, 0, d / 2, 0, 3.3, 0], 3),
        );
        end.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
        end.setIndex(sign === 1 ? [0, 2, 1] : [0, 1, 2]);
        end.computeVertexNormals();
        put(end.translate(x + (sign * w) / 2, h + 0.6, z), "f3e7cf", true);
        put(
          new T.BoxGeometry(w + (paired ? .5 : 1), 0.28, slope)
            .rotateX(sign * pitch)
            .translate(x, h + 2.25, z + (sign * (d / 2 + 0.6)) / 2),
          boxue ? "d06043" : "b45031",
          true,
        );
        if(boxue){
          for(const side of [-1,1]){
            const u=x+side*w*.30;
            box(u,z+sign*(d/2+.23),4.3,.88,0,h+.55,"b4b1ad",true);
            for(let j=0;j<floors;j++){
              box(u,z+sign*(d/2+.69),2.45,.11,j*3.6+.72,2.05,"46545a",true);
              const frame=z+sign*(d/2+.77);
              for(const offset of [-.41,.41])
                box(u+offset,frame,.07,.095,j*3.6+.72,2.05,"b4b1ad",true);
              box(u,frame,2.45,.095,j*3.6+2.15,.075,"b4b1ad",true);
              box(u,frame,2.73,.33,j*3.6+.61,.12,"eeeae4",true);
            }
            const pediment=new T.CylinderGeometry(1,1,.18,3,1,false,0).rotateX(-Math.PI/2)
              .scale(2.94,1.02,1).translate(u,h+1.13,z+sign*(d/2+.73));
            put(pediment,"bab4ae",true);
            for(const direction of [-1,1])
              put(new T.BoxGeometry(3.04,.21,6.8).rotateZ(-direction*.49)
                .translate(u+direction*1.32,h+1.51,z+sign*(d/2-2.28)),"c45438",true);
          }
        }
        for (let i = 0; i < panels; i++) {
          const px = x + (i - (panels - 1) / 2) * 3;
          put(
            new T.BoxGeometry(3, 0.15, 3.6)
              .rotateX(sign * pitch)
              .translate(px, panelY+.24, z + sign * 2.1),
            "f4efe6",
            true,
          );
          put(
            new T.BoxGeometry(2.78, 0.1, 3.32)
              .rotateX(sign * pitch)
              .translate(px, panelY+.38, z + sign * 2.1),
            boxue ? "87bad8" : glass ? "7caac0" : "666572",
            true,
          );
        }
      }
      box(x, z, w + (paired ? .54 : 1.2), 0.46, h + 3.9, 0.25, boxue ? "e7d5c1" : "993d28", true);
    } else {
      const cap = new T.CylinderGeometry(0.48, 0.71, 3.6, 4, 1, false, Math.PI / 4);
      cap.scale(w + 2, 1, d + 2).translate(x, h + 2.4, z);
      put(cap, red ? "90432f" : "b45031", true);
      box(x, z, w * 0.68, d * 0.68, h + 4.2, 0.22, "993d28", true);
    }
    box(x, z + d / 2, 5, 1.8, 0, 3.1, "344851", true);
    box(x, z + d / 2, 7, 3.6, 3.1, 0.38, "efe3cc", true);
  }

  // West shore terrace joins the existing lake promenade to the faculty club.
  box(-313, -98, 174, 94, -0.08, 0.56, "bfd593");
  box(-258, -97, 61, 58, 0.48, 0.12, "d1c4aa");
  box(-224, -98, 4, 94, 0.48, 0.12, "fbebbf");
  box(-313, -52, 174, 4, 0.48, 0.12, "fbebbf");
  box(-313, -144, 174, 4, 0.48, 0.12, "fbebbf");
  for (const site of sites) {
    const { kind, name, x, z, w, d, id } = site;
    if (kind === "existing" || kind === "park") continue;
    active = site;
    pad = elevation(x, z);
    if (id === 383107 || id === 383108) {
      pad = elevation(471,-446);
      for(const [name,cx,cz,b,width,depth,h,color,angle] of jingfeng as [string,number,number,number,number,number,number,string,number][]){
        if (["North","East","Dining"].includes(name) !== (id===383108)) continue;
        box(cx,cz,width,depth,b,h,color,true,angle);
      }
      continue;
    }
    box(x, z, w + 4, d + 4, -0.08, 0.14, "d1c4aa");
    if (id === 384285) {
      box(x,z,28,16,0,1,"aaa8a2",true);
      box(x,z,27.6,15.6,1,8,"faf7eb",true);
      box(x,z,28.4,16.4,9,.4,"faf7eb",true);
      for (const [dx,dz,r,h] of [[2,-1,4,11.5],[-8,3,1.5,11.2]]) {
        put(new T.CylinderGeometry(.95*r,.95*r,h-9.4,48).translate(x+dx,(9.4+h)/2,z+dz),"faf7eb",true);
        put(new T.SphereGeometry(r,64,32).translate(x+dx,h,z+dz),"c9c7c1",true);
      }
      for(let i=0;i<6;i++)
        box(x+2,z+10.875-i*.35,8,.35,0,(i+1)/6,"aaa8a2");
      box(x+2,z+8.45,8,.9,0,1,"aaa8a2");
      put(new T.BoxGeometry(8.06,.1,1.7).rotateZ(-Math.atan(.118)).translate(x+10,.5,z+8.88),"aaa8a2");
      pad = undefined;
      box(x+14,z+12,4,8,-.05,.16,"d1c4aa");
      box(x+20,z+15,16,3,-.05,.16,"d1c4aa");
      box(x+27,z+7,3,18,-.05,.16,"d1c4aa");
      continue;
    }
    if(id===-3){engineering(x,z,(g,c)=>put(g,c,true));continue;}
    if (id === 384269) {
      const { parts, awning } = collegeParts("Building5", 0);
      for (const [color, geometries] of parts)
        for (const geometry of geometries)
          put(geometry.scale(w / 79, 1, d / 137).translate(x, 0, z), color, true);
      awning.scale.set(w / 79, 1, d / 137);
      awning.position.set(x, pad, z);
      awning.rotation.y = site.angle!;
      model.add(awning);
      continue;
    }
    if (id === 384268) { college(model,"Huang",inspect); continue; }
    if (id === 383143) {
      const brick = new T.MeshStandardMaterial({name:"PoolBrick",roughness:.92});
      const glazing = poolGlassMaterial();
      natatorium(x,z,(g,c)=>{
        if(isPoolGlass(c)){
          put(poolGlazing(g,c),glazing,true);
          return;
        }
        if(c==="ad5746" || c==="8e4137")put(poolBrickUV(g),brick,true);
        else put(g,c,true);
      });
      continue;
    }
    if (id === 383144) {
      aiqiu(x, z, (g, c) =>
        put(g.translate(-x, 0, -z).scale(1.36, 1, 1.3).translate(x, 0, z), c, true),
      );
      // XQFG-5 and z19 435201–435203/251264–251265. Keep both
      // approaches to the side doors open between the planted strips.
      for(const side of [-1,1]){
        for(const [offset,depth,width] of [[65,12,19],[76,6,37]]){
          const cx=x+side*(offset===65?49:42);
          box(cx,z+offset,width,depth,-.35,.53,"847950");
          for(const edge of [-1,1])
            box(cx,z+offset+edge*depth/2,width+.3,.2,.06,.21,"c6bfae");
          const count=width>20?6:3;
          for(let j=0;j<count;j++){
            const u=cx+side*(j-(count-1)/2)*6.2,v=z+offset+Math.sin(j*5)*.75;
            const height=4.5+Math.sin(j*2+side)*.68;
            put(new T.CylinderGeometry(.105,.21,height,7).translate(u,height/2+.14,v),"74543b");
            for(let k=0;k<11;k++){
              const a=k*2.4+j,r=1.95*Math.sqrt(k/10);
              put(new T.SphereGeometry(1,7,5).scale(1.37,1.25,1.45)
                .translate(u+r*Math.cos(a),height+1.1-r*.61+.3*Math.sin(3*k),v+r*Math.sin(a)),
                k<4?"668735":k%2?"466827":"385a26");
            }
          }
        }
      }
      continue;
    }
    if (name.startsWith("至善")) {
      // Two separate source outlines share ID 511399. Only the southern one has one ridge.
      const angle = 0.42;
      const single = d < 40;
      function part(
        g: T.BufferGeometry,
        u: number,
        y: number,
        v: number,
        material: string | T.Material,
      ) {
        put(g.translate(u, y, v).rotateY(angle).translate(x, 0, z), material, true);
      }
      for (const v of single ? [4] : [-9, 9]) {
        const wall = new T.BoxGeometry(27, 14, 11);
        const uv = wall.attributes.uv;
        for (let i = 0; i < uv.count; i++)
          uv.setXY(i, uv.getX(i) * (i < 8 ? 3 : 8), uv.getY(i) * 4);
        part(wall, -2, 7, v, plaster);
        for (const side of [-1, 1]) {
          part(
            new T.BoxGeometry(28, 0.28, 6.6).rotateX(side * 0.46),
            -2,
            15.46,
            v + side * 2.9,
            "b45031",
          );
          part(new T.BoxGeometry(0.46, 14.6, 11.7), -2 + side * 13.5, 7.3, v, "f4efe6");
          const gable = new T.BufferGeometry();
          gable.setAttribute(
            "position",
            new T.Float32BufferAttribute([0, 0, -5.8, 0, 0, 5.8, 0, 2.8, 0], 3),
          );
          gable.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
          gable.setIndex(side === 1 ? [0, 2, 1] : [0, 1, 2]);
          gable.computeVertexNormals();
          part(gable, -2 + side * 13.5, 14.1, v, "f4efe6");
        }
        part(new T.BoxGeometry(28, 0.23, 0.45), -2, 16.95, v, "993d28");
        for (let i = 1; i <= 3; i++)
          part(new T.BoxGeometry(27.5, 0.24, 11.5), -2, i * 3.5, v, "e9e2d2");
      }
      const depth = single ? 18 : 29;
      part(new T.BoxGeometry(6, 11, depth), 14, 5.5, 0, "e9e2d2");
      part(new T.BoxGeometry(6.4, 0.4, depth + 0.4), 14, 11, 0, "bbb7b2");
      for (let i = -1; i <= 1; i++)
        part(new T.BoxGeometry(1.6, 7, 0.24), 14 + i * 1.86, 7, depth / 2, "52717a");
      continue;
    }
    if (id === 390470 || id === -2) {
      // The shed and its detached office follow the diagonal service yard.
      const angle = 0.89;
      function local(
        u: number,
        v: number,
        w: number,
        d: number,
        y: number,
        h: number,
        color: string,
      ) {
        box(
          x + u * Math.cos(angle) + v * Math.sin(angle),
          z - u * Math.sin(angle) + v * Math.cos(angle),
          w,
          d,
          y,
          h,
          color,
          true,
          angle,
        );
      }
      const shed = id === 390470;
      const length = shed ? 56 : 18,
        depth = shed ? 14 : 8;
      const height = shed ? 5 : 4;
      local(0, 0, length, depth, 0, 0.16, "b9b9b6");
      local(0, 0, length + 1, depth + 1, height, 0.3, "c7c8ce");
      local(0, 0, length + 0.5, depth + 0.5, height + 0.3, 0.1, "aaaab1");
      if (shed) {
        local(0, -6.8, length, 0.35, 0, height, "858690");
        for (let i = -4; i <= 4; i++) {
          local(i * 7, 6.6, 0.28, 0.32, 0, height, "e0deda");
          local(i * 7, 0, 0.23, 14, 4.55, 0.45, "8e9198");
        }
        for (let i = -27; i <= 27; i++) local(i, 0, 0.09, 14.5, 5.4, 0.07, "dedede");
      } else {
        local(0, 0, length, depth, 0, height, "ece9e2");
        for (let i = -2; i <= 2; i++) {
          local(i * 3.5, 4, 1.7, 0.18, i === 0 ? 0 : 1, i === 0 ? 2.9 : 1.9, "405664");
          local(i * 3.5, 4.12, 0.1, 0.1, 1, 1.9, "cccac5");
        }
      }
      continue;
    }
    if (id === 384275) {
      // Three asymmetric flat-roofed blocks around an open loading court.
      function block(cx: number, cz: number, width: number, depth: number, levels: number) {
        const top = levels * 4.2;
        box(cx, cz, width, depth, 0, top, "dedbd4", true);
        box(cx, cz, width + 0.4, depth + 0.4, top, 0.48, "f1ede8", true);
        box(cx, cz, width - 0.6, depth - 0.6, top + 0.48, 0.04, "aaa7a5", true);
        for (const sign of [-1, 1]) {
          const face = cz + (sign * depth) / 2;
          for (let i = 0; i < levels; i++) {
            box(cx, face, width - 1, 0.25, 1 + i * 4.2, 2.7, "52717a", true);
            box(cx, face, width, 0.48, 3.75 + i * 4.2, 0.27, "f4efe6", true);
          }
          const bays = Math.round(width / 4);
          for (let i = 1; i < bays; i++)
            box(cx - width / 2 + (i * width) / bays, face, 0.32, 0.5, 0, top, "eeeae5", true);
        }
      }
      block(x - 10, z + 38, 70, 20, 4);
      block(x + 34, z + 6, 20, 44, 2);
      block(x + 19, z - 38, 40, 20, 2);
      box(x - 40, z + 38, 10, 19, 17.3, 4, "e2deda", true);
      box(x - 40, z + 38, 10.4, 19.4, 21.3, 0.3, "f1ede8", true);
      box(x + 1, z + 32, 10, 7, 17.3, 2.2, "ece9e2", true);
      box(x + 1, z + 32, 9, 6, 19.5, 0.1, "aaa7a5", true);
      continue;
    }
    if (name === "思源餐厅") {
      siyuan(x, z, (geometry, color) => put(geometry, color, true));
      // map2409: crescent planting south of the dining hall. Leave the
      // eastern approach clear where it meets the main pedestrian axis.
      for(let i=-16;i<=16;i++){
        const angle=i*.058;
        const arc=(radius:number)=>[x+4-radius*Math.sin(angle),z+66-radius*Math.cos(angle)] as const;
        box(...arc(30),1.88,6.1,.024,.066,"cbb8a4",false,angle);
        box(...arc(18.8),1.26,4.4,.022,.064,"cbb8a4",false,angle);
        box(...arc(24),1.48,6,.06,.12,"777853",false,angle);
        for(const r of [21,27])
          box(...arc(r),1.66,.23,.06,.22,"b7ab96",false,angle);
        for(const r of [22,26]){
          const [u,v]=arc(r);
          put(new T.IcosahedronGeometry(.93,1).scale(1,.65,1)
            .translate(u,.56+.06*Math.cos(i*7),v),r===22?"598231":"78923d");
        }
        if(i%3===0){
          const [u,v]=arc(24);
          put(new T.CylinderGeometry(.09,.18,2.65,7).translate(u,1.48,v),"725540");
          for(let j=0;j<5;j++){
            const a=j*2.4+i;
            put(new T.IcosahedronGeometry(1.29,1).scale(1,.92,1)
              .translate(u+Math.sin(a),3.05+j*.27,v+Math.cos(a)),j<3?"416b30":"70913a");
          }
        }
      }
      continue;
    }
    if (kind === "hall") {
      const furong = name.startsWith("芙蓉");
      // z19 435199–435201/251260–251262 shows roughly twelve rows
      // of windows on the four taller Yingxue blocks. Height is estimated.
      const tallDorm=/^映雪[3-6]$/.test(name);
      wing(
        x,
        z,
        w,
        d,
        tallDorm ? 12 : furong && !site.angle ? 7 : 6,
        furong || id % 8 === 0,
        name.startsWith("笃行"),
      );
      if (name.startsWith("映雪") && !tallDorm) {
        // Recessed glazed stairs and paired balcony stacks on the low blocks.
        for (const side of [-1,1]) {
          const face=z+side*d/2;
          for (let floor=1;floor<6;floor++) {
            const y=floor*3.6;
            for (const edge of [-1,1]) {
              const u=x+edge*w*.235;
              box(u,face+side*.68,w*.37,1.45,y,.21,"eee9df",true);
              box(u,face+side*1.34,w*.37,.12,y+1.18,.1,"525f61",true);
              for(let i=-6;i<=6;i++)
                box(u+i*w*.029,face+side*1.34,.07,.08,y+.2,1,"657172",true);
            }
          }
          box(x,face+side*.45,5,.98,3.5,18.5,"547786",true);
          for(let i=1;i<=6;i++)
            box(x,face+side*.98,5.2,.18,i*3.6,.23,"efe8d8",true);
          for (const edge of [-1,1])
            box(x+edge*2.5,face+side*.55,.4,1.2,0,22.2,"f0e9df",true);
        }
      }
      if (furong) {
        for (const sign of [-1, 1]) {
          for (let i = 1; i < (site.angle ? 6 : 7); i++) {
            box(x, z + sign * (d / 2 + 0.6), w - 2, 1.3, 3.6 * i, 0.25, "f4efe6", true);
            box(x, z + sign * (d / 2 + 1.2), w - 2, 0.1, 3.6 * i + 1, 0.11, "61656a", true);
          }
          for (let i = -6; i <= 6; i++)
            box(
              x + (i * (w - 3)) / 12,
              z + sign * (d / 2 + 1.18),
              0.14,
              0.16,
              3.6,
              site.angle ? 15.6 : 19.2,
              "d9d1bc",
              true,
            );
        }
        if (name === "芙蓉1") {
          const neighbour = sites.find((t) => t.id === 383134)!;
          const a = site.angle!;
          const gap = (neighbour.x - x) * Math.sin(-a) + (z - neighbour.z) * Math.cos(a);
          const length = gap - (d + neighbour.d) / 2 + 1;
          const mid = z - (d + length - 1) / 2;
          for (const u of [-22, 0, 22]) {
            box(x + u, mid, 5, length, 0, 3.5, "e9e2d2", true);
            for (const sign of [-1, 1]) {
              put(
                new T.BoxGeometry(3.2, 0.22, length)
                  .rotateZ(-sign * 0.42)
                  .translate(x + u + sign * 1.42, 4.05, mid),
                "b45031",
                true,
              );
              box(x + u + sign * 2.5, mid, 0.18, 5, 0.2, 2.8, "476472", true);
            }
          }
        } else if (name === "芙蓉3" || name === "芙蓉4") {
          const bend=furongReturn(site)!;
          turn=bend;
          wing(bend.x,bend.z,bend.w,bend.d,7,true);
          turn=undefined;
        }
      }
      continue;
    }
    // 377508 z19, 435186-189 / 251265-267. Estimated wings within the
    // existing site envelopes. Keep the courts open down to ground level.
    if (id === 390495 || id === 384263) {
      const nursery = id === 390495;
      const blocks = nursery
        ? [[0,-19,40,12],[-14,0,12,26],[0,19,40,12]]
        : [[-41,33,34,16],[0,34,42,14],[42,33,32,16],
           [15,13,16,23],[-49,-21,16,37],[9,-32,54,15]];
      for (const [dx,dz,width,depth] of blocks) {
        const cx = x + dx, cz = z + dz;
        const cross = depth > width;
        if (cross) turn = {x:cx,z:cz,angle:Math.PI/2};
        const span = Math.max(width,depth), short = Math.min(width,depth);
        const floors = nursery || dz > 0 ? 3 : 4;
        wing(cx,cz,span,short,floors,false);
        for (let floor = 1; floor < floors; floor++)
          box(cx,cz,span+.48,short+.48,floor*3.6-.16,.22,"f3e7cf",true);
        if (!nursery && (dx === -41 || dx === 9)) {
          const row = Math.floor(span*.56/3);
          for (let i=0; i<row; i++) {
            const px = cx + (i-(row-1)/2)*3, base = floors*3.6+4.42;
            box(px,cz,3,3.4,base,.14,"f4efe6",true);
            box(px,cz,2.8,3.2,base+.14,.09,"7caac0",true);
          }
        }
        turn = undefined;
      }
      if (nursery) {
        box(x+5,z,25,23,-.08,.24,"539692");
        for (const side of [-1,1]) {
          box(x+5,z+side*9,21,.12,.16,.02,"ecebe1");
          box(x+5+side*10.5,z,.12,18,.16,.02,"ecebe1");
        }
      }
      continue;
    }
    if (/体育馆|游泳馆|仓库|车库|餐厅/.test(name)) {
      wing(x, z, w, d, /仓库|车库/.test(name) ? 1 : 3, false);
    } else if (name.startsWith("椭圆楼")) {
      put(
        new T.CylinderGeometry(1, 1, 23, 48).scale(w / 2, 1, d / 2).translate(x, 11.5, z),
        "d8c8ae",
        true,
      );
      for (let i = 0; i < 6; i++)
        put(
          new T.CylinderGeometry(1, 1, 2.5, 48)
            .scale(w / 2 + 0.15, 1, d / 2 + 0.15)
            .translate(x, 2.5 + i * 3.6, z),
          "476472",
          true,
        );
    } else if (w > 46 && d > 40) {
      const depth = 16,
        span = d - depth - 2;
      wing(x, z - d / 2 + depth / 2, w, depth, 6, false);
      for (const side of [-1, 1])
        wing(x + side * (w / 2 - 8), z + d / 2 - span / 2, 16, span, 5, true);
    } else wing(x, z, w, d, 5, false);
  }
  active = undefined;
  pad = undefined;
  streets(model,true);
  {
  // Short pedestrian links to the track and upper courts.
  for (const [x,z,w,d] of [[-990,-350,13,5],[-874,-350,16,8],[-874,-471,13,4],[-933,-252,5,15]])
    box(x,z,w,d,-.08,.22,"d8d3c7");

  // Forecourt runs diagonally from Furong to the north side of Jingfeng.
  forecourt(478,-531,10,57,-Math.PI/4);
  function forecourt(x:number,z:number,w:number,d:number,angle=0){
    put(new T.PlaneGeometry(w,d,Math.ceil(w),Math.ceil(d)).rotateX(-Math.PI/2)
      .rotateY(angle).translate(x,.105,z),"d5c7ae");
  }
  forecourt(445,-478,6,46,-Math.PI/4);
  forecourt(483,-521,23,26);
  forecourt(492,-515,6,2);
  forecourt(464,-510,15,6);
  const plaza = new T.PlaneGeometry(1,1,22,24).rotateX(-Math.PI/2);
  const vertices=plaza.attributes.position;
  for (let i=0;i<vertices.count;i++){
    const u=vertices.getX(i)+.5, v=vertices.getZ(i)+.5;
    const left=461-14*v;
    vertices.setXYZ(i,left+(489-left)*u,.095,-508+45*v);
  }
  put(plaza,"d5c7ae");
  // Red joint bands across the square; leave the colonnade unobstructed.
  for(let i=0;i<=5;i++){
    box(462+i*5,-495, .36,25,.108,.018,"ac7264");
    box(474.5,-507.5+i*5,25,.36,.108,.018,"ac7264");
  }
  box(493,-502,8,27,-.08,.18,"d5c7ae");
  box(523,-549,56,18,-.09,.22,"d9c9b6");
  box(481,-429,46,13,-.09,.22,"d9c9b6");
  box(477,-417,5,20,-.09,.22,"d9c9b6");
  }
  for (const {x,z,width,angle} of sportsCrossings) {
    const count=Math.round(width/.8);
    for(let i=0;i<count;i++){
      const offset=(i+.5)*width/count-width/2;
      box(x+offset*Math.cos(angle),z-offset*Math.sin(angle),.39,3.2,.235,.025,"f5f4e9",false,angle);
    }
  }
  const ring=(inner:number,outer:number,y:number,color:string)=>{
    put(new T.RingGeometry(inner,outer,64,5).rotateX(-Math.PI/2)
      .translate(circle.x,y,circle.z),color);
  };
  ring(6.6,18.6,.14,"d8d3c7");
  ring(circle.radius-circle.width/2,circle.radius+circle.width/2,.24,"737978");
  ring(6.45,7,.28,"b7ab96");
  ring(0,6.45,.26,"647836");
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    put(new T.IcosahedronGeometry(1.43,1).scale(1,.57,1)
      .translate(circle.x+4.8*Math.cos(a),.68,circle.z+4.8*Math.sin(a)),"568139");
  }
  // Blend the 23 cm road edge into the pool approach over four metres, starting below the triangulated terrain.
  const approach = new T.PlaneGeometry(32, 16, 64, 32).rotateX(-Math.PI/2).translate(0,0,-459);
  const vertices = approach.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const z = vertices.getZ(i);
    const profile = Math.min(.222, (-459-z)*.09-.12, .08+(z+466)*.075);
    // Slope the outer shoulders back below the original terrain.
    const shoulder = Math.max(0, Math.abs(vertices.getX(i))-8.5);
    const x=vertices.getX(i), h=elevation(x,z);
    const roadY = pathHeight(x,z,h+Math.max(-.08,profile)-shoulder*.105);
    const offset=T.MathUtils.lerp(h-.08,roadY,T.MathUtils.smoothstep(-z,451,460));
    vertices.setY(i,offset-h-Math.max(0,Math.abs(x)-13)*.2);
  }
  put(approach,"d8d3c7");
  box(0,-480,19,25,-0.08,0.23,"d8d3c7");
  // Joint lines across the main stair landing and the paved plaza.
  box(-142,-485,44,28,-.08,.21,"a29e9c");
  const stone = plazaStone();
  const slabs = ["d4d5d8","d1d2d4","d9d8d7"].map(color => new T.MeshStandardMaterial({color:"#"+color,map:stone,roughness:0.91}));
  for(let i=-5;i<=5;i++)
    for(let j=0;j<7;j++)
      box(-142+i*4,-497+j*4,3.94,3.94,.125,.035,
        slabs[(i+5+2*j)%3]);
  // z19 435202/251264: cross paths between the two planted strips.
  for(const side of [-1,1]){
    box(-142+side*41,-498,38,2,-.12,.25,"c3c4c6");
    box(-142+side*41,-489,38,4,-.12,.25,"c6c7ca");
    box(-142+side*30,-505,16,12,-.12,.25,"c6c7ca");
  }
  for (const v of [-598.6,-541.4])
    box(-60,v,22,16,-0.08,0.23,"d8d3c7");
  box(-55,-535,6,136,-0.08,0.25,"d8d3c7");
  golfRange(model);
  for (const site of sites.filter((t) => t.kind === "hall")) {
    const { x, z, w, d } = site;
    const angle = site.angle ?? 0;
    for (const [offset, width, depth, h] of [
      [5, w + 5, 3, 0.19],
      [2.5, 3, 5, 0.2],
    ])
      box(
        x + Math.sin(angle) * (d / 2 + offset),
        z + Math.cos(angle) * (d / 2 + offset),
        width,
        depth,
        -0.08,
        h,
        "d9d1bc",
        false,
        angle,
      );
  }
  phaseTwo(model);
  for(const b of crossings.slice(2))bridgeModel(model,b);
  pad = lakeLevel-.055;
  if(!model.getObjectByName("XA03_Lake")?.userData.connected)put(pondGeometry().translate(0, 0.055, 0), "51baba");
  pad = undefined;
  pad = 20.1;
  put(new T.ShapeGeometry(new T.Shape(westPool.map(([x,z])=>new T.Vector2(x,-z)))).rotateX(-Math.PI/2),"51baba");
  pad = undefined;
  baminGarden(model);
  for (const [key, { material, parts }] of batches) {
    const mesh = new T.Mesh(mergeGeometries(parts), material);
    mesh.name = key;
    if(material instanceof T.MeshStandardMaterial && material.name==="PoolBrick"){
      mesh.onBeforeRender=()=>{
        if(mesh.material===material && !material.map){
          material.map=poolBrickMap();
          material.needsUpdate=true;
        }
      };
    }
    mesh.castShadow = key.startsWith("Building");
    mesh.receiveShadow = true;
    model.add(mesh);
    for (const p of parts) p.dispose();
  }
  model.updateMatrixWorld(true);
}

// Keep visual foliage out of the traversable surface mesh.
// z19 435203–435204 / 251265–251266. Snap the three crossings to
// the rendered road axes, including the existing GLB avenue offset.
export const sportsCrossings = [
  {x:9,z:-472+255*5/298,angle:Math.atan2(298,5),width:6},
  {x:97,z:-467-45*28/88,angle:Math.atan2(88,-28),width:6},
  {x:62.5,z:-459,angle:Math.PI,width:10},
];
function nearCrossing(x:number,z:number,padding:number){
  return sportsCrossings.some(c=>{
    const dx=x-c.x,dz=z-c.z,s=Math.sin(c.angle),k=Math.cos(c.angle);
    return Math.abs(dx*s+dz*k)<1.6+padding && Math.abs(dx*k-dz*s)<c.width/2+padding;
  });
}

export function plantCampus(scene: T.Scene, avenues = roads, foliage?: T.Material) {
  let seed = 377508;
  // Mix centimetre coordinates independently of which candidates survive.
  function treeSeed(x:number,z:number){
    return (Math.imul(Math.round(x*100),73856093) ^ Math.imul(Math.round(z*100),19349663)) >>> 0;
  }
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const trees: number[][] = [];
  function tree(x: number, z: number, aerospace = false) {
    // The planted beds and plaza occupy the strip beyond the gym footprint.
    if(Math.abs(x+142)<64 && z>=-498 && z<-487)return;
    if(nearCrossing(x,z,5))return;
    if(Math.hypot(x-circle.x,z-circle.z)<20)return;
    if (!aerospace && x > -355 && z > -435 && x < 780 && z < 435) return;
    if (x > 350 && x < 438 && z > -546 && z < -463) return;
    if (
      sites.some(
        (t) =>
          Math.abs(t.x - x) < t.w / 2 + 3 && Math.abs(t.z - z) < t.d / 2 + 3 && t.name !== "八闽园",
      )
    )
      return;
    if (
      inGardenWater(x,z) || (z < -640 && onGardenPath(x,z,2)) ||
      inPond(x, z) ||
      (x + 392) ** 2 / 30 ** 2 + (z + 932) ** 2 / 49 ** 2 < 1.2
    )
      return;
    for (const { points, width } of avenues)
      for (let i = 1; i < points.length; i++) {
        const [a, b] = points[i - 1],
          [c, e] = points[i],
          u = c - a,
          v = e - b;
        const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v)));
        if (Math.hypot(x - a - u * t, z - b - v * t) < width / 2 + 2.4) {
          return;
        }
      }
    const wooded = x < -814 && x > -1140 && z > -74 && z < 445;
    if (wooded && trails.some((path) => path.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 18)))
      return;
    const height = (wooded ? 7 : 5) + treeSeed(x,z) / 4294967296 * 6;
    const sportsWalk =
      (z >= -462 && z <= -445 && Math.abs(x) < 12) ||
      (z > -504 && z < -462 && (Math.abs(x) < 10 || Math.abs(x + 142) < 25)) ||
      (x > -61 && x < -49 && z > -607 && z < -463) ||
      (x > -74 && x < -46 && (Math.abs(z + 598.6) < 10 || Math.abs(z + 541.4) < 10));
    const sportsJunction = x > -25 && x < 145 && z > -550 && z < -435;
    if (!sportsWalk && !nearCollegeRoad(x, z)) trees.push([x, z, height, aerospace ? 1 : sportsJunction ? 2 : 0]);
  }
  for (const { points, width } of avenues)
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1],
        [c, e] = points[i],
        u = c - a,
        v = e - b,
        L = Math.hypot(u, v);
      // The open causeway has shoreline vegetation, no regular avenue.
      if(points[0][0]===171 && points[0][1]===-770)continue;
      for (let j = 6; j < L; j += 12)
        for (const side of [-1, 1]) {
          const offset = side * (width / 2 + 4);
          tree(a + (j * u - offset * v) / L, b + (j * v + offset * u) / L);
        }
    }
  for (let i = 0; i < 3600; i++) {
    const x = random() * 1990 - 1210,
      z = random() * 1720 - 1250;
    if (z < -790 || x < -810 || random() < 0.18) tree(x, z);
  }
  for (let j = 0; j < 24; j++)
    for (let i = 0; i < 31; i++) {
      const x = 71 + i * 6 + 2 * Math.sin(j * 13 + i),
        z = -653 + j * 5.8 + 2 * Math.cos(i * 19 + j);
      if (x < 175 || z > -590) tree(x, z);
    }
  for (let x = -1130; x < -815; x += 8)
    for (let z = -65; z < 435; z += 8) {
      if (elevation(x, z) > 32 && random() < 0.82) tree(x + random() * 7, z + random() * 7);
    }
  for (let i = 0; i < 350; i++) {
    tree(185 + random() * 254, -704 + random() * 226);
    tree(-236 + random() * 190, -651 + random() * 165);
  }
  for (const [x,z] of gardenTrees()) tree(x,z);
  // Official z19 435200–435203 / 251265–251267, north and east
  // of Aerospace. Leave the south frontage and east avenue clear.
  for(let i=0;i<23;i++) for(let j=0;j<23;j++){
    const x=-167+8*i+2.2*Math.sin(13*i+7*j);
    const z=-427+8*j+2.2*Math.cos(11*j-3*i);
    if(z>-333 && x<-32) continue;
    if(Math.abs(x+53)<6 || Math.abs(z+355)<5) continue;
    if(treeSeed(x,z)%10<3) continue;
    tree(x,z,true);
  }
  // z19 435201–435203 / 251265–251267: irregular groups west of
  // the avenue. Keep sight lines open at the Student Plaza junction.
  for (let j=0;j<26;j++) {
    const z=-426+8*j;
    for (let i=0;i<6;i++) {
      const x=17+7*i+1.6*Math.sin(3*i+11*j);
      const v=z+1.8*Math.cos(i*13+j);
      if(Math.abs(v+355)<6 || Math.abs(v+290)<7) continue;
      if(Math.hypot(x-26,v+393)<16 || Math.hypot(x-39,v+262)<11) continue;
      if(i!==5 && treeSeed(x,v)%10<3) continue;
      tree(x,v,true);
    }
  }
  for(let j=0;j<3;j++) for(let i=0;i<6;i++){
    const x=-26+7*i+1.5*Math.cos(j+9*i);
    const z=-243+8*j+1.4*Math.sin(2*i+7*j);
    if(treeSeed(x,z)%5) tree(x,z,true);
  }
  const trunks = new T.InstancedMesh(
    new T.CylinderGeometry(0.13, 0.28, 1, 6),
    new T.MeshStandardMaterial({ color: 0x76533a }),
    trees.length,
  );
  const groveTrees = foliage ? trees.filter(t => t[3]) : [];
  let crownIndex=0;
  const crowns = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshStandardMaterial({ roughness: 1 }),
    (trees.length-groveTrees.length) * 3,
  );
  const obj = new T.Object3D();
  trees.forEach(([x, z, h, leafy], i) => {
    // Isolate canopy colours from additions elsewhere on campus.
    seed = treeSeed(x,z);
    const ground = elevation(x, z);
    obj.position.set(x, ground + h * 0.32 - 0.1, z);
    obj.scale.set(1, h * 0.65, 1);
    obj.rotation.set(0, 0, 0);
    obj.updateMatrix();
    trunks.setMatrixAt(i, obj.matrix);
    if(leafy && foliage) return;
    const spread = 0.17;
    for (let j = 0; j < 3; j++) {
      obj.position.set(
        x + Math.sin(j * 2.1) * h * spread,
        ground + h * (0.65 + 0.08 * j),
        z + Math.cos(j * 2.1) * h * spread,
      );
      obj.rotation.y = random() * 6;
      const radius = h * (leafy ? 0.39 : 0.23);
      obj.scale.set(radius, h * (leafy ? 0.32 : 0.27), radius);
      obj.updateMatrix();
      crowns.setMatrixAt(crownIndex, obj.matrix);
      crowns.setColorAt(
        crownIndex++,
        leafy
          ? new T.Color().setHSL(0.24 + random() * 0.075, 0.53 + random() * 0.19, 0.038 + random() * 0.055)
          : new T.Color().setHSL(0.22 + random() * 0.13, 0.35 + random() * 0.2, 0.16 + random() * 0.14),
      );
    }
  });
  scene.add(trunks, crowns);
  if (foliage) {

    if (!groveTrees.length) return;
    const leaves = new T.InstancedMesh(new T.PlaneGeometry(), foliage, groveTrees.length*4);
    leaves.name = "SportsGroveFoliage";
    const branches=new T.InstancedMesh(new T.CylinderGeometry(.032,.1,1,6),trunks.material,groveTrees.length*3);
    branches.name="SportsGroveBranches";
    const up=new T.Vector3(0,1,0),axis=new T.Vector3();
    groveTrees.forEach(([x,z,h],i)=>{
      const yaw = treeSeed(x,z) / 4294967296 * Math.PI;
      const base = elevation(x,z);
      for(let j=0;j<3;j++){
        const a=yaw*2+j*2.094;
        const rise=h*(.24+.03*j);
        axis.set(Math.sin(a)*h*.21,rise,Math.cos(a)*h*.21);
        obj.position.set(x+axis.x/2,base+h*(.40+.035*j)+rise/2,z+axis.z/2);
        obj.scale.set(1,axis.length(),1);
        obj.quaternion.setFromUnitVectors(up,axis.normalize());
        obj.updateMatrix();
        branches.setMatrixAt(i*3+j,obj.matrix);
      }
      for(let j=0;j<4;j++){
        obj.position.set(x,base+h*(j===3 ? .96 : .72),z);
        obj.rotation.set(j===3 ? -Math.PI/2 : .18, yaw+j*Math.PI/3, 0, "YXZ");
        obj.scale.set(h*1.48,h*(j===3 ? 1.42 : 1.12),1);
        obj.updateMatrix();
        leaves.setMatrixAt(i*4+j,obj.matrix);
        const shade=.62+.19*Math.sin(yaw*7+j);
        leaves.setColorAt(i*4+j,new T.Color(shade,shade,shade*.85));
      }
    });
    leaves.castShadow=true;
    branches.castShadow=true;
    scene.add(leaves,branches);
  }
}







