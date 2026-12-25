import {BoxGeometry,Group,Mesh,MeshStandardMaterial,type Object3D} from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

// Estimated closed vestibule. Local metres match the Sculta portal GLB.
export function diningPortal(){
  const group=new Group();
  group.name="SiyuanVestibule";
  const stone:BoxGeometry[]=[],metal:BoxGeometry[]=[],panes:BoxGeometry[]=[];
  function box(parts:BoxGeometry[],x:number,y:number,z:number,w:number,h:number,d:number){
    parts.push(new BoxGeometry(w,h,d).translate(x,y+h/2,z));
  }
  for(const side of [-1,1]){
    box(stone,side*4.5,0,33.9,.62,5.16,1.32);
    box(stone,side*4.5,4.88,33.9,.84,.28,1.5);
    box(stone,side*4.5,0,33.9,.83,.46,1.5);
    box(stone,side*4.13,0,33.81,.2,4.1,1.16);
    for(const offset of [-.12,.12])
      box(metal,side*2+offset,1.01,34.37,.035,.82,.09);
  }
  box(metal,0,0,34.12,8.28,4.13,.16);
  for(let i=0;i<8;i++){
    const x=i-3.5;
    box(panes,x,.17,34.22,.92,2.65,.085);
    box(panes,x,2.97,34.22,.92,1,.085);
    box(metal,x,.71,34.27,.96,.085,.04);
  }
  box(stone,0,4.1,34.06,8.95,.26,1.15);
  for(const [parts,color,roughness,metalness] of [
    [stone,0xe3d6c0,.82,0],[metal,0x514c46,.36,.48],[panes,0x426377,.19,.16]
  ] as const){
    const mesh=new Mesh(mergeGeometries(parts),new MeshStandardMaterial({color,roughness,metalness}));
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  }
  return group;
}

export function fitDiningScreen(part:Object3D){
  // The screen was authored on 25 x 33 m radii. The separate entrance
  // already meets the southern edge and must retain its original scale.
  const screen=part.getObjectByName("xa_dining_screen");
  if(!screen)throw new Error("Missing Siyuan upper screen");
  screen.scale.set(26.45/25,1,34.45/33);
}
