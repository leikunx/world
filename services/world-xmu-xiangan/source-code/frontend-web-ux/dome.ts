import * as T from "three";
import data from "../../models/dewang-atrium.json";

// Fit the Sculta lantern to the existing atrium opening without stretching its rise.
export function dome(base:number, inside=false){
 const root=new T.Group();
 root.name="DewangAtrium";
 root.position.y=base;
 const ring=new T.Group();
 ring.position.y=-38.66;
 ring.scale.set(14.45/15.64,1,14.45/13.59);
 root.add(ring);
 const glass=new T.MeshStandardMaterial({color:inside?0x8992b6:0x81b6d0,roughness:.24,side:T.DoubleSide,emissive:inside?0x94a9dc:0x162732});
 const metal=new T.MeshStandardMaterial({color:0x635c54,roughness:.53,side:T.DoubleSide});
 data.shapes.forEach(({p,i},shape)=>{
   const geometry=new T.BufferGeometry();
   geometry.setAttribute("position",new T.Float32BufferAttribute(p,3));
   geometry.setIndex(i);
   geometry.computeVertexNormals();
   for(const transparent of [true,false]){
     const parts=data.parts.filter(t=>t.shape===shape&&t.glass===transparent);
     if(!parts.length)continue;
     const mesh=new T.InstancedMesh(geometry,transparent?glass:metal,parts.length);
     parts.forEach((part,j)=>mesh.setMatrixAt(j,new T.Matrix4().fromArray(part.matrix)));
     mesh.userData.visualProxy=true;
     mesh.receiveShadow=!inside;
     ring.add(mesh);
   }
 });
 return root;
}
