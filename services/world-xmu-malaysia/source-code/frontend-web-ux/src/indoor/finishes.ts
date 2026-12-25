// Albedos are authored in sRGB. Lighting and compositing of opaque surfaces
// use linear RGB. Raw procedural fields carry no colour space.
export const finishes: Record<string, [number, number]> = {
  chalk: [0xf5f1ec, 0],
  base: [0xc9c2b5, 0],
  putty: [0xdbd6cc, 0],
  ivory: [0xfdf9f0, 0],
  blueLetters: [0x182e85, 0],
  laneNumber: [0xf5f5ed, 0],
  oak: [0xb7845b, 1],
  veneer: [0xb57e53, 12],
  ash: [0xce9367, 1],
  linen: [0xf8f4f0, 0],
  porcelain: [0x656163, 2],
  walnut: [0x8b5e3e, 1],
  birch: [0xe6b98d, 1],
  maple: [0xe6c99f, 1],
  tile: [0x827f7c, 2],
  marble: [0xd9d0bf, 2],
  slate: [0x535454, 2],
  graphite: [0x272524, 3],
  mesh: [0x262222, 13],
  scarlet: [0xc84536, 3],
  azure: [0x36769a, 3],
  sun: [0xe8af36, 3],
  citron: [0xd6ce5e, 3],
  lime: [0xb1c482, 0],
  mint: [0x95c39b, 0],
  black: [0x181719, 0],
  curtain: [0x504748, 3],
  cobalt: [0x22487a, 3],
  plum: [0x79455f, 3],
  brick: [0xab5849, 3],
  peach: [0xd68a74, 3],
  denim: [0x33425b, 3],
  linenGrey: [0xa6a4aa, 3],
  graphiteBlue: [0x253445, 3],
  carpet: [0x666167, 3],
  moss: [0x9baa70, 3],
  steel: [0x868782, 4],
  silver: [0xc5c5c2, 4],
  chrome: [0xb4b4b0, 4],
  brass: [0xc1975d, 4],
  iron: [0x353235, 4],
  slat: [0x332724, 0],
  charcoal: [0x24232a, 0],
  rubber: [0x191817, 0],
  sage: [0xbfc9b4, 5],
  screen: [0x222e3b, 5],
  teal: [0x246e77, 5],
  navy: [0x244456, 5],
  glass: [0xc3dee1, 6],
  frost: [0xe2eeee, 7],
  lamp: [0xfffefa, 8],
  warm: [0xfff2c5, 8],
  day: [0xebfaff, 9],
  haze: [0xccd7dc, 9],
  far: [0x97b3c1, 9],
  terracotta: [0xad5d40, 0],
  leaf: [0x56754e, 0],
  sprout: [0x76945f, 0],
  earth: [0x392f26, 0],
  parquet: [0xebc393, 10],
  lacqueredWood: [0xb46639, 24],
  honeyOak: [0xcf9867, 10],
  grille: [0xeae8e3, 11],
  pool: [0x4a9bb3, 5],
  lagoon: [0x4e9daa, 15],
  printSun: [0xb46453, 14],
  printNight: [0x353d71, 14],
  printBlue: [0x77a8cd, 14],
  printSepia: [0x9a8e73, 14],
  printRose: [0x965873, 14],
  atrium: [0xc3d9ed, 9],
  spines: [0xd4cbb4, 16],
  spinesDark: [0x687784, 16],
  spinesWarm: [0xbc8670, 16],
  merbau: [0x784632, 12],
  cherry: [0xbd3237, 3],
  chartreuse: [0xddd35e, 3],
  tree: [0xf8fbf9, 8],
  exhibit: [0x1f72bf, 17],
  inlay: [0xe8dece, 18],
  leather: [0x994838, 5],
  olive: [0x626545, 0],
  ochre: [0xbd865f, 0],
  redCloth: [0xb72c3c, 3],
  blueCloth: [0x213b7d, 3],
  goldCloth: [0xf0be24, 3],
  blueDisplay: [0x047dc6, 19],
  broadloom: [0x56535a, 20],
  lemon: [0xecc865, 1],
  amaranth: [0x9d5339, 1],
  cream: [0xefd6b7, 3],
  greenCurtain: [0x8aa44d, 3],
  tanCurtain: [0x938577, 3],
  limeSeat: [0x87d83a, 0],
  beech: [0xe49e69, 1],
  porcelainWhite: [0xe5e4dc, 2],
  polishedTile: [0xe5e4dc, 23],
  vent: [0xc3beb2, 11],
  warningTape: [0xf7be39, 21],
  blueTape: [0x174b91, 0],
  sandResin: [0xefd6ac, 22],
  iceResin: [0xcddfc1, 22],
  jadeResin: [0x35986c, 22],
  azureResin: [0x3078b5, 22],
  wineEnamel: [0x723139, 5],
  cabinetBlue: [0x225d9d, 5],
  marineEnamel: [0x76bfc2, 5],
  laneWater: [0x2080ae, 25],
  mirrorWall: [0xd0dcdd, 26],
  deck: [0x514947, 24],
  trainingMat: [0x302f30, 27],
  clayBrick: [0xb16249, 28],
  perforatedIvory: [0xe7e3df, 29],
  acousticPanel: [0xc68549, 29],
  plumCarpet: [0x5a3e50, 30],
  mirrorRear: [0xd0dcdc, 31],
  carrara: [0xf4f4f3, 32],
  smokingMarble: [0x837d79, 33],
  travertine: [0xe2d4bb, 34],
  blueWeave: [0x677182, 35],
  coveWhite: [0xfff9ea, 38],
  conferenceRug: [0x6b7582, 37],
  sandWeave: [0xd6b69c, 35],
  curtainNet: [0xf3f3ee, 36],
  bronzeOak: [0x613f2c, 12],
  firVelvet: [0x386262, 3],
  eggshell: [0xf5ece2, 3],
  saddle: [0xc3804c, 5],
  cloudMural: [0xb9c6c8, 14],
  snackBlue: [0x1595d6, 39],
  snackRed: [0xe6313a, 39],
  snackGreen: [0x81c635, 39],
  snackOrange: [0xf47827, 40],
  snackCream: [0xffdfb7, 40],
  snackNavy: [0x273366, 40],
  shopTiles: [0xefece7, 41],
  matteDeck: [0x514039, 42],
  canopyLeaf: [0x709643, 43],
  naturalStone: [0xf4ebd7, 32],
};

export const vertex = `
attribute vec4 surface;
attribute vec3 size;
varying vec4 vPaint;
varying vec3 vN;
varying vec3 vP;
varying vec3 vLocal;
varying vec3 vAxis;
varying vec3 vSize;
varying vec3 vOrigin;
void main(){
  vec4 p=instanceMatrix*vec4(position,1.);
  vP=p.xyz;
  vOrigin=instanceMatrix[3].xyz;
  vN=normalize(mat3(instanceMatrix)*(normal/(size*size)));
  vAxis=normal;
  vSize=size;
  vLocal=position*size;
  vPaint=surface;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
export const fragment = `
varying vec4 vPaint;
varying vec3 vN;
varying vec3 vP;
varying vec3 vLocal;
varying vec3 vAxis;
varying vec3 vSize;
varying vec3 vOrigin;
uniform float uCeiling;
#ifdef POLISHED_FLOOR
uniform bool uMirrorPass;
uniform sampler2D uMirror;
uniform vec2 uImage;
uniform float uFloor;
#endif
#ifdef DANCE_FLOOR
uniform bool uTimberPass;
uniform sampler2D uTimber;
#endif
#ifdef TWIN_MIRRORS
uniform bool uRearPass;
uniform sampler2D uRear;
uniform float uRearZ;
#endif
uniform vec3 uSconce;
uniform vec3 uWindow;
uniform highp sampler3D uOcclusion;
uniform vec3 uLower;
uniform vec3 uVolume;
uniform float uVoxel;
uniform sampler2D uNoise;
float grain(vec2 uv){return texture2D(uNoise,uv).r-.5;}
float cover(vec3 p,float scale){
  return textureLod(uOcclusion,(p-uLower)/uVolume,scale).r;
}
float ao(vec3 n){
  vec3 stepV=n*uVoxel;
  float near=cover(vP+stepV*1.26,0.6);
  float mid=cover(vP+stepV*2.34,1.65);
  float far=cover(vP+stepV*4.3,2.85);
  float upper=cover(vP+stepV*1.29+vec3(0.,.27,0.),2.05);
  return exp2(-1.29*near-.9*mid-.87*far-.48*upper);
}
float seam(vec2 uv,float line){
  vec2 pixel=max(vec2(.00005),fwidth(uv));
  vec2 delta=.5-abs(fract(uv)-.5);
  vec2 amount=(1.-smoothstep(vec2(line)-pixel*.45,vec2(line)+pixel*.52,delta))*min(vec2(1.),line*2.1/pixel);
  return max(amount.x,amount.y);
}
vec3 paint(int f,vec3 n){
  vec3 a=abs(vAxis);
  vec2 uv= a.y>.68?vLocal.xz:a.x>.68?vLocal.zy:vLocal.xy;
  vec2 span=a.y>.68?vSize.xz:a.x>.68?vSize.zy:vSize.xy;
  vec2 offset=vOrigin.xz*.023;
  vec3 base=vPaint.rgb;
  /* large gallery prints */
  /* natural surfaces */
  if(f==14){
    // Original miniature exhibition studies. The university's photographs
    // and the works depicted in them are not embedded in any surface.
    vec2 q=vLocal.xy/vSize.xy;
    vec2 uv=vec2(q.x+.44,q.y+.5);
    float a=grain(uv*.015+base.xy)*.071+grain(uv*.041+base.xz)*.033;
    float b=grain(uv*.024+base.yx)*.115+grain(uv*.076+base.zy)*.039;
    vec3 ink=base;
    base=mix(base,vec3(.95,.77,.5),.72*(1.-uv.y));
    if(distance(uv,vec2(.18+ink.x*.5,.67))<.073)base=vec3(1.,.923,.66);
    if(uv.y<.469+a+sin(q.x*10.+ink.b*7.)*.122)base=ink*.72+vec3(.08,.103,.132);
    if(uv.y<.341+b+sin(q.x*12.+ink.g*5.)*.092)base=ink*.32+vec3(.038,.084,.051);
    if(uv.y<.201)base=ink*.14+vec3(.019,.032,.063);
    base*=1.+.147*grain(uv*1.113);
  }else if(f==1 || f==10 || f==12 || f==24){
    vec2 q=(f==12 || span.y>span.x?uv.yx:uv.xy);
    if(f==10 || f==24){
      // Wet boards follow the pool perimeter, turning on the end decks.
      q=f==24 && abs(vP.z)<25.?vP.zx:vP.xz;
      float row=floor(q.y/.146);
      q.x+=mod(row*.677,1.78);
      float board=floor(q.x/1.78);
      base*=1.-.29*seam(q/vec2(1.78,.146),.0035);
      // Glass openings crop this floor into many meshes. Preserve the grain
      // across each cut and vary only at the joints between actual planks.
      offset=vec2(row*.042+board*.075,row*.193+board*.113);
      base*=.945+.12*fract(board*.321+row*.713);
      if(f==24)base*=.87+.24*fract(board*.183+row*.509);
    }
    q+=offset;
    float bend=.0018*sin(5.*q.x+24.*q.y)+.0028*grain(q*vec2(.009,.047));
    q.y+=bend;
    float broad=grain(q*vec2(.011,.084));
    float medium=grain(q*vec2(.056,.49));
    float fine=grain(q*vec2(.09,1.86));
    base*=1.+.145*broad+.135*medium+.115*fine;
  }else if(f==18){
    vec2 u=fract(vP.xz/.235)-.5;
    float a=atan(u.y,u.x),d=length(u);
    float edge=abs(d-.275-.061*cos(a*8.));
    float line=min(edge,abs(d-.39+.093*cos(a*4.)));
    float p=min(.1,max(.001,fwidth(d)));
    base*=1.-.887*(1.-smoothstep(.015,.019+p,min(line,abs(d-.057))));
    base*=1.-.51*seam(vP.xz/.235,.006);
  }else if(f==16){
    // A bundle represents a short run of volumes of a similar height.
    vec2 t=uv/span+.5;
    if(a.y>.65)base=vec3(.78,.714,.626);
    else if(a.x>.65)base*=.49;
    else{
      float copies=max(1.,floor(span.x/.037+.5));
      float spine=t.x*copies;
      float r=fract(dot(vOrigin,vec3(.34,.851,.113))+floor(spine)*.731);
      base=mix(base,base.bgr,.53*step(.63,r))*(.29+r*.77);
      base*=.62+.38*smoothstep(0.,.13,min(fract(spine),1.-fract(spine)));
      if(abs(t.y-.16)<.081)base=mix(base,vec3(.84,.831,.743),.85);
      if(abs(t.y-.16)<.044 && fract(t.y*97.)<.41)base*=.51;
      if(t.y>.57 && t.y<.8 && fract(t.y*27.)<.32 && fract(spine)>.22 && fract(spine)<.78)base=mix(base,vec3(1.)-base,.49);
    }
  }else if(f==13){
    vec2 grid=uv*vec2(129.,183.);
    vec2 st=fract(grid);
    if(st.x>.28 && st.y>.25 && max(fwidth(grid).x,fwidth(grid).y)<1.25)discard;
    base*=1.+.3*grain(uv*1.1);
  }else if(f==2 || f==23){
    vec2 tile=a.y>.68?vP.xz:uv;
    base*=1.-.42*seam((tile+vec2(.13,.28))/.61,.0036);
    base*=1.+.065*grain(tile*.024)+.09*grain(tile*.36)+.099*grain(tile*1.2);
  }else if(f==27){
    base*=1.-.51*seam(vP.xz/.91,.003);
    base*=1.+.31*grain(uv*1.81)+.22*grain(floor(vP.xz/.91)*.412);
  }else if(f==28){
    vec2 unit=uv/vec2(.226,.075);
    unit.x+=.5*mod(floor(unit.y),2.);
    base*=1.+.35*grain(floor(unit)*.048)+.14*grain(uv*1.745);
    base=mix(base,vec3(.69,.52,.42),.75*seam(unit*vec2(1.,1.),.052));
  }else if(f==29){
    vec2 p=uv*vec2(29.,32.);
    p.x+=.5*mod(floor(p.y),2.);
    float blur=length(fwidth(p));
    float hole=1.-smoothstep(.109,.156+blur*.317,length(fract(p)-.5));
    base*=1.-.76*mix(hole,.065,smoothstep(.18,.76,blur));
    base*=1.+.146*grain(uv*vec2(.021,.599))+.136*grain(uv*vec2(.064,1.546));
  }else if(f==30){
    vec2 p=vP.xz;
    float wave=(p.y+.165*sin(3.68*p.x+.542*p.y)+.113*cos(p.y*2.15))*19.;
    vec2 weave=vec2(p.x*24.+sin(wave*.532),wave);
    float blur=length(fwidth(weave));
    float dotMask=1.-smoothstep(.079,.16+blur*.23,length(fract(weave)-.5));
    float dye=mix(dotMask,.063,smoothstep(.12,.83,blur));
    base*=.72+.5*grain(p*1.29)+.24*grain(p*.172);
    base+=dye*vec3(.275,.245,.216)*(.8+.46*sin(wave*.69));
  }else if(f==21){
    float s=(uv.x+uv.y*.74)*6.2;
    float blur=clamp(fwidth(s),.001,.5);
    float dark=smoothstep(.25-blur,.25+blur,abs(fract(s)-.5));
    base=mix(base,vec3(.014,.011,.013),mix(dark,.5,blur*1.35));
  }else if(f==22){
    base*=1.+.019*grain(uv*1.23)+.034*grain(uv*.17);
  }else if(f==20){
    vec2 t=a.y>.68?vP.xz:uv;
    float row=floor(t.y*71.);
    float dye=grain(vec2(floor(t.x*4.+fract(row*.431))*.01,row*.03));
    float crisp=1.-smoothstep(.43,1.5,fwidth(t.y)*71.);
    base*=1.+.29*grain(uv*1.71)+crisp*(.16*cos(t.y*446.)+.76*dye)+.24*grain(t*vec2(.04,.7));
  }else if(f==3){
    vec2 t=uv*260.;
    float amount=1.-smoothstep(.3,1.,length(fwidth(t)));
    float weave=sin(t.x*6.283)*sin(t.y*6.283);
    base*=1.+.17*grain(uv*1.87)+amount*.28*weave;
  }else if(f==11){
    base*=1.-.39*seam(vP.xz/.61,.005);
    base*=1.+.1*grain(uv*1.81);
  }else if(f==0)base*=1.+.029*grain(uv*1.55)+.027*grain(uv*.016);
  return base;
}
/* basin */
void main(){
  #if defined(DANCE_FLOOR)
    if(uMirrorPass && (uTimberPass ? vP.y<.009 : vP.z<uFloor+.009))discard;
  #elif defined(TWIN_MIRRORS)
    if(uMirrorPass && (uRearPass?vP.z>uRearZ-.009:vP.z<uFloor+.009))discard;
  #elif defined(SIDE_MIRROR)
    if(uMirrorPass && vP.x<uFloor+.009)discard;
  #elif defined(MIRROR_WALL)
    if(uMirrorPass && vP.z<uFloor+.009)discard;
  #elif defined(POLISHED_FLOOR)
    if(uMirrorPass && vP.y<uFloor+.009)discard;
  #endif
  int f=int(vPaint.w+.5);
  vec3 n=normalize(vN);
  vec3 eye=normalize(cameraPosition-vP);
  float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),4.);
  vec3 glow=vec3(1.,.78,.54);
  vec3 sky=vec3(.63,.82,1.);
  vec3 refl=reflect(-eye,n);
  float rim=exp(-abs(refl.y-.65)*13.)+.46*exp(-abs(refl.y)*9.);
  vec3 wl=uWindow-vP;
  float wd=max(length(wl),.001);
  vec3 wdir=wl/wd;
  float day=1./(1.+.024*wd*wd);
  vec3 dl=uSconce-vP;
  float dist=max(length(dl),.001);
  vec3 l=dl/dist;
  vec3 tint=paint(f,n);
  float alpha=1.;
  vec3 rgb;
  #ifdef TWIN_MIRRORS
  if(f==31){
    vec2 uv=gl_FragCoord.xy/uImage;
    uv.x=1.-uv.x;
    rgb=uMirrorPass?vec3(.41,.46,.47):texture2D(uRear,uv).rgb*vec3(.83,.91,.88)+vec3(.024);
  }else
  #endif
  #ifdef MIRROR_WALL
  if(f==26){
    vec2 uv=gl_FragCoord.xy/uImage;
    uv.x=1.-uv.x;
    rgb=uMirrorPass ? vec3(.46,.49,.51) : texture2D(uMirror,uv).rgb*vec3(.83,.91,.88)+vec3(.024,.024,.026);
  }else
  #endif
  #ifdef LANES
  if(f==25){
    rgb=waterColour(eye);
  }else
  #endif
  if(f==8){
    rgb=tint*1.19;
  }else if(f==19){
    vec2 q=vLocal.xy/vSize.xy+.5;
    rgb=mix(vec3(.009,.147,.573),vec3(.006,.526,.928),q.y);
    rgb+=vec3(.08,.239,.36)*exp(-4.*length(q-vec2(.681,.518)));
    if(q.y<.037)rgb=vec3(.021,.055,.062);
    if(q.x<.039 && q.x>.017 && q.y>.092 && fract(q.y*9.)<.334)rgb=vec3(.834,.919,.953);
    if(q.y<.029 && q.y>.008 && q.x<.26 && fract(q.x*34.)<.5)rgb=vec3(.402,.634,.817);
  }else if(f==17){
    vec2 q=vLocal.xy/vSize.xy+.5;
    float skyLine=.179+grain(q*vec2(.015,.06))* .166+.084*sin(q.x*31.);
    rgb=mix(vec3(.115,.364,.96),vec3(.773,.565,.695),pow(q.x,1.85));
    rgb=mix(rgb,sky,.63*(1.-q.y));
    if(q.y<skyLine) rgb*=.36;
    if(abs(q.y-.51-.143*sin(q.x*18.))<.01)rgb+=vec3(.7);
    rgb*=1.-.91*seam(q*vec2(6.,1.),.004);
  }else if(f==15){
    float radius=length(vLocal.xz/vSize.xz)*2.;
    rgb=tint*(.94-radius*.143+fresnel*.643)+sky*(.075+.18*rim);
    rgb*=1.-.21*smoothstep(.976,.98,radius);
    rgb+=vec3(.513,.65,.72)*pow(max(0.,refl.y),5.);
    // The atrium above the glazed disc has a circular skylight and two
    // banks of luminous panels. Reflect their outlines at the eye angle.
    vec2 hit=vP.xz+refl.xz*max(.0,uCeiling-vP.y)/max(.001,refl.y);
    float ring=1.-smoothstep(5.94,6.49,length(hit));
    vec2 delta=abs(hit);
    float band=1.-smoothstep(1.5,1.74,abs(delta.y-8.57));
    float panels=band*(1.-smoothstep(3.27,3.51,delta.x))*(.3+.7*smoothstep(.015,.1,abs(fract(hit.x/2.32)-.5)));
    rgb=mix(rgb,sky,ring*.21)+vec3(.51,.49,.46)*panels;
    rgb*=.91+.09*(1.-seam(vP.xz/vec2(1.101,12.)+.5,.004));
  #ifdef STONE_FLOOR
  }else if(f==36){
    // Cool, daylight-filtering voiles and the shadows of the mullions.
    float fold=cos(vLocal.x*6.283/.098);
    float frame=1.-smoothstep(.007,.056,abs(fract(vLocal.x/1.213+.5)-.5));
    float crossBar=1.-smoothstep(.005,.072,abs(vLocal.y-.176));
    rgb=tint*vec3(.743,.971,1.132)*(1.14+.132*fold-.188*frame-.179*crossBar);
  #endif
  }else if(f==9){
    rgb=tint*(.97+.11*vLocal.y/max(vSize.y,.01));
  }else if(f==6){
    alpha=.113+.35*fresnel+.107*rim;
    rgb=tint*(.79+.21*rim);
  }else if(f==7){
    alpha=.73;
    rgb=tint*.78;
  }else{
    float bounce=clamp(vP.y/uCeiling,0.,1.);
    vec3 light=mix(vec3(.52,.465,.42),vec3(.924,.895,.856),.27+.47*bounce+.29*n.y);
    light+=vec3(.16,.151,.142)*max(.0,dot(n,normalize(vec3(.29,1.,.3))));
    light+=sky*day*(.19+max(dot(n,wdir),0.)*.58);
    light+=glow*(.09+.43*max(dot(n,l),.0))*(.19+abs(l.y))/(.056+dist*dist*2.62);
    vec2 co=vP.xz;
    float beam=.035*(cos(co.x*2.29)+cos(co.y*2.12));
    float damp=ao(n);
    if(f==0 || f==5)damp=mix(damp,1.,smoothstep(.7,2.,max(vSize.x,vSize.z))*.59);
    float rough=(f==4?.26:f==5?.22:f==2?.42:f==3?.92:(f==22 || f==23 || f==24)?.21:.637);
    float sun=pow(max(dot(wdir,refl),0.),mix(49.,5.,rough));
    vec3 shine=(sky*sun*day*.39+glow*pow(max(dot(refl,l),0.),21.)/(.43+dist*dist)*.37+vec3(rim*.081+.067*fresnel));
    if(f==4)shine+=tint*(.11+.41*rim+.14*refl.y);
    if(f==2)shine+=vec3(.42,.53,.68)*day*pow(max(dot(wdir,refl),0.),8.);
    if((f==22 || f==23) && n.y>.85 && refl.y>.025){
      // Project the ceiling fixtures onto a glossy, slightly uneven resin floor.
      vec2 hit=vP.xz+refl.xz*(uCeiling-vP.y)/max(.025,refl.y);
      vec2 pitch=vSize.xz/max(vec2(2.),floor(vSize.xz/vec2(2.55,2.79)+.5));
      vec2 grid=(hit-vOrigin.xz+vSize.xz*.5)/pitch;
      vec2 gap=abs(fract(grid)-.5)*pitch;
      vec2 blur=.081+min(vec2(.379),fwidth(grid)*pitch)+.024*grain(vP.xz*.83);
      vec2 lamp=1.-smoothstep(vec2(.16,.526)-blur,vec2(.16,.526)+blur,gap);
      float fall=1.-smoothstep(.42,.51,max(abs(hit.x-vOrigin.x)/vSize.x,abs(hit.y-vOrigin.z)/vSize.z));
      shine+=vec3(.78,.83,.91)*lamp.x*lamp.y*fall*(.13+.51*fresnel);
      shine+=sky*day*pow(max(dot(wdir,refl),0.),5.)*.69;
    }
    rgb=(tint*(light+beam)+shine*(1.-rough)*(1.-rough))*damp;
    rgb*=vec3(.81,.757,.732);
    #if defined(DANCE_FLOOR)
      if(!uMirrorPass && f==24 && n.y>.98 && abs(vP.y)<.003){
        vec2 uv=gl_FragCoord.xy/uImage;
        uv.y=1.-uv.y;
        vec2 ripple=vec2(grain(vP.xz*.071),grain(vP.zx*.213))*.021;
        rgb=mix(rgb,texture2D(uTimber,uv+ripple).rgb,(.156+.28*fresnel)*damp);
      }
    #elif defined(POLISHED_FLOOR) && !defined(MIRROR_WALL)
      if(!uMirrorPass && (f==22 || f==23 || f==24
        #ifdef STONE_FLOOR
          || f==33
        #endif
      ) && n.y>.98 && abs(vP.y-uFloor)<.003){
        vec2 uv=gl_FragCoord.xy/uImage;
        uv.y=1.-uv.y;
        vec2 ripple=vec2(grain(vP.xz*.084),grain(vP.zx*.193))*.007;
        vec3 reflection=texture2D(uMirror,uv+ripple).rgb;
        rgb=mix(rgb,reflection,(.118+.239*fresnel)*damp);
      }
    #endif
    #ifdef STONE_FLOOR
      if(f==32 || f==33 || f==34)rgb*=vec3(1.083,1.127,1.243);
    #endif
    if(n.y<-.65)rgb*=.79;
  }
  gl_FragColor=vec4(rgb,alpha);
  #include <colorspace_fragment>
}`;
