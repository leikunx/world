import {coverTrees,reserved} from "./land-cover";
import {onStreet} from "./streets";
﻿import {palmOverview} from "./axis-palms";
import { squareFootprint } from "./dewang-square";
import * as T from "three";
import { drape, nearCollegeRoad } from "./terrain";
import { elevation } from "./elevation";
import { bankTrees } from "./lakeside";

// Crossed leaf clusters keep individual silhouettes readable at walking height.
export function grove(scene: T.Scene, model: T.Group) {
  let seed = 377508;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const {trees,palms} = splitStagePalms(collectGroveTrees(model, rnd));
  if (palms.length) scene.add(palmOverview(palms,"MusicLawnPalms",true));
  const edge = new T.MeshStandardMaterial({ color: 0x325331, roughness: 1 });
  for (const [x, z, w, d] of [
    [-210, -1800, 3800, 1010],
    [-210, 1030, 3800, 1010],
    [-1677.5, -385, 865, 1820],
    [1257.5, -385, 865, 1820],
  ]) {
    const geo = drape(
      new T.PlaneGeometry(w, d, Math.ceil(w / 15), Math.ceil(d / 15))
        .rotateX(-Math.PI / 2)
        .translate(x, -0.17, z),
    );
    const floor = new T.Mesh(geo, edge);
    floor.receiveShadow = true;
    scene.add(floor);
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  for (let i = 0; i < 180; i++) {
    const angle = rnd() * Math.PI * 2,
      r = Math.sqrt(rnd()) * 191;
    const x = 256 + Math.cos(angle) * r,
      y = 256 + Math.sin(angle) * r;
    for (let n = 0; n < 160; n++) {
      const a = rnd() * Math.PI * 2,
        b = Math.sqrt(rnd()) * 52;
      ctx.fillStyle =
        "hsl(" +
        (86 + rnd() * 33) +
        ", " +
        (28 + rnd() * 42) +
        "%, " +
        (14 + 22 * rnd() + (480 - y) * 0.034 - Math.sin(a) * 7) +
        "%)";
      ctx.beginPath();
      ctx.ellipse(
        x + Math.cos(a) * b,
        y + Math.sin(a) * b,
        2 + rnd() * 4,
        1 + rnd() * 3,
        a,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;

  const leaves = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, alphaTest: 0.47 }),
    trees.length * 3,
  );
  const trunks = new T.InstancedMesh(
    new T.CylinderGeometry(0.13, 0.24, 1, 6),
    new T.MeshStandardMaterial({ color: 0x625041 }),
    trees.length,
  );
  const o = new T.Object3D();
  trees.forEach(([x, z, h, ground], i) => {
    const base = ground ?? elevation(x, z);
    o.position.set(x, base + h * 0.32 - 0.1, z);
    o.rotation.set(0, 0, 0);
    o.scale.set(1, h * 0.66, 1);
    o.updateMatrix();
    trunks.setMatrixAt(i, o.matrix);
    const yaw = rnd() * Math.PI,
      shade = 0.48 + rnd() * 0.5;
    for (let j = 0; j < 3; j++) {
      o.position.set(x, base + h * 0.68, z);
      o.rotation.set(j === 2 ? -1.04 : 0, yaw + (j * Math.PI) / 2, 0, "YXZ");
      o.scale.set(h * 0.88, h * 0.84, 1);
      o.updateMatrix();
      leaves.setMatrixAt(3 * i + j, o.matrix);
      leaves.setColorAt(3 * i + j, new T.Color(shade, shade, shade * 0.87));
    }
  });
  leaves.castShadow = true;
  trunks.castShadow = true;
  scene.add(leaves, trunks);
  return leaves.material;
}

export function coreTrees() {
  let seed = 377508;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const trees:number[][]=[];
  for (let i = 0; i < 620; i++) {
    const x = -320 + rnd() * 554,
      z = 222 + rnd() * 68;
    if (Math.abs(x + 50) > 69 && Math.abs(z - 249) > 10) trees.push([x, z, 6 + rnd() * 8]);
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 14; i++)
      {
        const z=181+i*9, height=9+rnd()*4;
        if(z<195 || z>260) trees.push([-50+(z-310)*.105+side*45,z,height]);
      }
  for (const x of [464, 564])
    for (const z of [
      -394, -382, -370, -358, -346, -334, -322, -310, -262, -250, -238, -226, -214, -202, -190,
      -178,
    ])
      trees.push([x, z, 8 + Math.sin(z)]);
  trees.push(...bankTrees());
  // Plant the strips between classroom entrances and the north-south roads.
  for (let i = 0; i < 12; i++) {
    const z = 23 + i * 10;
    for (const x of [14, 110 - z * 0.094, 138 - z * 0.094, 225 - z * 0.086]) {
      if (Math.abs(z - 85) > 9) trees.push([x, z, 7 + rnd() * 3]);
    }
  }
  for (const x of [-117, -100, -38, -20])
    for (const z of [151, 154]) if (!nearCollegeRoad(x, z)) trees.push([x, z, 6 + rnd() * 2]);
  return trees.filter(([x, z]) => !nearCollegeRoad(x, z));
}

// XA02 z19, x435195–435198 y251266–251269. Preserve the lake plaza
// and the central approaches. Locations within the green belts are estimates.
export function libraryTrees() {
  const rows:number[][]=[];
  function plant(x:number,z:number,h:number){
    if (!nearCollegeRoad(x,z) && !squareFootprint(x,z)) rows.push([x,z,h]);
  }
  for (let i=0;i<15;i++) {
    const x=-131+i*7.3;
    const drift=Math.sin(i*7.31);
    if(x<-106 || x>-51) {
      plant(x,9+drift*1.7,8+drift);
      plant(x+2,18+drift,10-drift);
    }
  }
  for (let i=0;i<14;i++) {
    const z=33+i*7.8, wave=Math.sin(i*4.17);
    if(Math.abs(z-89)>8) {
      plant(-138+(z-89)*.075+wave,z,8.7+wave);
      plant(-14+(z-89)*.075,z,6.8-wave);
    }
  }
  return rows;
}


// XA03 z19 block 435200/251265. Estimated flanking groves, leaving
// the central viewing lawn and both curved crosswalks unobstructed.
export function stageTrees(stage: T.Object3D, existing: number[][]) {
  const result: number[][] = [];
  const lawn = stage.userData.lawnHeight;
  if (!lawn) return result;
  const nearby = existing.filter(([x,z]) => Math.abs(x-stage.position.x)<45 && Math.abs(z-stage.position.z+45)<28);
  for (const side of [-1, 1]) {
    for (const [u,d,h] of [
      [28,24,8],[36,27,10],[21,31,8],[30,34,11],[39,35,8],
      [24,39,7],[39,48,9],[31,52,10],[22,54,8],[38,57,11],
      [27,61,9],[19,64,7],[36,65,8]
    ]) {
      const dx = u*side, depth = d + (side<0 ? 1 : 0);
      const x = stage.position.x+dx, z = stage.position.z-depth;
      if (nearby.some(([a,b])=>(x-a)**2+(z-b)**2<25)) continue;
      result.push([x,z,h,stage.position.y+lawn(dx,depth)+.015]);
    }
  }
  return result;
}


export function collectGroveTrees(model:T.Group, rnd:()=>number) {
  const trees:number[][]=[];
  model.traverse((mesh: T.Mesh) => {
    if (
      mesh.isMesh &&
      /^Roads/.test(mesh.name) &&
      !Array.isArray(mesh.material) &&
      mesh.material.name === "73583e"
    ) {
      // Instanced trunks and crowns are generated as pairs below.
      mesh.visible = false;
      mesh.userData.visualProxy = true;
      return;
    }
    if (
      !mesh.isMesh ||
      Array.isArray(mesh.material) ||
      !["679751", "407b63", "91b55b", "347361"].includes(mesh.material.name)
    )
      return;
    const p = mesh.geometry.attributes.position,
      seen = new Set<string>();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        h = p.getY(i) + mesh.position.y - elevation(x, z);
      if (h < 9 || nearCollegeRoad(x, z)) continue;
      const key = Math.round(x) + "," + Math.round(z);
      if (seen.has(key)) continue;
      seen.add(key);
      trees.push([x, z, h]);
    }
    mesh.visible = false;
    mesh.userData.visualProxy = true;
  });
  for (let i = 0; i < 18500; i++) {
    const x = rnd() * 2900 - 1660,
      z = rnd() * 2420 - 1560;
    if (x < -1140 || (z < -825 && x < -460) || z < -1238 || z > 520 || x > 830)
      trees.push([x, z, 10 + 13 * rnd()]);
  }
  trees.push(...coreTrees());
  for (let i = trees.length - 1; i >= 0; i--) {
    const [x, z] = trees[i];
    if (squareFootprint(x,z) || Math.hypot(x-151,z+173)<24 || reserved(x,z) || onStreet(x,z,1)) trees.splice(i,1);
  }
  const lake=model.getObjectByName("XA03_Lake") as T.Mesh;
  const waterRay=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  const wet=(x:number,z:number)=>{
    waterRay.ray.origin.set(x,100,z);
    return lake && waterRay.intersectObject(lake,false).length>0;
  };
  trees.push(...coverTrees().filter(([x,z])=>!(x>-250&&x<335&&z<0&&wet(x,z))));
  trees.push(...libraryTrees());
  const stage = model.getObjectByName("MusicStage");
  if (stage) trees.push(...stageTrees(stage, trees));
  return trees;
}


// XQFG-2: the lower flanks have slender palms below the broadleaf canopy.
// Stage entries carry the modelled lawn surface as a fourth component.
export function splitStagePalms(all:number[][]) {
  const palms: {x:number;y:number;z:number;h:number}[]=[];
  const trees=all.filter(([x,z,h,y])=>{
    if(y === undefined || z < -213 || z > -193 || Math.abs(x-151)>48) return true;
    palms.push({x,y,z,h});
    return false;
  });
  return {trees,palms};
}


