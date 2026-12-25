import * as T from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {elevation} from "./elevation";
import terrace from "./phase-two.json";

// Local metres, north at negative Z. Keep the plateau and the track independent.
export function phaseTwo(model:T.Group) {
  const parts=new Map<string,T.BufferGeometry[]>();
  const white="fffdf1",red="b34b43",steel="315f56";
  function add(c:string,g:T.BufferGeometry,overhead=false) {
    const k=c+(overhead?":overhead":"");
    if(!parts.has(k))parts.set(k,[]);
    parts.get(k)!.push(g);
  }
  function box(x:number,z:number,w:number,d:number,y:number,h:number,c:string,over=false) {
    add(c,new T.BoxGeometry(w,h,d).translate(x,y+h/2,z),over);
  }
  function line(x:number,z:number,w:number,d:number,y:number,c=white){
    add(c,new T.PlaneGeometry(w,d).rotateX(-Math.PI/2).translate(x,y,z));
  }
  function arc(x:number,z:number,r:number,y:number,start=0,span=2*Math.PI,width=.1,c=white){
    add(c,new T.RingGeometry(Math.max(0,r-width/2),r+width/2,Math.max(16,Math.ceil(r*span*1.05)),1,start,span)
      .rotateX(-Math.PI/2).translate(x,y,z));
  }
  for(const [x,z,w,d,y,h,c] of terrace as [number,number,number,number,number,number,string][])
    box(x,z,w,d,y,h,c);
  // 84.39 m straights and a 36.80 m measuring radius give a 400 m lap.
  const half=42.195;
  for(const s of [-1,1]) {
    box(s*41.38,0,9.76,2*half,.071,.089,red);
    arc(0,s*half,41.38,.16,s<0?0:Math.PI,Math.PI,9.76,red);
    for(let i=0;i<=8;i++){
      const r=36.5+i*1.22;
      line(s*r,0,.075,2*half,.17);
      arc(0,s*half,r,.17,s<0?0:Math.PI,Math.PI,.075);
    }
    box(41.38,s*(half+9),9.76,18,.071,.083,red);
    for(let i=0;i<=8;i++)line(36.5+i*1.22,s*(half+9),.075,18,.166);
    line(41.38,s*50,9.76,.12,.18);
    for(let i=0;i<8;i++)line(s*(37.11+i*1.22),-32+3.83*i,1.22,.09,.182);
  }
  for(let i=0;i<24;i++)
    box(0,-52.5+(i+.5)*4.375,68,4.375,.071,.139,i%2?"396e48":"679850");
  for(const s of [-1,1]){
    line(s*33.94,0,.12,105,.23);
    line(0,s*52.44,68,.12,.23);
    for(const d of [5.5,16.5]){
      line(0,s*(52.5-d),7.32+2*d,.12,.23);
      for(const t of [-1,1])line(t*(3.66+d),s*(52.5-d/2),.12,d,.23);
    }
    const a=Math.acos(5.5/9.15);
    arc(0,s*41.5,9.15,.23,s*Math.PI/2-a,2*a,.12);
    arc(0,s*41.5,.055,.23,0,Math.PI*2,.11);
    for(const t of [-1,1]){
      arc(t*34,s*52.5,1,.23,Math.atan2(s,-t)-Math.PI/4,Math.PI/2,.12);
      box(t*3.72,s*52.5,.12,.12,.21,2.44,white);
      box(t*3.72,s*54.4,.07,.07,.07,2.57,white);
      box(t*3.72,s*53.45,.075,1.9,2.65,.09,white,true);
    }
    box(0,s*52.5,7.56,.12,2.65,.12,white,true);
    for(let i=-10;i<=10;i++)box(i*.36,s*54.4,.022,.023,.08,2.57,"c4d1be",true);
    for(let i=1;i<=8;i++)box(0,s*54.4,7.44,.025,.08+i*.31,.023,"c4d1be",true);
    // Pair of ochre sectors at the south end of the infield.
    const angle=s>0 ? .69:Math.PI-.69;
    arc(s*5,73,7.75,.105,angle-.305,.61,15.5,"9e954e");
    arc(s*5,73,15.5,.11,angle-.305,.61,.18,"605c45");
    box(s*5,73,1.8,1.8,.08,.035,"b6b5a1");
  }
  line(0,0,68,.12,.23);
  arc(0,0,9.15,.23,0,Math.PI*2,.12);
  arc(0,0,.055,.23,0,Math.PI*2,.11);
  box(0,-60,52,7,.071,.045,red);
  box(-49,18,1.6,67,.071,.05,red);
  for(const s of [-1,1]){
    box(-49,18+s*37.5,3.1,7.5,.071,.056,"decba2");
    line(-49,18+s*31,1.6,.2,.13);
  }
  for (const side of [-1,1]) {
    add(steel,new T.BoxGeometry(.1,.1,11.82).rotateX(Math.atan2(4.8,10.8))
      .translate(-26+side*1.94,3.55,-86.4));
  }
  // Protect the back and outside edges of the landing. Keep the stair head open.
  for(let x=-28;x<=6;x+=2)box(x,-96.85,.085,.085,5,1.08,steel);
  for(const h of [5.52,6.08]){
    box(-10.75,-96.85,34.5,.09,h,.09,steel);
    box(-27.94,-94.4,.09,5,h,.09,steel);
    box(-8.8,-91.58,30.4,.09,h,.09,steel);
  }
  for(let x=-23.8;x<6.5;x+=2)box(x,-91.58,.09,.09,5.11,1,steel);
  // A paved apron runs along the foot of the retaining wall.
  box(13.7,-90.15,74,1.75,.071,.045,"d2cabb");
  const rise=elevation(-901,-465)-elevation(-933,-349);
  for(const [x,z,d] of [[15,-108,32],[32,-116,48],[49,-124,64]])
    box(x,z,17,d,-.4,rise+.46,"396da8");
  const y=rise+.16;
  for(const [x,z,halfCourt] of [[15,-108,0],[32,-108,0],[49,-108,0],[49,-140,0],[32,-124,1]]){
    box(x,z-halfCourt*8,15.6,halfCourt?15.6:31.6,rise+.06,.1,"507f68");
    for(const s of [-1,1])line(x+s*7.5,z-7*halfCourt,.085,halfCourt?14:28,y+.016);
    line(x,z,15,.09,y+.016);
    if(!halfCourt){
      arc(x,z,.9,y+.008,0,Math.PI*2,1.8,"38699a");
      arc(x,z,1.8,y+.02);
    }
    for(const s of halfCourt?[-1]:[-1,1]){
      const end=z+s*14,free=end-s*5.8;
      line(x,end,15,.09,y+.018);
      line(x,end-s*2.9,4.9,5.8,y+.008,"38699a");
      line(x,free,4.9,.09,y+.023);
      arc(x,free,1.8,y+.023);
      const theta=Math.acos(6.6/6.75);
      arc(x,end-s*1.575,6.75,y+.022,(s>0?0:Math.PI)+theta,Math.PI-2*theta);
      for(const t of [-1,1]){
        line(x+t*2.45,end-s*2.9,.09,5.8,y+.02);
        line(x+t*6.6,end-s*1.495,.09,2.99,y+.02);
      }
      box(x,end+s*1.14,.18,.18,y,3.85,steel);
      box(x,end, .14,2.42,y+3.76,.14,steel,true);
      box(x,end-s*1.2,1.8,.075,y+2.9,1.05,"e1eee8",true);
      add("dc5b26",new T.TorusGeometry(.225,.025,7,24).rotateX(Math.PI/2)
        .translate(x,y+3.05,end-s*1.575),true);
    }
  }
  for(const [k,geos] of parts){
    const mesh=new T.Mesh(mergeGeometries(geos),new T.MeshStandardMaterial({color:"#"+k.split(":")[0]}));
    mesh.name="PhaseTwo_"+k;
    mesh.position.set(-933,elevation(-933,-349),-349);
    mesh.userData.visualProxy=k.endsWith(":overhead");
    mesh.receiveShadow=true;
    model.add(mesh);
  }
}
