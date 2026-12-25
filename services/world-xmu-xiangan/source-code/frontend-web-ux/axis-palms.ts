import { libraryBeds, stairPalmOffset, stairPalmZ } from "./obstacles";
import * as T from "three";
import { elevation } from "./elevation";

export function libraryPalms(library: T.Object3D) {
  const rows = libraryBeds.map(({x,z}, i) => ({
    x, z, y: (28 - Math.floor((z - 1.3 - 47) / .51)) * .15415 + .34,
    h: 6.7 + .45 * Math.cos(i * 4),
  }));
  const group = palmOverview(rows, "DewangStairPalms", true);
  group.position.copy(library.position);
  group.rotation.copy(library.rotation);
  for (const [width, depth, height, offset, color] of [
    [2.36, 2.64, 1.4, -.74, 0x9c6651],
    [2.46, 2.74, .12, -.06, 0xc29879],
    [2.14, 2.42, .08, .01, 0x607632],
  ]) {
    const beds = new T.InstancedMesh(new T.BoxGeometry(width, height, depth),
      new T.MeshStandardMaterial({color}), rows.length);
    rows.forEach(({x,y,z}, i) => beds.setMatrixAt(i, new T.Matrix4().makeTranslation(x,y+offset,z)));
    beds.castShadow = beds.receiveShadow = true;
    group.add(beds);
  }
  return group;
}

export const palmRows = [-1,1].map(side => {
  const rows = [336,327,318,300,289,276,265,225,211,...stairPalmZ];
  const palms=rows.map((z,i)=>{
    const x = z<200 ? -67+side*stairPalmOffset :
      -50+Math.min(z-301,0)*.14+side*(z>330?13.5:z>322?19.5:z>312?23.75:14.4);
    return {x,z,y:elevation(x,z)+.32,h:7.2+.9*Math.sin(i*7.7+side)};
  });
  // Match studyPlaza's nine hedge segments on each side of the fountains.
  const a=Math.atan(.105);
  for(let i=0;i<9;i++){
    const u=side*52*.76, v=(28-i*8)*.74;
    const x=-50+.105*(231-310)+u*Math.cos(a)+v*Math.sin(a);
    const z=231-u*Math.sin(a)+v*Math.cos(a);
    palms.push({x,z,y:elevation(-50,310)+.36,h:9+.7*Math.sin(i*4.5+side)});
  }
  return palms;
});

// Low-poly fronds share the near model's crown centres, including both flights.
export function palmOverview(rows = palmRows.flat(), name = "SouthAxisPalmOverview", detailed=false){
  const trunks=new T.InstancedMesh(new T.CylinderGeometry(.16,.26,1,6),
    new T.MeshStandardMaterial({color:0x94765c}),rows.length);
  const blade=new T.BufferGeometry();
  blade.setAttribute("position",new T.Float32BufferAttribute([
    0,0,0, 1.7,.5,-.58, 1.7,.8,0, 1.7,.5,.58, 3.5,-.53,0,
  ],3));
  blade.setIndex([0,2,1,0,3,2,1,2,4,2,3,4]);
  blade.computeVertexNormals();
  const leaves=new T.InstancedMesh(detailed ? featherFrond() : blade,new T.MeshStandardMaterial({
    color:0xffffff,side:T.DoubleSide,roughness:.85
  }),rows.length*14);
  const o=new T.Object3D();
  rows.forEach(({x,y,z,h},i)=>{
    o.position.set(x,y+h/2,z);
    o.rotation.set(0,0,0);
    o.scale.set(1,h,1);
    o.updateMatrix();
    trunks.setMatrixAt(i,o.matrix);
    o.position.y=y+h;
    for(let j=0;j<14;j++){
      o.rotation.set(0,j*2.4+i,(j%4)*.2-.2,"YXZ");
      o.scale.setScalar(.94+.13*Math.sin(i+j));
      o.updateMatrix();
      leaves.setMatrixAt(i*14+j,o.matrix);
      leaves.setColorAt(i*14+j,new T.Color().setHSL(.23,.55,.20+.04*(j%3)));
    }
  });
  const group=new T.Group();
  group.name=name;
  group.add(trunks,leaves);
  return group;
}


// One shared curved frond for the stage palms. Leaflets droop below
// the rachis and taper toward the end of the blade.
function featherFrond() {
  const points:number[]=[], indices:number[]=[];
  function patch(a:number[],b:number[],c:number[],d:number[]){
    const i=points.length/3;
    points.push(...a,...b,...c,...d);
    indices.push(i,i+1,i+2,i+2,i+1,i+3);
  }
  const spine=(t:number,z=0)=>[3.5*t,3.3*t-3.83*t*t,z];
  for(let i=0;i<22;i++){
    const t=i/22, next=(i+1)/22;
    patch(spine(t,-.026),spine(t,.026),spine(next,-.026),spine(next,.026));
    if(i<2)continue;
    const width=.61*Math.sin(Math.PI*t)**.65;
    for(const side of [-1,1]){
      const [x,y]=spine(t);
      patch(spine(t),spine(t+.044),[x+.57*width,y-.59*width,side*width],
        [x+.72*width,y-.62*width,side*width]);
    }
  }
  const leaf=new T.BufferGeometry();
  leaf.setAttribute("position",new T.Float32BufferAttribute(points,3));
  leaf.setIndex(indices);
  leaf.computeVertexNormals();
  return leaf;
}

