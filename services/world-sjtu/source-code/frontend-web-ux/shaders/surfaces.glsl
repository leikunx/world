// Adapted for Three.js from SJTU-Minhang/web/render.js (9ae9991).
// Copyright (c) 2026 xiaoxiaowilliamwang & contributors. MIT, see resources/LICENSE.

#include <common>
#include <packing>
#include <shadowmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform sampler2D grainMap;
uniform sampler2D lake;
uniform int reflectMode;
uniform vec2 resolution;
uniform bool white;
uniform bool atlasView;
uniform float hazeRate;
uniform float shadowExtent;
varying vec3 pt;
varying vec4 pigment;

uniform highp sampler2D skyline;
vec3 campusGlass(vec3 p,vec3 d,float detail,float fine){
 vec3 bg=sky(d);
 float daylight=(1.-night*.84)*(1.-rain*.24);
 vec3 ground=mix(vec3(.29,.29,.25),vec3(.47,.51,.49),smoothstep(-.26,.02,d.z));
 bg=mix(ground*daylight,bg,smoothstep(-.11,.035,d.z));
 float leaf=0.,built=0.,height=0.;
 // Horizontal travel in metres. Rays near grazing incidence begin beyond
 // the wall edge to avoid intersecting the building that owns the window.
 for(int i=0;i<8;i++){
  float t=3.45+float(i)*(2.15+.37*float(i));
  vec3 p1=p+t*d;
  vec2 at=(p1.xy+vec2(1344.,864.))/vec2(3072.,2304.);
  vec2 h=textureLod(skyline,at,0.).gb*vec2(70.,24.);
  float e=1.-smoothstep(0.,.58,-p1.z);
  float tree=smoothstep(1.5,4.,p1.z)*smoothstep(-1.,1.,h.y-p1.z+fine*2.);
  leaf=max(leaf,(1.-built)*tree*e);
  float wall=smoothstep(.2,1.4,h.x-p1.z)*e;
  height=mix(height,p1.z,wall*(1.-built));
  built=max(built,wall);
 }
 vec3 facade=vec3(.47,.48,.46)+vec3(.045,.026,.01)*fine;
 facade*=.93+.07*cos(height*1.96);
 vec3 crown=vec3(.155,.222,.173)*(.97+fine*.33);
 bg=mix(bg,facade*daylight,built*.92);
 bg=mix(bg,crown*daylight,leaf*(.78+.12*detail));
 return bg;
}
vec3 glassView(vec3 p,vec3 d,vec3 light,float detail,float fine){
 vec3 bg=campusGlass(p,d,detail,fine);
 float face=mix(.27,.53,smoothstep(-.14,.44,d.z));
 return mix(light,bg,face+clamp(.04*fine,-.04,.04));
}
// Simulated interior bounce, registered to the facade instead of the
// camera. Keep lobby glazing dark enough for the raised signs to read.
vec3 eveningPane(vec3 c,vec3 p,vec3 n,vec3 v){
 float side=1.-smoothstep(.34,.8,abs(n.z));
 vec2 along=vec2(-n.y,n.x);
 if(along.x<0.)along=-along;
 float h=max(0.,p.z-.14);
 vec2 room=vec2(dot(p.xy,along)/3.73,h/3.55);
 vec2 cell=floor(room);
 float occ=hash(cell+vec2(6.7,12.9));
 float ambientRoom=.13+.87*smoothstep(.51,.81,occ);
 float tint=hash(cell+vec2(28.,.52));
 vec3 warm=mix(vec3(.805,.596,.404),vec3(.708,.716,.668),tint);
 vec2 loc=fract(room);
 float bounce=.62+.29*smoothstep(.04,.77,loc.y)+.09*cos(6.283*(loc.x-.5));
 float edge=min(min(loc.x,1.-loc.x),min(loc.y,1.-loc.y));
 bounce*=.39+.61*smoothstep(0.,.17,edge);
 float normalView=smoothstep(.02,.85,abs(dot(n,v)));
 float front=mix(.205,.60,smoothstep(3.85,6.45,h));
 return mix(c,warm,ambientRoom*front*side*bounce*mix(.38,1.,normalView));
}
// Thin metallic lettering, enamel and clearcoat. Keep ordinary building
// window lighting away from vehicle windscreens, including in low mode.
vec3 coated(int material,vec3 p,vec3 n,vec3 view,vec3 paint,vec3 shaded,float visible,float close,float grain){
 vec3 r=reflect(-view,n);
 float edge=1.-clamp(dot(n,view),0.,1.);
 float f=edge*edge*edge*edge;
 float s=clamp(dot(r,sun),0.,1.);
 float sunStrength=visible*(1.-night)*(1.-rain);
 vec3 chrome=sky(r);
 chrome=mix(vec3(.27,.255,.223)*(1.-night*.86),chrome,smoothstep(-.32,.08,r.z));
 if(material==11){
  vec3 reflected=glassView(p+.35*n,r,shaded*.84,close,grain);
  return mix(reflected,chrome,.09+.36*f)+sunStrength*.42*pow(s,185.)*vec3(1.,.95,.84);
 }
 if(material==9){
  vec3 gold=paint*(.58+.64*chrome);
  return mix(shaded,gold*(1.-night*.79),.24+.37*f)
       +mix(paint,vec3(1.,.97,.92),.46)*pow(s,39.)*.54*sunStrength;
 }
 float d=material==12?.081:.031;
 return mix(shaded,chrome,d+.28*f)+sunStrength*vec3(1.,.92,.78)*(material==12?.53:.25)*pow(s,material==12?145.:63.);
}

void fanstone(vec2 enu,float dst,vec3 grain,inout vec3 tint,inout vec3 N){
 mat2 axes=mat2(.93764649,.34759037,-.34759037,.93764649);
 vec2 p=(enu-vec2(46.31,-39.364))*axes;
 float footprint=max(length(dFdx(p)),length(dFdy(p)));
 float fade=(1.-smoothstep(.013,.052,footprint))*(1.-smoothstep(9.,32.,dst));
 // Match the mean of the paving including the grout when the joints vanish.
 tint*=vec3(.914,.894,.904)+.054*grain.b;
 if(fade<=0.)return;
 float col=floor(p.x/.84+.5);
 float x=p.x-.84*col;
 float toe=max(0.,abs(x)-.406);
 float radiusX=abs(x)-toe*toe/.028;
 float rise=sqrt(.545*.545-radiusX*radiusX);
 float row=(p.y+.545-rise+.0024*grain.b)/.098;
 float t=fract(row)-.5;
 float end=1.-smoothstep(.32,.42,abs(x));
 float ang=atan(x,rise+t*.098*end);
 float stone=ang/.21996207+.5*mod(floor(row),2.);
 // Small differences in stone width, tapering to the keystones.
 stone+=end*.065*(noise(vec2(col*8.+stone,floor(row)*1.53))-.5);
 vec2 joint=vec2((fract(stone+.5)-.5)*.11988,t*.098*rise/.545);
 // Distance to the nearest inside edge, including softened chipped corners.
 vec2 e=vec2(.05994,.049*rise/.545)-abs(joint);
 float dist=min(e.x,e.y)-.27*max(.013-e.x-e.y,0.)+.0031*grain.g;
 float aa=max(.0017,.48*footprint);
 float edge=1.-smoothstep(.0041-aa,.0041+aa,dist);
 float id=col*8.+floor(stone);
 float tone=hash(vec2(id,floor(row)))-.5;
 float red=hash(vec2(floor(row),id+17.))-.5;
 float face=1.041+.098*tone+.227*grain.r+.091*grain.g;
 vec3 warm=vec3(.035,-.013,-.041)*red;
 tint*=mix(vec3(1.),mix(vec3(face)+warm,vec3(.71+.155*grain.g),edge),fade);
 vec2 across=vec2(x,rise)/.545;
 vec2 bevel=e.x<e.y?sign(joint.x)*vec2(across.y,-across.x):sign(joint.y)*across;
 float rim=1.-smoothstep(.0008,.0041+aa,abs(dist-.005));
 N=normalize(N+fade*vec3(axes*bevel*(rim*.142*(1.-smoothstep(.002,.012,footprint)))+grain.xy*.089,0.));
}

void panelGrain(vec3 pt, vec3 n, float dist2, sampler2D grain, inout vec3 al){
 if(dist2>625.||abs(n.z)>.2||distance(al,vec3(136.,145.,148.)/255.)>.006)return;
 vec2 p=vec2(dot(pt.xy,vec2(-n.y,n.x)),pt.z);
 vec3 rough=texture(grain,p*.48).rgb-.5;
 vec3 fine=texture(grain,p*1.82).rgb-.5;
 vec3 drip=texture(grain,p*vec2(.144,.017)).rgb-.5;
 float leak=noise(p*vec2(2.7,.37))-.5;
 float s=fract((p.y-.42)/1.35);
 float aa=max(.002,fwidth(p.y)*.37);
 float joint=(1.-smoothstep(.00265-aa,.00265+aa,min(s,1.-s)))*min(1.,.003/aa);
 float base=1.-smoothstep(.1,1.04+leak*.3,p.y);
 float pits=smoothstep(.29,.47,rough.r);
 float variation=.12*rough.r+.08*rough.g+.065*rough.b+.14*fine.r+.056*fine.g-.22*pits;
 variation+=.065*leak+.105*drip.b+.048*drip.g-.16*joint-.12*base;
 al*=1.+(1.-smoothstep(60.,625.,dist2))*variation;
}
float visibility(vec3 N){
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
 DirectionalLightShadow s=directionalLightShadows[0];
 vec4 sc=vDirectionalShadowCoord[0];
 sc.z-=(.018*shadowExtent/90.)*(1.-abs(dot(N,sun)))/1800.;
 float shadow=getShadow(directionalShadowMap[0],s.shadowMapSize,s.shadowIntensity,s.shadowBias,s.shadowRadius,sc);
 float edge=max(abs(sc.x-.5),abs(sc.y-.5));
 return mix(shadow,1.,smoothstep(.44,.5,edge));
 #else
 return 1.;
 #endif
}
void main(){
 #include <logdepthbuf_fragment>
 int kind=int(pigment.w+.5);
 if(reflectMode==1&&(kind==3||pt.z<-.042))discard;
 vec3 eye=vec3(cameraPosition.x,-cameraPosition.z,cameraPosition.y);
 vec3 V=normalize(eye-pt);
 vec3 N=normalize(cross(dFdx(pt),dFdy(pt)));
 if(dot(N,V)<0.)N=-N;
 vec3 tint=pigment.rgb;
 float dst=length(eye-pt);
 vec4 atlas=texture(skyline,(pt.xy+vec2(1344.,864.))/vec2(3072.,2304.));
 float contact=atlas.r*(1.-smoothstep(.05,3.,pt.z));
 if(kind==16){
   vec2 scaled=pt.xy*.01;
   vec2 dist=abs(fract(scaled+.5)-.5);
   vec2 line=1.-smoothstep(vec2(.0),max(fwidth(scaled),vec2(.0001)),dist);
   vec3 paper=white?vec3(.868,.885,.874):vec3(.788,.826,.795);
   gl_FragColor=vec4(paper+max(line.x,line.y)*.033,1.);
   return;
 }
 if(white|| (atlasView && hazeRate>.5)){
   float vis=visibility(N);
   vec3 base=white?vec3(.975,.968,.935):tint;
   if(white&&kind==3)base=vec3(.48,.72,.75);
   else if(white&&kind==7)base=vec3(.785,.823,.793);
   else if(white&&kind==2)base=vec3(.645,.732,.679);
   else if(white&&kind==5)base=vec3(.674,.705,.719);
   else if(white&&pt.z<.13&&N.z>.8)base=vec3(.717,.737,.732);
   vec3 lighting=mix(vec3(.54,.582,.626),vec3(.733,.763,.802),.5+.5*N.z);
   lighting+=vec3(.35,.325,.277)*max(dot(N,sun),0.)*vis;
   gl_FragColor=vec4(base*lighting*(1.-contact*.21),1.);
   return;
 }
 vec2 uv=abs(N.z)>.7?pt.xy:vec2(abs(N.x)>.7?pt.y:pt.x,pt.z);
 vec3 al=tint;
 float closeup=1.-smoothstep(24.,125.,dst);
 // Filter the high frequency aggregate in screen space to prevent shimmer.
 vec3 pore=texture(grainMap,uv*.127).rgb-.5;
 float grit=pore.r;
 float micro=pore.g*.63+pore.b*.37;
 float grain=noise(uv*.32)-.5;
 float glossy=0.;
 float rim=1.-clamp(dot(N,V),0.,1.);
 // Uncoursed granite in the lake marker and its three low companions.
 if(kind==0 && dst<32. && (distance(al,vec3(.67843,.56863,.50196))<.008||distance(al,vec3(.65882,.57647,.50588))<.008)){
  float veins=noise(uv*3.4)-.5;
  float fleck=(noise(uv*36.)-.5)*(1.-smoothstep(.25,1.,length(fwidth(uv))*36.));
  al*=1.+.281*veins+.212*fleck+.39*micro+.24*grit;
  N=normalize(N+vec3(.19*micro,.13*grit,.23*fleck));
 }
 // Painted plaster, stone and metal all retain their source mesh colours.
 if(kind==0&&abs(N.z)<.4&&closeup>0.){
  panelGrain(pt,N,dst*dst,grainMap,al);
  float pale=smoothstep(.54,.86,al.g);
  float baseDirt=1.-smoothstep(0.,.83+.38*grain,pt.z);
  float runoff=noise(uv*vec2(3.4,.29))-.5;
  al*=1.+closeup*(.043*grit+.031*grain+.053*micro+.056*runoff*pale-.095*baseDirt*pale);
  al+=vec3(.016,.004,-.009)*grain;
 }
 if(kind==3){
 vec2 p=pt.xy;
 float wave=sin(p.y*3.+sin(p.x*.85)+tick*1.23)+.51*cos(p.x*1.87+p.y*3.7-tick*1.58);
 vec2 cap=texture(grainMap,p*vec2(.026,.081)+vec2(.005,-.019)*tick).gb-.5;
 vec2 slope=vec2(.017*wave,.023*sin(p.y*2.7-tick*1.12+noise(p*.7)*6.)+.01*wave);
 N=normalize(vec3(slope+cap*mix(.044,.108,rain),1.));
 al=mix(vec3(.104,.249,.226),al,.25+.15*grain);
 glossy=.96;
 }else if(kind==1){
 // Slight variation in the transmission of neighbouring glass panes.
 float waviness=noise(uv*.58)-.5;
 N=normalize(N+vec3(waviness,-waviness,pore.b)*vec3(.015,.015,.007));
 al*=.71+.15*grain+.058*micro;
 glossy=.67;
 }else if(kind==5){
 float mottling=noise(uv*1.48)-.5;
 al*=1.+closeup*(.153*grit+.141*micro+.092*mottling)+grain*.11;
 al=mix(al,al*vec3(1.045,1.013,.953),smoothstep(.34,.68,mottling+.25));
 N=normalize(N+vec3(pore.xy*.106*closeup,0.));
 glossy=rain*(.12+.58*smoothstep(.50,.69,noise(uv*.62)));
 }else if(kind==14){
 fanstone(pt.xy,dst,texture(grainMap,pt.xy*.824).rgb-.5,al,N);
 glossy=rain*(.09+.31*smoothstep(.4,.72,noise(uv*.62)));
 }else if(kind==13){
 // Fine upright, stack-bonded mosaic at the library. Derivatives fade
 // the joints before the tile pitch reaches one sample per screen pixel.
 vec2 st=vec2(dot(pt.xy,normalize(vec2(N.y,-N.x)+vec2(.0001))),pt.z)/vec2(.064,.212);
 vec2 fw=max(fwidth(st),vec2(.001));
 vec2 edgeDist=.5-abs(fract(st)-.5);
 vec2 lines=1.-smoothstep(vec2(.034,.011)-.46*fw,vec2(.034,.011)+.46*fw,edgeDist);
 float fade=1.-smoothstep(.17,.55,max(fw.x,fw.y));
 float tile=hash(floor(st))-.5;
 al*=1.+.046*grain+.047*micro*closeup+tile*fade*.109;
 al=mix(al,vec3(.75,.68,.61),.46*max(lines.x,lines.y)*fade*(1.-abs(N.z)));
 glossy=.018+rain*.1;
 }else if(kind==6){
 al*=1.+(grit*.086+.067*micro)*closeup+grain*.063;
 al*=1.-.097*(1.-smoothstep(.11,.92+.36*grain,pt.z));
 if(abs(N.z)<.3 && closeup>0. && quality>0.){
 vec2 scaled=uv*vec2(3.75,10.);
 // Take derivatives before staggering alternate courses. Fade unresolved
 // mortar to its mean coverage instead of switching individual bricks on/off.
 vec2 fw=max(.5*fwidth(scaled),vec2(.03));
 scaled.x+=.5*mod(floor(scaled.y),2.);
 vec2 seam=abs(fract(scaled)-.5);
 vec2 lines=smoothstep(vec2(.465)-fw,vec2(.465)+fw,seam)*min(vec2(1.),.055/fw);
 float mortar=mix(max(lines.x,lines.y),.135,smoothstep(.16,.48,max(fw.x,fw.y)));
 al=mix(al,vec3(.76,.73,.68),.29*mortar*(1.-smoothstep(5.,24.,dst)));
 }
 }else if(kind==7){
 al*=.97+grain*(.071+.14*closeup)+grit*.094*closeup+.095*(noise(uv*.074)-.5)+.12*(noise(uv*.029)-.5);
 }else if(kind==2){
 if(closeup>.08 && quality>0.){
  vec2 leaves=vec2(pt.x+.74*pt.y,pt.z-.61*pt.y+.32*pt.x);
  float cluster=noise(leaves*3.1);
  vec2 freq=leaves*vec2(13.,20.);
  float leaf=mix(noise(freq),.5,smoothstep(.3,1.,length(fwidth(freq))));
  float detail=.39*cluster+.61*leaf;
  al*=.86+.14*smoothstep(.23,.42,detail);
  al*=1.+closeup*(detail-.515)*1.15;
  N=normalize(N+closeup*vec3(leaf-.5,cluster-.5,grain)*1.17);
 }
 al*=1.+grit*.118*closeup+grain*.24;
 al*=mix(vec3(.84,.82,.85),vec3(1.065,1.045,.982),smoothstep(.5,9.,pt.z));
 N=normalize(N+vec3(0.,0.,.41));
 }

 float vis=night>.5?1.:visibility(N);
 float ndl=max(dot(N,sun),0.);
 if(kind==2)ndl=.165+.835*abs(dot(N,sun));
 vec3 direct=mix(vec3(1.,.94,.78),vec3(1.12,.60,.23),amber)*vis*ndl;
 vec3 ambient=mix(vec3(.23,.217,.196),vec3(.405,.508,.646),.5+.5*N.z);
 ambient*=mix(.7,1.,smoothstep(.05,2.3,pt.z)+max(N.z,0.)*(1.-smoothstep(.05,2.3,pt.z)));
 vec3 energy=mix(ambient+direct,vec3(.47,.52,.57)*(.78+.22*N.z),rain);
 energy=mix(energy,vec3(.071,.112,.205)*(.81+.19*N.z),night);

 energy+=atlas.a*night*vec3(1.2,.63,.18)*(1.-smoothstep(.15,6.,pt.z));
 if(kind==2){
  float transmission=pow(max(dot(-V,sun),0.),3.)*vis*(1.-night)*(1.-rain);
  energy+=vec3(.52,.39,.12)*transmission;
 }
 vec3 c=al*sqrt(max(energy,vec3(0)))*(1.-.40*contact);
 if(kind==5||kind==14){
  float sheen=.014+.121*rim*rim;
  c+=sheen*vec3(.84,.90,1.)*(1.-.87*night)*(1.-.73*contact)*(.81+micro*.28);
 }
 if(kind==3)c*=1.-.14*contact;
 if(kind>=9 && kind<=12)c=coated(kind,pt,N,V,al,c,vis,closeup,micro);
 if(kind==1||kind==3||glossy>.0){
 vec3 refl=reflect(-V,N);
 float fresnel=.18+.82*pow(1.-max(0.,dot(N,V)),4.);
 vec3 reflCol=sky(refl);
 if(refl.z<.04)reflCol*=mix(.42,1.,smoothstep(-.15,.04,refl.z));
 if(reflectMode==2 && kind==3){
    vec2 uvMirror=gl_FragCoord.xy/resolution;
    uvMirror.y=1.-uvMirror.y;
    vec3 mirrored=texture(lake,clamp(uvMirror+N.xy*.146,vec2(.002),vec2(.998))).rgb;
    reflCol=mix(reflCol,mirrored,.87);
 }
 if(kind==1){
  float fine=noise(uv*6.)-.5;
  vec3 proxy=glassView(pt+N*.9,refl,c,closeup,fine);
  c=mix(proxy,reflCol,.31*fresnel);
 }else if(kind==3){
  c=mix(c,reflCol,clamp(.315+.64*fresnel,.31,.93));
 }else c=mix(c,reflCol,glossy*(.35+.65*fresnel));
 c+=vec3(1.,.89,.66)*glossy*vis*pow(max(dot(refl,sun),0.),128.)*(1.-rain)*(1.-night);
 if(kind==1 && night>.5)c=eveningPane(c,pt,N,V);
 }
 if(kind==4)c=mix(c,vec3(1.7,1.13,.53),night+rain*.24);

 float haze=atlasView?0.:1.-exp(-dst*hazeRate);
 c=mix(c,horizon(),haze);
 c=film(c);
 float y=dot(c,vec3(.24,.68,.08));
 vec3 bias=mix(vec3(-.008,.008,.021),vec3(.04,.025,-.01),smoothstep(.19,.8,y));
 vec3 graded=(mix(vec3(y),c,.95)-.36)*1.09+.367+bias;
 gl_FragColor=vec4(clamp(mix(c,graded,.71*(1.-night)),0.,1.),1.);
}
