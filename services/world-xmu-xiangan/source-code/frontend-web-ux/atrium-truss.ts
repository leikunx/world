import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Official campus gallery, second photograph. Dimensions remain estimates.
export function atriumTruss(height: number) {
  const group = new T.Group();
  group.name = "AtriumInnerTruss";
  group.position.y = height;
  const steel = new T.MeshStandardMaterial({color:0x392f2b, roughness:.48});
  const parts: T.BufferGeometry[] = [];
  const up = new T.Vector3(0,1,0);
  const joint = (radius:number, angle:number, y:number) =>
    new T.Vector3(radius*Math.cos(angle), y, radius*Math.sin(angle));
  function bar(a:T.Vector3,b:T.Vector3,r:number) {
    const mid = a.clone().lerp(b,.5);
    const tube = new T.CylinderGeometry(r,r,a.distanceTo(b),6,1,true);
    tube.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize()));
    tube.translate(mid.x,mid.y,mid.z);
    parts.push(tube);
  }
  const step = Math.PI/12;
  for(let i=0;i<24;i++){
    const a=(i+.5)*step;
    const foot=joint(13.98,a,-.08);
    const hub=joint(1.25,a,.36);
    for(const side of [-1,1]){
      const elbow=joint(8.8,a+side*step,.55);
      bar(foot,elbow,.046);
      bar(elbow,joint(1.25,a+side*step*4,.36),.055);
    }
    bar(hub,joint(1.25,a+step,.36),.095);
    if(i%4===0)bar(hub,joint(.28,a,-4.3),.081);
  }
  const lattice=new T.Mesh(mergeGeometries(parts),steel);
  parts.forEach(p=>p.dispose());
  group.add(lattice);
  const reveal=new T.Mesh(new T.RingGeometry(13.86,15.45,96).rotateX(Math.PI/2),
    new T.MeshStandardMaterial({color:0xc2a48e,side:T.DoubleSide}));
  reveal.position.y=-.12;
  group.add(reveal);
  const pendant=new T.Mesh(new T.SphereGeometry(.32,16,12),
    new T.MeshStandardMaterial({color:0xe3c590,emissive:0x735027}));
  pendant.position.y=-4.32;
  group.add(pendant);
  return group;
}
