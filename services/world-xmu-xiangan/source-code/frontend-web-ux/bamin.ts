import {poolLevel} from "./waterways";
import { lingyunFork, entranceYaw, apron } from "./bamin-layout";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { elevation } from "./elevation";

import {
  entrance,
  walks,
  shores,
  inGardenWater,
  onGardenPath,
  waterLevels,
  type Point,
} from "./bamin-layout";
export { entrance, walks, shores, inGardenWater, onGardenPath } from "./bamin-layout";
// Tree belts traced from canopy clusters. The meadow inside the loop stays open.
const belts: Point[][] = [
  [
    [-111, -1218],
    [-107, -1175],
    [-97, -1145],
  ],
  [
    [-86, -1000],
    [-58, -1005],
    [-38, -1025],
    [-20, -1076],
  ],
  [
    [-109, -1054],
    [-98, -1036],
    [-75, -1048],
  ],
  [
    [-17, -1024],
    [18, -1039],
    [35, -1012],
  ],
  [
    [-38, -1187],
    [1, -1196],
    [38, -1186],
  ],
  [
    [8, -1154],
    [23, -1133],
    [50, -1137],
  ],
  [
    [120, -1206],
    [128, -1160],
    [146, -1124],
  ],
  [
    [-59, -949],
    [-31, -928],
    [5, -915],
    [18, -941],
  ],
  [
    [-44, -922],
    [-38, -887],
    [-45, -864],
    [-62, -832],
  ],
  [
    [-72, -803],
    [-81, -823],
    [-79, -868],
  ],
  [
    [-18, -793],
    [2, -785],
    [38, -765],
    [58, -745],
  ],
  [
    [74, -818],
    [65, -868],
    [69, -904],
    [79, -940],
  ],
  [
    [153, -1020],
    [158, -1070],
    [150, -1116],
  ],
  [
    [-121, -1120],
    [-107, -1160],
    [-65, -1166],
  ],
  [
    [-19, -845],
    [15, -847],
    [14, -873],
    [52, -901],
  ],
  [
    [-65, -810],
    [-75, -772],
    [-70, -740],
    [-45, -706],
  ],
  [
    [85, -1022],
    [73, -1044],
    [83, -1079],
  ],

  [
    [-135, -1191],
    [-113, -1215],
    [-81, -1221],
    [-45, -1213],
  ],
  [
    [-105, -1166],
    [-84, -1177],
    [-66, -1182],
  ],
  [
    [-117, -1120],
    [-104, -1141],
    [-82, -1152],
  ],
  [
    [-35, -1216],
    [4, -1204],
    [48, -1218],
    [100, -1220],
    [136, -1206],
  ],
  [
    [49, -1186],
    [65, -1173],
    [87, -1195],
  ],
  [
    [113, -1170],
    [142, -1169],
    [137, -1123],
    [145, -1073],
    [139, -1028],
  ],
  [
    [-55, -1129],
    [-32, -1144],
    [6, -1129],
    [42, -1110],
    [77, -1135],
    [104, -1100],
  ],
  [
    [-119, -1081],
    [-96, -1088],
    [-83, -1049],
  ],
  [
    [-66, -1032],
    [-36, -1062],
    [-4, -1087],
    [14, -1067],
    [21, -1028],
  ],
  [
    [-45, -1010],
    [-16, -1009],
    [9, -997],
    [30, -1004],
  ],
  [
    [49, -1087],
    [81, -1101],
    [74, -1067],
    [63, -1021],
    [82, -1013],
  ],
  [
    [-55, -966],
    [-13, -953],
    [20, -960],
    [46, -938],
    [70, -930],
  ],
  [
    [14, -921],
    [39, -929],
    [58, -919],
    [32, -890],
    [45, -865],
    [22, -862],
  ],
  [
    [6, -880],
    [2, -847],
    [-13, -818],
    [-34, -786],
    [-4, -779],
  ],
  [
    [11, -812],
    [38, -820],
    [54, -798],
    [31, -769],
    [55, -751],
  ],
  [
    [103, -967],
    [137, -996],
    [151, -1008],
  ],
  [
    [88, -806],
    [120, -793],
    [151, -779],
  ],
  [
    [-102, -760],
    [-95, -717],
    [-57, -708],
    [-21, -695],
    [15, -676],
  ],
  [
    [-107, -931],
    [-98, -890],
    [-102, -841],
    [-107, -786],
  ],
];
export function gardenTrees() {
  const trees: number[][] = [];
  let seed = 384276;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const belt of belts)
    for (let i = 1; i < belt.length; i++) {
      const [a, b] = belt[i - 1],
        [c, d] = belt[i];
      const n = Math.ceil(Math.hypot(c - a, d - b) / 5);
      for (let j = 0; j < n; j++)
        for (const side of [-2, -1, 0, 1, 2]) {
          const x = a + ((c - a) * j) / n + rand() * 20 - 10,
            z = b + ((d - b) * j) / n + side * 5 + rand() * 7 - 3.5;
          if (
            (x < -110 && z > -965 && z < -700) ||
            inGardenWater(x, z) ||
            onGardenPath(x, z, 2.8) ||
            Math.hypot(x - entrance[0], z - entrance[1]) < 10
          )
            continue;
          if (trees.some(([u, v]) => Math.hypot(x - u, z - v) < 4.8)) continue;
          trees.push([x, z, 7 + rand() * 7]);
        }
    }
  // East causeway: the z19 mosaic shows dense vegetation around both
  // outer banks, leaving the two straight edges facing the road open.
  for (const index of [1,2]) {
    const line=shores[index];
    for(let i=0;i<line.length;i++){
      const [x,z]=line[i], [u,v]=line[(i+1)%line.length];
      const n=Math.ceil(Math.hypot(u-x,v-z)/4);
      for(let j=0;j<n;j++){
        for(let k=0;k<4;k++){
          const a=x+(u-x)*j/n+rand()*22-11;
          const b=z+(v-z)*j/n+rand()*22-11;
          if(Math.abs(a-173)<12 || b>-785 || inGardenWater(a,b) || onGardenPath(a,b,3))continue;
          if(trees.some(([tx,tz])=>Math.hypot(tx-a,tz-b)<4.8))continue;
          trees.push([a,b,7+rand()*5]);
        }
      }
    }
  }
  return trees;
}

export function baminGarden(model: T.Group) {
  const root = new T.Group();
  root.name = "BaminGarden";
  model.add(root);
  function add(g: T.BufferGeometry, color: string, name: string, parent: T.Group = root) {
    const m = new T.Mesh(
      g,
      new T.MeshStandardMaterial({ name: color, color: "#" + color, side: T.DoubleSide }),
    );
    m.name = name;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  for (const [i, points] of shores.entries()) {
    const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
    const g = new T.ShapeGeometry(shape)
      .rotateX(-Math.PI / 2)
      .translate(0, poolLevel(i), 0);
    const pool=add(g, "51baba", "BaminWater" + i);
    if(i===0 && model.getObjectByName("XA03_Lake")?.userData.connected) pool.removeFromParent();
  }
  // Subdivide before sampling the elevation grid, including long ramps.
  const paths: T.BufferGeometry[] = [];
  for (const [index, path] of walks.entries()) {
    const width = index === 6 ? 7.2 : index === 3 ? 4.4 : 3.8;
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1],
        [x, z] = path[i],
        len = Math.hypot(x - a, z - b);
      const g = new T.BoxGeometry(width, 0.17, len + 0.5, 4, 1, Math.ceil(len))
        .rotateY(Math.atan2(x - a, z - b))
        .translate((a + x) / 2, 0.07 + index * 0.003, (b + z) / 2);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k), z = p.getZ(k), ground = elevation(x,z);
        p.setY(k, Math.min(ground + .36, ground+p.getY(k)));
      }
      g.computeVertexNormals();
      paths.push(g);
    }
  }
  // Round the outside of bends and close the triangular gaps at junctions.
  for (const [index, path] of walks.entries()) {
    const radius = index === 6 ? 3.6 : index === 3 ? 2.2 : 1.9;
    for (const [x, z] of path.slice(1, -1)) {
      const turn = new T.CylinderGeometry(radius, radius, 0.16, 16).translate(
        x,
        0.067 + 0.003 * index,
        z,
      );
      const p = turn.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k), z = p.getZ(k), ground = elevation(x,z);
        p.setY(k, Math.min(ground + .36, ground+p.getY(k)));
      }
      turn.computeVertexNormals();
      paths.push(turn);
    }
  }
  add(mergeGeometries(paths), "d8cfbc", "BaminWalks");
  const forecourt = new T.BoxGeometry(23, 0.23, 8, 23, 1, 8).translate(
    entrance[0] - 2,
    0.015,
    lingyunFork[1],
  );
  const fp = forecourt.attributes.position;
  for (let i = 0; i < fp.count; i++) fp.setY(i, fp.getY(i) + elevation(fp.getX(i), fp.getZ(i)));
  forecourt.computeVertexNormals();
  add(forecourt, "d7cebb", "BaminForecourt");
  const sign = new T.Group();
  sign.name = "BaminEntrance";
  root.add(sign);
  sign.position.set(entrance[0], elevation(...entrance), entrance[1]);
  sign.rotation.y = entranceYaw;
  // XQFG-4 left edge. Spacing inferred from perspective, dimensions estimated.
  const iron:T.BufferGeometry[]=[],panes:T.BufferGeometry[]=[];
  for(const [x,z] of [[-8.7,0],[-15,-5],[-21,-9]]){
    const world=new T.Vector3(x,0,z).applyQuaternion(sign.quaternion).add(sign.position);
    const y=elevation(world.x,world.z)-sign.position.y;
    function section(top:number,bottom:number,base:number,height:number,sides=8){
      return new T.CylinderGeometry(top,bottom,height,sides).translate(x,y+base+height/2,z);
    }
    iron.push(section(.068,.095,-.06,.57),section(.046,.064,.51,2.27),
      section(.097,.074,2.77,.06),section(.145,.072,2.83,.09,6),
      section(.263,.277,3.32,.034,6),section(.086,.255,3.354,.115,6),
      section(.014,.056,3.469,.07));
    panes.push(section(.217,.127,2.92,.4,6));
    for(let j=0;j<6;j++){
      const angle=j*Math.PI/3;
      iron.push(new T.CylinderGeometry(.012,.012,.415,5).rotateX(.221)
        .translate(0,0,.174).rotateY(angle).translate(x,y+3.12,z));
    }
  }
  const lamps=add(mergeGeometries(iron),"363d41","BaminLampFrames",sign);
  lamps.castShadow=true;
  lamps.material.metalness=.38;
  lamps.material.roughness=.54;
  const glass=add(mergeGeometries(panes),"d2d2bd","BaminLampGlass",sign);
  glass.material.roughness=.33;
  glass.userData.visualProxy=true;
  // Keep the junction paving and connect it to the angled approach in XQFG-4.
  function paving(width:number,depth:number,forward:number,top:number){
    const geo=new T.BoxGeometry(width,.24,depth,Math.ceil(width*2),1,Math.ceil(depth*2))
      .translate(0,top-.12,forward).rotateY(entranceYaw).translate(entrance[0],0,entrance[1]);
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++)pos.setY(i,pos.getY(i)+elevation(pos.getX(i),pos.getZ(i)));
    geo.computeVertexNormals();
    return geo;
  }
  add(paving(apron.halfWidth*2,apron.far-apron.near,(apron.far+apron.near)/2,.105),
    "aaa59e","BaminApproach");
  add(paving(13.4,.21,apron.near,.205),"c3b8a5","BaminCurb");
  function slab(points: Point[], depth: number, z: number, name: string) {
    const shape=new T.Shape();
    shape.moveTo(...points[0]);
    if(name==="BaminStone"){
      shape.bezierCurveTo(-1.65,3.25,-1.43,5.55,...points[1]);
      shape.quadraticCurveTo(.46,6.72,...points[2]);
      shape.bezierCurveTo(1.29,4.94,1.02,2.24,...points[3]);
    }else{
      for(const p of points.slice(1))shape.lineTo(...p);
    }
    shape.closePath();
    const g = new T.ExtrudeGeometry(shape, {
      depth:depth-.04, bevelThickness:.02,bevelSize:.018,bevelSegments:2,
    });
    const stone=add(g.translate(0, 0, z+.02), "793c32", name, monument);
    stone.castShadow = true;
    stone.material.roughness=.48;
    stone.material.onBeforeCompile=shader=>{
      shader.vertexShader="varying vec3 stoneLocal;\n"+shader.vertexShader.replace(
        "#include <begin_vertex>","#include <begin_vertex>\nstoneLocal=position;");
      shader.fragmentShader="varying vec3 stoneLocal;\n"+shader.fragmentShader.replace(
        "#include <color_fragment>",`#include <color_fragment>
        vec2 st=stoneLocal.xy+vec2(.34,.63)*stoneLocal.z;
        float grain=fract(sin(dot(floor(st*130.),vec2(43.21,79.61)))*21734.22)-.5;
        float cloud=sin(st.x*4.2+sin(st.y*2.1))*cos(st.y*6.3);
        diffuseColor.rgb*=1.+cloud*.065+grain*.52*(1.-smoothstep(.004,.02,length(fwidth(st))));
        `);
    };
  }
  // XQFG-4: the hedge hides only the foot of the plinth. The stone
  // stands right of centre, leaving the longer panel on the left.
  const rise=.85;
  const monument=new T.Group();
  monument.position.y=rise;
  sign.add(monument);
  for(let i=0;i<5;i++){
    const panel=add(new T.BoxGeometry(1.753,1.8,2.4).translate(i*1.76-4.85,.79,0),
      i%2?"803c38":"853f3a",i===0?"BaminPlinth":"BaminPanel",sign);
    panel.castShadow=true;
  }
  slab(
    [
      [-1.6, 0.8],
      [-0.64, 7.5],
      [1.62, 6.63],
      [1.59, 0.8],
    ],
    0.83,
    -0.25,
    "BaminStone",
  );
  slab(
    [
      [0.5, 0.83],
      [1.42, 4.58],
      [2.09, 4.61],
      [2.22, 2.65],
      [2.94, 0.83],
    ],
    0.85,
    -0.69,
    "BaminWing",
  );
  const hedge: T.BufferGeometry[] = [];
  for (let i = 0; i < 39; i++) {
    const a = (i * Math.PI * 2) / 39;
    const x = 6.7 * Math.cos(a)-1.1,
      z = 1.78 * Math.sin(a);
    const world = new T.Vector3(x,0,z).applyQuaternion(sign.quaternion).add(sign.position);
    const y = elevation(world.x,world.z) - sign.position.y;
    hedge.push(new T.IcosahedronGeometry(0.54, 1).scale(1, 0.75, 1).translate(x, y + 0.28, z));
  }
  add(mergeGeometries(hedge), "647329", "BaminHedge", sign);
  const foliage=new T.InstancedMesh(new T.IcosahedronGeometry(.105,0),
    new T.MeshStandardMaterial({roughness:.94}),1800);
  let seed=384276;
  const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const sprig=new T.Object3D();
  for(let i=0;i<foliage.count;i++){
    const a=rand()*Math.PI*2,r=rand()-.5;
    const x=(6.7+r)*Math.cos(a)-1.1,z=(1.78+r)*Math.sin(a);
    const world=new T.Vector3(x,0,z).applyQuaternion(sign.quaternion).add(sign.position);
    const y=elevation(world.x,world.z)-sign.position.y+.61-.43*r*r+rand()*.11;
    sprig.position.set(x,y,z);
    sprig.rotation.set(rand(),rand()*6,rand());
    sprig.scale.set(1.25,.72,1);
    sprig.updateMatrix();
    foliage.setMatrixAt(i,sprig.matrix);
    foliage.setColorAt(i,new T.Color().setHSL(.17+rand()*.07,.53,.19+rand()*.2));
  }
  foliage.name="BaminLeafTips";
  foliage.userData.visualProxy=true;
  foliage.receiveShadow=true;
  sign.add(foliage);
  // XQFG-4 shows timber supports either side of the entrance stone.
  const timber:T.BufferGeometry[]=[];
  const canopy:T.Vector3[]=[];
  const up=new T.Vector3(0,1,0);
  function pole(a:T.Vector3,b:T.Vector3,r:number){
    const delta=b.clone().sub(a), mid=a.clone().lerp(b,.5);
    timber.push(new T.CylinderGeometry(r*.84,r,delta.length(),7)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(up,delta.normalize()))
      .translate(mid.x,mid.y,mid.z));
  }
  for(const [x,z] of [[-4.1,-2.4],[5.7,-2.5]]){
    const world=new T.Vector3(x,0,z).applyQuaternion(sign.quaternion).add(sign.position);
    const y=elevation(world.x,world.z)-sign.position.y;
    const center=new T.Vector3(x,y,z);
    pole(center,center.clone().add(new T.Vector3(.22,7,0)),.16);
    const corners=[], collars=[];
    for(const dx of [-1,1])for(const dz of [-1,1]){
      const foot=center.clone().add(new T.Vector3(dx*1.55,-.18,dz*1.3));
      const head=center.clone().add(new T.Vector3(.12+dx*.2,3.7,dz*.2));
      collars.push(head);
      pole(foot,head,.065);
      corners.push(foot.lerp(head,.48));
    }
    for(const [a,b] of [[0,1],[1,3],[3,2],[2,0]]){
      pole(corners[a],corners[b],.045);
      pole(collars[a],collars[b],.077);
    }
    for(let i=0;i<12;i++){
      const a=i*2.4;
      const tip=new T.Vector3(x+2.4*Math.cos(a),y+6+rand()*3,z+2.4*Math.sin(a));
      pole(center.clone().add(new T.Vector3(.15,4.4,0)),tip,.088);
      for(let j=0;j<9;j++){
        const angle=j*2.4+a, reach=.55+rand()*1.15;
        const twig=tip.clone().add(new T.Vector3(Math.cos(angle)*reach,rand()*1.9-.4,Math.sin(angle)*reach));
        pole(tip,twig,.032);
        canopy.push(twig);
      }
    }
  }
  add(mergeGeometries(timber),"73583e","BaminBraces",sign).castShadow=true;
  const crowns=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshStandardMaterial({roughness:.93}),canopy.length*64);
  const spray=new T.Object3D();
  let index=0;
  for(const twig of canopy){
    const tint=new T.Color(0x285225).lerp(new T.Color(0x789838),rand()*.65);
    for(let j=0;j<64;j++){
      const angle=j*2.4, reach=Math.sqrt(rand()), h=rand()-.5;
      spray.position.copy(twig).add(new T.Vector3(Math.cos(angle)*reach,h+.25-.42*reach,Math.sin(angle)*reach));
      spray.rotation.set(rand()-.5,-angle,rand()-.55);
      spray.scale.set(.18+.23*rand(),.045+.06*rand(),.12+.1*rand());
      spray.updateMatrix();
      crowns.setMatrixAt(index,spray.matrix);
      crowns.setColorAt(index++,tint.clone().multiplyScalar(.85+h*.8+rand()*.34));
    }
  }
  crowns.name="BaminCrowns";
  sign.add(crowns);
  crowns.userData.visualProxy=true;
  crowns.castShadow=true;
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 768;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff9ee";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = 'bold 181px KaiTi, "Noto Serif CJK SC", serif';
    ctx.shadowColor="rgba(36,13,10,.92)";
    ctx.shadowOffsetX=7;
    ctx.shadowOffsetY=8;
    ctx.shadowBlur=5;
    [..."八闽园"].forEach((ch, i) => ctx.fillText(ch, 128, 128 + 256 * i));
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const text = new T.Mesh(
      new T.PlaneGeometry(1.59, 4.14),
      new T.MeshBasicMaterial({ map, alphaTest: 0.35 }),
    );
    text.position.set(-.17, 3.52, .615);
    text.name = "BaminInscription";
    text.userData.visualProxy = true;
    monument.add(text);
    const label = document.createElement("canvas");
    label.width = 80;
    label.height = 1280;
    const ink = label.getContext("2d")!;
    ink.fillStyle = "#f5ece2";
    ink.font = "bold 60px SimSun, serif";
    ink.textAlign = "center";
    [..."厦门大学生态实践教学基地"].forEach((ch, i) => ink.fillText(ch, 40, 85 + i * 100));
    const texture = new T.CanvasTexture(label);
    texture.colorSpace = T.SRGBColorSpace;
    const line = new T.Mesh(
      new T.PlaneGeometry(0.21, 3.45),
      new T.MeshBasicMaterial({ map: texture, alphaTest: 0.35 }),
    );
    line.position.set(0.96, 3.03, 0.59);
    line.userData.visualProxy = true;
    monument.add(line);
    add(
      new T.BoxGeometry(0.025, 3.4, 0.025).translate(0.76, 3.08, 0.59),
      "e7ded5",
      "BaminDivider",
      monument,
    );
  }
}

export function engineering(x: number, z: number, emit: (g: T.BufferGeometry, c: string) => void) {
  function box(u: number, v: number, w: number, d: number, y: number, h: number, c: string) {
    emit(new T.BoxGeometry(w, h, d).translate(x + u, y + h / 2, z + v), c);
  }
  for (const side of [-1, 1]) {
    const u = side * 26.5;
    box(u, 5, 36, 35, 0, 47.6, "b05c43");
    box(u, 5, 39, 38, 47.6, 0.75, "efe7da");
    box(u, 5, 35, 34, 48.35, 0.9, "a95238");
    for (const face of [-1, 1]) {
      const v = 5 + face * 17.6;
      box(u, v, 28, 0.32, 0, 47.5, "506979");
      for (let n = -3; n <= 3; n++)
        box(u + n * 4.5, v + face * 0.28, 0.46, 0.64, 0, 47.6, "f2eee6");
      for (let n = 1; n <= 10; n++)
        box(u, v + face * 0.2, 28, 0.54, n * 4.68 - 0.76, 0.76, "e5e0d7");
    }
    box(side * 44.65, 5, 0.38, 13, 0, 46.8, "536875");
    for (let i = -1; i <= 1; i++) box(side * 44.95, 5 + i * 5, 0.52, 0.42, 0, 47.6, "f1ece4");
  }
  box(0, 3, 17, 30, 0, 46, "58727a");
  for (let i = 1; i <= 10; i++) box(0, 3, 17, 31, i * 4.6 - 0.68, 0.68, "efece4");
  for (const side of [-1, 1]) box(side * 6.8, 18.7, 0.82, 1, 0, 46.3, "f2eee4");
  box(0, 21, 20, 8, 5, 0.62, "ede7dc");
  box(0, -20, 99, 15, 0, 7.8, "54717c");
  box(0, -20, 101, 16, 7.8, 0.5, "dadbd8");
  for (let i = -10; i <= 10; i++) box(i * 4.8, -27.6, 0.64, 0.52, 0, 7.8, "a74e39");
}
