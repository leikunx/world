import * as T from "three";

export function fitAiqiuFacade(part:T.Object3D){
  // The GLB shares blue glazing with the louvers. XQFG-5 shows pale
  // metal blades above the dark clerestory. Keep the windows unchanged.
  const blades = part.getObjectByName("Gable_louvers") as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
  blades.material = blades.material.clone();
  blades.material.color.setHex(0xd5d6d3);
  blades.material.roughness = 0.64;
  if (typeof document !== "undefined" && !part.getObjectByName("AiqiuSign")) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#b47a28";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = 'bold 102px KaiTi, "Microsoft YaHei", sans-serif';
    [..."爱秋体育馆"].forEach((ch,i)=>ctx.fillText(ch,128+i*192,66));
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const sign = new T.Mesh(new T.PlaneGeometry(5.8,1),
      new T.MeshStandardMaterial({map,transparent:true,depthWrite:false}));
    sign.position.set(0,9.94,37.52);
    sign.name = "AiqiuSign";
    part.add(sign);
  }
  const capitals=part.getObjectByName("Capitals") as T.Mesh;
  const g=capitals.geometry;
  g.computeBoundingBox();
  const {min,max}=g.boundingBox!;
  // Keep the feet on the brick piers and tuck the tops under the side fascia.
  capitals.scale.y=(17.25-min.y)/(max.y-min.y);
  capitals.position.y=min.y*(1-capitals.scale.y);
}

// Local metres. The z19 roof spans a raised brick hall and a glazed podium.
export function aiqiu(x: number, z: number, add: (g: T.BufferGeometry, color: string) => void) {
  function box(
    u: number,
    v: number,
    w: number,
    d: number,
    y: number,
    h: number,
    color: string,
    angle = 0,
  ) {
    add(new T.BoxGeometry(w, h, d).rotateY(angle).translate(x + u, y + h / 2, z + v), color);
  }
  box(0, 0, 84, 88, 0, 4.8, "dbd6cd");
  box(0, 0, 85, 89, 4.8, 0.25, "e8e0d3");
  box(0, 0, 68, 72, 5.05, 11.6, "c25b32");
  // Close the soffit between the recessed upper walls and the roof fascia.
  box(0,0,71.6,75.4,16.48,.22,"dad9dc");
  // XQFG-5: continuous clerestory and a pale sill above the entrance.
  box(0,36.13,68,.28,13.14,3.26,"505457");
  box(0,36.22,68.3,.55,12.75,.45,"edeae4");
  for(const side of [-1,1])
    box(side*25.58,36.22,17.14,.55,5.05,1.12,"d6d3cc");
  box(0,36.62,34,.32,5.05,6.14,"48565d");
  for(let i=-8;i<=8;i++){
    box(i*4,36.34,.12,.18,13.14,3.36,"d6d3cc");
    box(i*2,36.86,.11,.21,5.05,6.14,"dadbd8");
  }
  for(const y of [7.85,9.4,10.94])
    box(0,36.85,34,.16,y,.12,"dadbd8");
  // XQFG-5: gold lettering on a pale lintel and a narrow, darker
  // central entrance. Door hardware dimensions are estimates.
  box(0,37.17,20.65,.64,9.4,1.08,"eee9df");
  box(0,37.015,4.28,.08,5.06,4.3,"37474c");
  for(const x of [-2,-1,0,1,2])
    box(x,37.09,.045,.08,5.06,2.82,"bac3c4");
  for(const y of [5.08,7.87,8.76])
    box(0,37.09,4.18,.08,y,.07,"c2c9c8");
  box(0,37.07,4.12,.025,6.13,.105,"4c827c");
  box(0,37.07,4.12,.025,5.18,.18,"4b7898");
  for(const center of [-1,1]) for(const side of [-1,1]){
    const x=center+side*.105;
    box(x,37.23,.033,.04,5.86,.91,"c8cdcf");
    for(const y of [5.94,6.65]) box(x,37.15,.032,.18,y,.038,"9ea7a9");
  }
  box(0,37.08,34.6,1.12,11.17,.38,"edeae4");
  for(const side of [-1,1]){
    box(side*16.98,36.88,.38,.56,5.05,6.28,"edeae4");
    box(side*10,37.04,.65,.76,5.05,5.37,"edeae4");
  }
  for (const side of [-1, 1]) {
    // Dark brick spandrel, precast edge and repeated window mullions.
    box(0, side * 44.18, 83.8, 0.26, 4.15, 0.64, "964633");
    box(side * 42.18, 0, 0.26, 87.8, 4.15, 0.64, "964633");
    for (let i = -9; i <= 9; i++) {
      box(i * 4.25, side * 44.2, 0.14, 0.16, 0.25, 3.9, "e8e0d3");
      box(side * 42.2, i * 4.4, 0.16, 0.14, 0.25, 3.9, "e8e0d3");
    }
    for (let i = -6; i <= 6; i++) {
      for (const offset of [-1, 1])
        box(side * 34.22, i * 4.35 + offset, 0.17, 0.09, 5.1, 10.25, "b4c0be");
    }
    for (let i = -10; i <= 10; i++) {
      if (Math.abs(i) >= 3) box(i * 4, side * 44.35, 0.08, 0.1, 5.05, 0.88, "65747b");
      if (Math.abs(i) < 4 || Math.abs(i) > 7)
        box(side * 42.35, i * 4, 0.1, 0.08, 5.05, 0.88, "65747b");
    }
    for (const edge of [-1, 1]) {
      box(edge * 26.5, side * 44.35, 30, 0.12, 5.9, 0.1, "65747b");
      box(side * 42.35, edge * 36, 0.12, 14, 5.9, 0.1, "65747b");
    }
    box(side * 42.35, 0, 0.12, 30, 5.9, 0.1, "65747b");
  }
  // Jointed terrace bands frame the brick hall.
  // XQFG-5: hedge troughs run down the south entrance and west stair
  // flights. Use the same tread pitch as the walkable geometry below.
  function planter(west:boolean, lateral:number){
    const place=(g:T.BufferGeometry,color:string)=>{
      if(west)g.rotateY(-Math.PI/2);
      add(g.translate(x,0,z),color);
    };
    const start=west?42.5:44.5;
    for(let i=0;i<10;i++){
      const v=start+.34+i*1.02;
      const top=5.05*(29-i*3)/30+.54;
      place(new T.BoxGeometry(1.32,top,1.022).translate(lateral,top/2,v),"d6d3cc");
      place(new T.BoxGeometry(1.08,.08,1).translate(lateral,top+.03,v),"5b4936");
      for(let j=0;j<4;j++){
        const dz=(j%2-.5)*.49;
        const shrub=new T.SphereGeometry(1,7,5).scale(.34,.35+.07*Math.sin(i*5+j),.42)
          .translate(lateral+(j<2?-.25:.25),top+.2-dz*.35,v+dz);
        place(shrub,(i+j)%3?"77872e":"647428");
      }
      if(!west && (i===2||i===7)){
        place(new T.CylinderGeometry(.055,.085,1.12,7).translate(lateral,top+.65,v),"69543d");
        place(new T.SphereGeometry(1,9,7).scale(.55,.87,.6)
          .translate(lateral,top+1.46,v),"41612a");
      }
    }
  }
  for(const side of [-1,1]){
    planter(false,side*11.26);
    for(const center of [-22,22])planter(true,center+side*6.76);
  }
  for (const sign of [-1, 1]) {
    for (let i = -10; i <= 10; i++) {
      box(i * 4, 40.5 * sign, 0.055, 7.4, 5.05, 0.02, "bbb7b2");
      box(38.5 * sign, i * 3.6, 7.4, 0.055, 5.05, 0.02, "bbb7b2");
    }
    for (const v of [-22, 22]) {
      for (const edge of [-1, 1]) {
        const rail = new T.BoxGeometry(11.4, 0.32, 0.48)
          .rotateZ(-sign * Math.atan2(5.05, 10.2))
          .translate(x + sign * 47.45, 3.15, z + v + edge * 6);
        add(rail, "e8e0d3");
      }
    }
    for (const edge of [-1, 1])
      add(
        new T.BoxGeometry(0.48, 0.32, 11.4)
          .rotateX(sign * Math.atan2(5.05, 10.2))
          .translate(x + edge * 10.5, 3.15, z + sign * 49.45),
        "e8e0d3",
      );
  }
  for (const side of [-1, 1]) {
    for (let i = -9; i <= 9; i++) {
      box(i * 4.25, 44 * side, 3.82, 0.28, 0.25, 4.15, "52717a");
      box(42 * side, i * 4.4, 0.28, 3.98, 0.25, 4.15, "52717a");
    }
    for (let i = -6; i <= 6; i++) {
      box(34 * side, i * 4.35, 0.3, 4.15, 5.05, 10.4, "476472");
      box(34.25 * side, i * 4.35 - 2.12, 0.55, 0.32, 5.05, 11.6, "e9e2d2");
      box(34.28 * side, i * 4.35, 0.38, 0.1, 5.05, 10.4, "b4c0be");
    }
    for (const y of [8.6, 12.4, 15.6]) box(34.3 * side, 0, 0.42, 57, y, 0.22, "e9e2d2");
    box(0, 36 * side, 22, 0.48, 5.05, 5.8, "476472");
    for (let i = -5; i <= 5; i++) box(i * 2, 36.3 * side, 0.16, 0.26, 5.05, 5.9, "e9e2d2");
    box(0, 37 * side, 23, 2, 11, 0.3, "e9e2d2");
    for (let i = 0; i < 30; i++) {
      const h = (5.05 * (30 - i)) / 30;
      box(0, side * (44.5 + i * 0.34), 21, 0.35, 0, h, "bcb4a6");
      for (const v of [-22, 22]) box(side * (42.5 + i * 0.34), v, 0.35, 12, 0, h, "bcb4a6");
    }
    box(0, side * 37.7, 72, 0.42, 16.5, 0.85, "dad9dc");
    box(side * 35.8, 0, 0.42, 75.4, 16.5, 0.85, "dad9dc");
  }
  // XQFG-5 shows fine, closely spaced blades. Fill the six wide gaps
  // between the seven Sculta louvers, leaving open shadow lines.
  for (let i = 0; i < 6; i++) {
    const width = 50 * (6.5 - i) / 7;
    box(0, 38.14, width, 0.22, 18 + i * 0.86, 0.26, "d9dad8");
  }
  // The Sculta seam centres follow a longitudinal sine profile. Keep the
  // folded southern roof in the triangular gap between the seam runs.
  const vertices:number[]=[],uv:number[]=[],indices:number[]=[];
  for(let j=0;j<=38;j++){
    const v=-38+2*j;
    for(let i=0;i<=72;i++){
      const u=i-36,k=j*73+i;
      vertices.push(x+u,aiqiuRoofHeight(u,v),z+v);
      uv.push(i/6,j/3);
      if(i && j)indices.push(k-74,k-1,k,k-74,k,k-73);
    }
  }
  const roof=new T.BufferGeometry();
  roof.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  roof.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  roof.setIndex(indices);
  roof.computeVertexNormals();
  add(roof,"bcbfc6");
  // Close all four ends exactly along the new roof perimeter.
  for(const side of [-1,1]){
    for(const lateral of [false,true]){
      const edge:number[]=[],tex:number[]=[],faces:number[]=[];
      const half=lateral?38:36;
      for(let i=0;i<=half*2;i++){
        const u=lateral?36*side:i-half,v=lateral?i-half:38*side;
        edge.push(x+u,16.55,z+v,x+u,aiqiuRoofHeight(u,v),z+v);
        tex.push(i,0,i,1);
        const k=i*2;
        if(i)faces.push(k-2,k,k+1,k-2,k+1,k-1);
      }
      if(lateral?side===1:side===-1)faces.reverse();
      const wall=new T.BufferGeometry();
      wall.setAttribute("position",new T.Float32BufferAttribute(edge,3));
      wall.setAttribute("uv",new T.Float32BufferAttribute(tex,2));
      wall.setIndex(faces);
      wall.computeVertexNormals();
      add(wall,lateral?"979da3":"a3a6ad");
    }
  }
}

export function aiqiuRoofHeight(u:number,v:number){
  const vault=21.55-1.25*(u/36)**2-2.75*Math.sin(v*Math.PI/76);
  const half=Math.max(0,(v+20)*26/58);
  if(Math.abs(u)>=half)return vault;
  const edge=21.55-1.25*(half/36)**2-2.75*Math.sin(v*Math.PI/76);
  const ridge=25.42-.034*(38-v);
  return Math.max(vault,ridge+(edge-ridge)*Math.abs(u)/half);
}
