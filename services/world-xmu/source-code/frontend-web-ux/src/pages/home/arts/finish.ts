import { BoxGeometry, Color, CylinderGeometry, MeshLambertMaterial } from "three";
import { noise } from "../noise";
import { studyLight } from "../light-study";

// Finish only the Arts construction batches. Derive texture coordinates in
// metres from the instance axes, so dissimilar bays do not stretch the grain.
const rgb = (hex: string) =>
  "vec3(" +
  new Color(hex)
    .toArray()
    .map((v) => v.toFixed(6))
    .join(",") +
  ")";
const stone = ["#af9981", "#a28a72", "#b5a18d", "#998573", "#beaa94", "#96816e"];
const varyings = `
varying vec3 artPosition;
varying vec4 artPanel;
`;
const sampleSurface = `
uniform sampler2D artGrain;
uniform float amberWeight, nightWeight;
uniform vec3 keyDirection;
float artField(vec2 p) {return texture2D(artGrain,p/256.).r;}
float artEdge(vec2 uv,float width) {
 vec2 d=abs(fract(uv+.5)-.5);
 vec2 dd=max(fwidth(uv),vec2(.0004));
 vec2 mask=(1.-smoothstep(vec2(width),vec2(width)+dd,d))*clamp(vec2(width*2.)/dd,0.,1.);
 return max(mask.x,mask.y);
}
bool artIs(vec3 a,vec3 b){return dot(a-b,a-b)<.0000008;}
float footprintShade(vec2 local, vec2 radii){
 vec2 q=local/radii;
 return exp(-dot(q,q)*1.74);
}
`;
const fragment = `
 #include <emissivemap_fragment>
 vec3 ink=diffuseColor.rgb;
 vec3 norm=inverseTransformDirection(normal,viewMatrix);
 vec3 p=artPosition;
 vec3 eye=normalize(cameraPosition-p);
 float upness=abs(norm.y);
 vec2 uv=artPanel.xy;
 vec2 a=artPanel.zw;
 vec2 flatUV=p.xz-vec2(477.,387.);
 vec2 northUV=vec2(dot(flatUV,vec2(.99885,-.04798)),dot(flatUV,vec2(.04798,.99885)));
 vec2 westUV=vec2(dot(flatUV,vec2(.99865,.05198)),dot(flatUV,vec2(-.05198,.99865)));
 vec2 floorUV=flatUV.y>0.?westUV:northUV;
 vec2 lecture=northUV-vec2(.1767,-.4368);
 float height=p.y-22.28;
 bool inLecture=abs(lecture.x-35.32)<4.49&&abs(lecture.y+25.25)<7.63&&height>-.01&&height<5.59;
 float coarse=artField(uv*2.2);
 float fine=artField(uv*116. + coarse*.33);
 float patina=artField(vec2(uv.x*9.6,uv.y*1.45));
 float depthFall=1.-smoothstep(35.,105.,length(cameraPosition-p));
 float lip=min(a.x-abs(uv.x),a.y-abs(uv.y));
 float edge=mix(.9,1.,smoothstep(0.,.027,lip));
 vec3 reflected=reflect(-eye,norm);
 float rim=pow(1.-max(0.,dot(eye,norm)),4.);
 float shininess=.0;
 float yDeck=mod(p.y-22.28+.013,3.84);
 bool vertical=upness<.02;
 bool panel=max(a.x,a.y)>.72;
 bool lamp=artIs(ink,${rgb("#fff4d1")});
 bool displayFace=artIs(ink,${rgb("#94babc")});
 bool pane=artIs(ink,${rgb("#547688")})||artIs(ink,${rgb("#2c465e")})||artIs(ink,${rgb("#3b545f")})||artIs(ink,${rgb("#324651")});
 bool pad=artIs(ink,${rgb("#762638")})||artIs(ink,${rgb("#aa343e")})||artIs(ink,${rgb("#9a3039")});
 bool folded=artIs(ink,${rgb("#72222f")})||artIs(ink,${rgb("#992a34")});
 bool veneer=artIs(ink,${rgb("#582922")}) || artIs(ink,${rgb("#51291f")});
 float viewCos=clamp(dot(norm,eye),0.,1.);
 if (pad||folded||artIs(ink,${rgb("#8b2930")})) {
   // Velvet changes value with pile direction. Filter the short weave
   // before it turns into moire in a long view down the audience rake.
   float nap=artField(uv*vec2(114.,53.)+coarse*.9);
   vec2 cycles=uv*vec2(368.,289.);
   float weave=sin(cycles.x*6.283)*sin(cycles.y*6.283);
   float visible=1.-smoothstep(.14,.65,length(fwidth(cycles)));
   float seam=0.;
   if(pad){
     float centre=(uv.y+.034)*15.9;
     seam=(1.-smoothstep(.014,.06+fwidth(centre)*.45,abs(fract(centre+.5)-.5)))
       *(1.-smoothstep(.064,.115,abs(uv.y+.034)))*(1.-smoothstep(.128,.19,abs(uv.x)));
   }
   float soft=.89+.24*(nap-.5)+.115*weave*visible-.39*seam;
   diffuseColor.rgb*=soft;
   float sheen=pow(1.-viewCos,2.4)*(.23+.17*fine);
   totalEmissiveRadiance+=ink*vec3(.29,.17,.2)*soft + vec3(.40,.145,.13)*sheen;
   if(pad||folded){
     float occlusion=smoothstep(-a.y,.59*a.y,uv.y);
     diffuseColor.rgb*=.53+.58*occlusion;
     totalEmissiveRadiance+=ink*occlusion*.11;
   }
 } else if(veneer||artIs(ink,${rgb("#ada8a1")})){
   float streak=artField(vec2(uv.x*9.,uv.y*167.+.96*coarse));
   diffuseColor.rgb*=.86+.25*streak;
   float strip=smoothstep(.40,.93,reflected.y);
   float gleam=pow(max(dot(reflected,normalize(vec3(.22,.96,-.06))),0.),23.);
   totalEmissiveRadiance+=vec3(1.,.74,.48)*(.22*strip+.42*gleam+.16*rim)*(veneer?.46:.54);
   if(!veneer)totalEmissiveRadiance+=vec3(.066,.057,.043)*viewCos;
 } else if(artIs(ink,${rgb("#ffe0a8")})){
   totalEmissiveRadiance+=vec3(1.52,.77,.36);
 } else if(artIs(ink,${rgb("#b7344b")})){
   totalEmissiveRadiance+=vec3(.32,.03,.045)*(.77+.26*coarse);
 } else if (lamp) {
   totalEmissiveRadiance+=vec3(1.05,.865,.60);
 } else if(displayFace&&inLecture&&a.x>3.&&a.y>1.) {
   // A projected staff, notation and controls in a single plane. Use the
   // screen's own coordinates so the strokes survive an oblique view.
   vec2 f=uv/a;
   vec3 page=mix(vec3(.014,.083,.43),vec3(.021,.29,.84),.5+.5*f.y);
   float column=floor((f.x+.75)*8.);
   float bar=(fract((f.x+.75)*8.)-.5)*.125;
   float noteY=.087*floor(.5+1.8*sin(column*1.57));
   vec2 tip=vec2(bar,(f.y+.08-noteY)*.45);
   float head=1.-smoothstep(.013,.02+fwidth(f.x),length(tip*vec2(.86,1.2)));
   float stem=(1.-smoothstep(.002,.004+fwidth(f.x),abs(tip.x-.015)))*step(.0,tip.y)*step(tip.y,.12);
   float l=(f.y+.08)/.087;
   float staff=(1.-smoothstep(.034,.042+fwidth(l),abs(fract(l+.5)-.5)))*step(abs(l),2.34);
   float note=max(max(head,stem),staff*.56)*step(abs(f.x),.75);
   page=mix(page,vec3(.63,.87,.97),note);
   if(f.y>.70) page=vec3(.025,.06,.12);
   if(f.y>.77||f.y<-.924) page=vec3(.84,.89,.94);
   if(f.y>.8&&f.y<.92&&f.x<-.39&&fract(13.*f.x)>.39) page=vec3(.21,.43,.55);
   if(abs(f.x)>.83&&f.y<.70&&f.y>-.925)page*=.41;
   diffuseColor.rgb*=.018;
   totalEmissiveRadiance+=page;
 } else if(displayFace) {
   float gradient=smoothstep(-1.,1.,uv.y/max(a.y,.05));
   totalEmissiveRadiance+=mix(vec3(.02,.089,.163),vec3(.14,.39,.52),gradient);
 } else if(artIs(ink,${rgb("#526061")})){
   float room=smoothstep(.07,.46,reflected.y);
   float reflectedLight=exp(-6.*abs(reflected.y-.27))*(.58+.22*coarse);
   diffuseColor.rgb*=.82;
   totalEmissiveRadiance+=mix(vec3(.08,.055,.045),vec3(.17,.19,.216),room)*(.21+reflectedLight);
 } else if(pane || artIs(ink,${rgb("#b5d5c7")})) {
   // Faint sky reflection on the opaque panes. Real openings (especially
   // in the café and bridge) retain geometric sight lines to the sea.
   float sky=smoothstep(-.08,.34,reflected.y+.035*coarse);
   vec3 mirror=mix(vec3(.028,.064,.063),vec3(.32,.47,.59),sky);
   mirror=mix(mirror,vec3(.45,.235,.14),amberWeight*.6);
   mirror*=1.-.93*nightWeight;
   float blind=artEdge(vec2(uv.x*.003+.45,uv.y*7.4),.048);
   diffuseColor.rgb*=.68-.12*blind+.15*coarse;
   totalEmissiveRadiance+=mirror*(.22+rim*.44);
   if(pane&&nightWeight>.1) totalEmissiveRadiance+=vec3(.68,.38,.16)*step(.53,artField(floor(p.xz/4.)+floor(p.y*.26)))*.74;
   shininess=.24;
 } else if(artIs(ink,${rgb("#a5a198")})||artIs(ink,${rgb("#9e9a90")})||artIs(ink,${rgb("#ada99e")})) {
   vec2 face=vec2(dot(p.xz-vec2(456.,373.),vec2(.87274,.48818)),p.y-26.12);
   float fleck=artField(face*198.+coarse*.87);
   float lichen=artField(face*2.33+patina*.8);
   float fracture=abs(face.y-.31*face.x-2.74+.27*lichen+.085*coarse);
   float stain=artField(face*vec2(5.,1.21)+lichen*.8);
   float salt=artField(face*25.+fine*.37);
   float foot=1.-smoothstep(.02,.7,face.y+stain*.36);
   float seep=1.-smoothstep(.04,.49,abs(face.x-1.282+(stain-.49)*.23-.27*face.y));
   float groove=1.-smoothstep(.004,.023+fwidth(fracture),fracture);
   diffuseColor.rgb*=.59+.21*lichen+.29*fleck+.24*(salt-.5)+.17*stain-.37*groove;
   diffuseColor.rgb*=1.-.33*foot-.38*seep;
   diffuseColor.rgb*=mix(vec3(.55,.51,.48),vec3(1.,.94,.895),smoothstep(.0,.58,face.y));
 } else if((vertical&&artIs(ink,${rgb("#c7c3b6")}))||${stone.map((c) => "artIs(ink," + rgb(c) + ")").join("||")}) {
   // Hand-set diagonal granite facing. The grouted joint is in true wall
   // coordinates, independent of the small planes used to round the return.
   if(artIs(ink,${rgb("#c7c3b6")})) diffuseColor.rgb=${rgb("#a28a72")};
   float u=artIs(ink,${rgb("#96816e")})?length(p.xz-vec2(458.,380.1)):dot(p.xz,vec2(norm.z,-norm.x));
   vec2 q=vec2(u+p.y,u-p.y)*1.25;
   q.x+=.5*mod(floor(q.y),2.);
   float block=artField(floor(q)+.5);
   float joint=artEdge(q,.028);
   diffuseColor.rgb*=mix(.77+.43*block+.27*(fine-.5),.31,joint*.87);
 } else if(artIs(ink,${rgb("#b3b3ab")})||artIs(ink,${rgb("#91918b")})||artIs(ink,${rgb("#c3c1b6")})) {
   vec2 offset=p.xz-vec2(458.,380.1);
   float radius=length(offset);
   float stepID=floor((p.y-17.)/.165+.004);
   float joints=artEdge(vec2(atan(offset.x,offset.y)*max(1.,floor(radius))*.76+.5*mod(stepID,2.),.5),.007);
   diffuseColor.rgb*=.982+.06*(fine-.5)+.076*(coarse-.5)-.165*joints;
   shininess=.035;
 } else if(artIs(ink,${rgb("#a45946")})||artIs(ink,${rgb("#924432")})||artIs(ink,${rgb("#ab7062")})) {
   vec2 courses=vertical ? vec2(atan(p.z-398.09,p.x-493.486)*26.25,p.y*10.3) : northUV*2.4;
   courses.x+=.5*mod(floor(courses.y),2.);
   float wear=artField(floor(courses)+.5);
   diffuseColor.rgb*=.92+.31*(wear-.5)+.12*fine+.065*artEdge(courses,.024);
 } else if(ink.r>ink.g*1.39 && ink.b<ink.g*.79 && ink.r>.102 && ink.g>.042) {
   vec2 wood=uv;
   if(upness>.96&&panel)wood=floorUV.yx;
   else if(a.x>a.y)wood=wood.yx;
   vec2 board=wood*vec2(7.65,.59);
   board.y+=floor(board.x)*.3819;
   float fiber=artField(wood*vec2(242.,8.8)+patina*1.6);
   float line=artEdge(board,.006);
   diffuseColor.rgb*=.9+(fiber-.5)*.21+artField(floor(board)+.5)*.2;
   if(panel&&min(a.x,a.y)>.31)diffuseColor.rgb*=1.-line*.17;
   shininess=.035;
 } else if(min(ink.g,ink.b)>.28 && panel) {
   if(vertical) {
     float joint=artEdge(vec2(dot(p.xz,vec2(norm.z,-norm.x)),p.y)*11.1,.014);
     diffuseColor.rgb*=1.-.086*joint*depthFall+.045*(patina-.5)+.026*(fine-.5);
     diffuseColor.rgb*=mix(.82,1.,smoothstep(.0,.34,min(yDeck,3.84-yDeck)));
   }else if(norm.y>.95){
     float joint=artEdge(floorUV/vec2(.72,.48),.004);
     diffuseColor.rgb*=.97+.05*coarse-.135*joint+.08*(fine-.5);
     shininess=.02;
   }
 } else if(max(ink.r,ink.g)<.05){
   shininess=.17;
 } else diffuseColor.rgb*=.99+.03*fine;
 diffuseColor.rgb*=mix(1.,edge,depthFall*.74);
 // D's high, exposed parapet retains darker bands of run-off at its
 // foot. Keep stains on the roof and out of the piano rooms below.
 if(p.y>37.61 && northUV.x>51.3 && northUV.x<61.4) {
   float cloud=artField(floorUV*.76)+.43*artField(floorUV*4.9);
   if(vertical && (artIs(ink,${rgb("#d3d3c9")})||artIs(ink,${rgb("#deded5")}))){
     float rain=artField(vec2(uv.x*9.2,uv.y*1.2))*.47+.38*patina+.15*coarse;
     float h=p.y-37.64;
     float wet=1.-smoothstep(.03,.66,h+.34*(.54-rain));
     // Water collects below the exposed cap. Wind-driven run-off clusters
     // into patches of unequal area, with longer tails at the mortar joints.
     vec2 face=vec2(uv.x,h);
     float band=artField(face*vec2(1.22,1.75)+rain*.56);
     float mottled=artField(face*vec2(7.2,6.1)+.9*band);
     float streak=artField(face*vec2(33.,2.8)+.4*mottled);
     float mask=.37*band+.18*rain+.17*mottled+.12*streak+.08*fine+.08*coarse;
     float cap=smoothstep(1.27,1.74,h+.19*(rain-.48));
     float algae=smoothstep(.392,.63,mask+.083*cap+.085*(rain-.54));
     algae*=smoothstep(.24,.84,h+.52*(mask-.37));
     diffuseColor.rgb*=.986-.76*wet*(.27+rain)+.19*(rain-.6)-.18*cap;
     diffuseColor.rgb*=mix(vec3(1.),vec3(.201,.223,.164),algae);
   }else if(artIs(ink,${rgb("#696b62")})) {
     diffuseColor.rgb*=.73+.38*cloud+.17*(fine-.5)-artEdge(floorUV*.46,.009)*.22;
   }
 }
 // Ground contact for the rock bed, tree surrounds and bridge columns.
 if(norm.y>.94 && p.z>358. && p.z<399. && p.x>438. && p.x<474.) {
    float shadow=0.;
    if(abs(p.y-26.12)<.055){
       vec2 block=p.xz*vec2(2.57,2.53);
       float joint=artEdge(block+vec2(0.,.38),.0063);
       diffuseColor.rgb*=.935+.11*artField(floor(block)+.5)-joint*.34+.12*(fine-.5);
       shadow=.8*footprintShade(p.xz-vec2(456.8,373.1),vec2(3.96,3.84));
       shadow+=.60*footprintShade(northUV-vec2(-21.42,-18.99),vec2(3.7,3.7));
       shadow+=.51*footprintShade(p.xz-vec2(467.49,371.30),vec2(2.97,2.95));
    } else if(abs(p.y-22.28)<.055) {
       shadow=.53*footprintShade(northUV-vec2(-25.62,-26.25),vec2(4.26,4.26));
       shadow+=.57*footprintShade(p.xz-vec2(463.1,396.4),vec2(4.6,3.86));
    }
    diffuseColor.rgb*=1.-min(.74,shadow);
 }
 if(inLecture) {
   float front=smoothstep(22.,32.,-lecture.y);
   float wall=1.-smoothstep(0.,.62,min(4.47-abs(lecture.x-35.32),7.62-abs(lecture.y+25.25)));
   float wash=exp(-.41*abs(4.74-height))*wall;
   float white=step(5.28,height)*step(.88,-norm.y);
   float wood=step(1.39*ink.g,ink.r)*step(.05,ink.g);
   totalEmissiveRadiance+=ink*vec3(1.,.94,.89)*(.048+.53*white+.25*wash+.19*wood*front);
   if(height<.03&&norm.y>.94) {
     float rearmost=-28.62+1.22*clamp(floor(.5+(lecture.y+28.62)/1.22),0.,7.);
     diffuseColor.rgb*=1.-.54*footprintShade(lecture-vec2(35.28,rearmost),vec2(3.27,.435));
   }
 }
 // Bake a strip of bounced light beneath the cove and soft pools from
 // downlights on the acoustic panels without a lamp per seat or fixture.
 vec2 theatre=westUV-vec2(.132,-.452);
 if(abs(theatre.x-14.)<10.24&&theatre.y>5.11&&theatre.y<32.73&&p.y>26.105&&p.y<33.646) {
   float wallGap=min(min(10.05-abs(theatre.x-14.),theatre.y-5.32),32.58-theatre.y);
   float h=p.y-26.12;
   float depth=max(7.12-h,.0);
   float wallMask=1.-smoothstep(.17,.74,wallGap);
   float along=(abs(theatre.x-14.)>9.65?theatre.y:theatre.x);
   float d=abs(fract((along+.28)/2.69)-.5);
   float glow=exp(-d*d*35./(.3+depth*.89))*exp(-.36*abs(depth-1.32));
   float cove=exp(-2.42*abs(depth-.225));
   vec3 amber=vec3(1.,.745,.49);
   float overhead=.04+wallMask*(.39+.61*glow+1.46*cove);
   float boards=step(.93,norm.y)*step(theatre.y,15.3)*(1.-smoothstep(.69,1.71,h));
   overhead+=boards*(.16+.24*smoothstep(.0,3.,wallGap));
   float ceilingLight=step(6.88,h)*step(.92,-norm.y);
   float channel=smoothstep(6.922,7.19,h);
   overhead+=ceilingLight*(.19+.47*channel);
   totalEmissiveRadiance+=amber*ink*overhead+vec3(.57,.286,.094)*cove*wallMask;
   if(norm.y>.98 && abs(h-.6)<.028 && theatre.y<18.6) {
     // Short-range diffuse occlusion from the raised instruments and
     // fixed two rows of music stands, not additional shadow maps.
     vec2 q=theatre;
     vec2 grand=q-vec2(9.22,11.13);
     grand=mat2(.887,.462,-.462,.887)*grand;
     float shadow=footprintShade(grand+vec2(.12,1.07),vec2(1.03,1.64))*.76;
     shadow+=footprintShade(grand-vec2(0.,.71),vec2(.52,.32))*.64;
     shadow+=footprintShade(q-vec2(7.19,8.37),vec2(.77,.51))*.7;
     vec2 seat=q-vec2(12.88,11.55);
     seat.x-=2.25*clamp(floor(.5+seat.x/2.25),0.,3.);
     vec2 rear=q-vec2(12.56,9.08);
     rear.x-=2.18*clamp(floor(.5+rear.x/2.18),0.,2.);
     shadow+=.64*(footprintShade(seat,vec2(.46,.48))+footprintShade(rear,vec2(.46,.48)));
     float indirect=1.-min(.78,shadow);
     diffuseColor.rgb*=indirect;
     totalEmissiveRadiance*=indirect;
   }
 }
 float insideWing=smoothstep(338.,343.,p.z)*(1.-smoothstep(427.,434.,p.z))*smoothstep(466.,476.,p.x);
 float indoor=insideWing*(1.-smoothstep(32.,39.,p.y));
 float warm=indoor*(.095+.23*nightWeight+.063*amberWeight);
 totalEmissiveRadiance+=ink*vec3(1.,.84,.72)*warm;
 totalEmissiveRadiance+=ink*(.04+.045*max(-norm.y,0.))*(1.-nightWeight);
 totalEmissiveRadiance+=shininess*(.5*rim+pow(max(0.,dot(reflected,keyDirection)),42.))*(1.-nightWeight);
`;

function finish() {
  const mat = new MeshLambertMaterial();
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { ...studyLight, artGrain: { value: noise } });
    shader.vertexShader =
      varyings +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
   #include <project_vertex>
   vec3 dim=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   vec3 metres=position*dim;
   artPosition=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
   artPanel=abs(normal.y)>.7 ? vec4(metres.xz,dim.xz*.5) :
    (abs(normal.x)>.7?vec4(metres.zy,dim.zy*.5):vec4(metres.xy,dim.xy*.5));
  `,
      );
    shader.fragmentShader =
      varyings +
      sampleSurface +
      shader.fragmentShader.replace("#include <emissivemap_fragment>", fragment);
  };
  mat.customProgramCacheKey = () => "arts-materials-v6";
  return mat;
}
export const artsBox = new BoxGeometry();
export const artsPost = new CylinderGeometry(1, 1, 1, 12);
export const artsDrum = new CylinderGeometry(1, 1, 1, 36);
artsBox.userData.finish = artsPost.userData.finish = artsDrum.userData.finish = finish();
