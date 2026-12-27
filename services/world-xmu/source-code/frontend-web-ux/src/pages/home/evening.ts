// Full azimuth sky and water share the directional light. Directions are
// east, up, south. The sun is above the west-southwest horizon in winter.
export const eveningSky = `
 if (amberWeight>.001) {
   float height=max(0.,dir.y);
   float angle=length(dir-sun);
   float glow=exp(-3.15*angle);
   float band=exp(-6.7*height);
   vec3 azimuth=mix(vec3(.216,.278,.351),vec3(1.,.405,.164),pow(glare,3.));
   vec3 dusk=mix(vec3(.038,.072,.176),vec3(.204,.263,.461),1.-smoothstep(.13,.58,height));
   dusk=mix(dusk,azimuth,band);
   dusk+=vec3(.38,.183,.066)*exp(-9.*abs(height-.079))*pow(glare,1.8);
   // Filtered, wind-sheared layers. Distinct altitudes preserve a stable
   // horizon and move at separate angular speeds when the player turns.
   vec2 q=dir.xz/(height+.078);
   vec2 uv1=mat2(.906,.423,-.423,.906)*q;
   uv1.x+=time*.0018;
   vec2 high=uv1*vec2(1.45,5.7);
   float wisp=fbm(high+vec2(0.,field*2.9));
   float cover=fbm(uv1*vec2(2.1,3.4)+vec2(field*2.1,wisp*1.9-time*.007));
   float farBank=fbm(dir.xz*vec2(21.,19.)+vec2(4.,height*75.));
   float thin=smoothstep(.44,.725,wisp)*smoothstep(0.,.15,height);
   vec3 tint=mix(vec3(.52,.292,.257),vec3(1.18,.49,.223),pow(glare,.8));
   vec3 vapor=mix(tint,vec3(.366,.384,.497),smoothstep(.09,.53,height));
   dusk=mix(dusk,vapor,.64*thin);
   float depth=smoothstep(.444,.738,cover);
   float mass=smoothstep(.491,.574,cover)*smoothstep(0.,.095,height);
   float edge=smoothstep(.43,.536,cover)*(1.-smoothstep(.523,.61,cover));
   vec3 under=mix(vec3(.136,.156,.245),vec3(.318,.223,.251),glare);
   vec3 haze=mix(under,vec3(.24,.308,.393),smoothstep(.03,.295,height));
   vec3 rain=mix(tint,haze,.16+.86*depth);
   rain+=vec3(.56,.22,.063)*edge*glow;
   // The warm lower edges catch sunlight beneath a cooler cloud bank.
   // Broad, backlit filaments above it move with the upper wind field.
   float lowLight=exp(-5.7*abs(height-.205))*pow(glare,1.22);
   float threads=fbm(high*vec2(1.8,2.45)+vec2(wisp*1.72,cover*3.9));
   float stream=smoothstep(.47,.73,threads*.58+wisp*.42);
   dusk+=vec3(.47,.072,.041)*lowLight*(.39+.61*stream);
   rain=mix(rain,vec3(.136,.104,.196),.35*depth);
   rain+=vec3(.76,.213,.065)*lowLight*edge*(.48+.86*threads);
   dusk=mix(dusk,rain,.84*mass);
   float remote=smoothstep(.46,.715,farBank-height*.72);
   dusk=mix(dusk,under+glow*vec3(.62,.27,.1),remote*(1.-smoothstep(.016,.106,height))*.75);
   // Photographed high cloud is fixed in azimuth; the low wind layer
   // remains procedural and animated. The same sky feeds the planar mirror.
   if(sunsetSky){
     vec3 photo=skyColor(dir,dusk);
     dusk=mix(dusk,photo,.82);
     dusk+=vec3(.19,.035,.012)*lowLight*daylightMix;
   }
   float veil=1.-.65*mass-.41*remote*(1.-smoothstep(0.,.065,height));
   vec3 bloom=vec3(1.,.59,.236)*(glow*.378+exp(-17.*angle)*.77+exp(-58.*angle)*.71);
   float pixel=max(fwidth(angle),.00027);
   float disc=1.-smoothstep(.00464-pixel,.00464+pixel,angle);
   dusk+=(bloom+vec3(4.,3.5,1.94)*disc)*max(.1,veil);
   dusk=mix(vec3(.416,.281,.25)+glow*vec3(.44,.115,.016),dusk,smoothstep(-.015,.011,dir.y));
   col=mix(col,dusk,amberWeight);
 }
`;

// After the disk has gone below the sea, the last warm light overlaps
// a cool cloud bank. This is a world-space sky, also used looking inland.
export const afterglowSky = `
 if (afterglowWeight>.5) {
   float h=max(dir.y,0.);
   float west=pow(glare,3.);
   float band=exp(-9.6*abs(h-.042));
   vec3 zenith=mix(vec3(.094,.184,.244),vec3(.024,.073,.139),smoothstep(.12,.74,h));
   vec3 ember=mix(vec3(.722,.411,.165),vec3(1.19,.344,.088),west);
   vec3 late=mix(zenith,ember,band*.85);
   late+=vec3(.15,.046,.035)*exp(-14.*abs(h-.152))*(.4+.6*west);
   // Perspective and shear both increase toward the horizon. Use a
   // second, broader field to break up repetition in the far cloud layer.
   vec2 sky=dir.xz/(h+.165);
   vec2 shear=mat2(.93,-.36,.36,.93)*sky;
   shear.y+=time*.0023;
   float veil=fbm(shear*vec2(1.67,2.4)+field*.33);
   float cloud=fbm(shear*vec2(1.84,3.3)+vec2(1.7*veil,.41*field));
   float wisps=fbm(shear*vec2(3.7,8.9)+vec2(1.2*cloud,3.1*veil));
   float mass=cloud*.62+veil*.27+wisps*.11;
   float edge=smoothstep(.37,.493,mass)*(1.-smoothstep(.45,.57,mass));
   float cover=smoothstep(.337,.63,mass)*smoothstep(.007,.162,h+.025*wisps);
   vec3 bank=mix(vec3(.114,.213,.264),vec3(.021,.054,.091),smoothstep(.32,.66,mass));
   bank+=vec3(.277,.125,.067)*edge*(.32+west)*exp(-4.5*h);
   late=mix(late,bank,cover);
   float nearSea=fbm(dir.xz*vec2(19.,31.)+vec2(h*96.,time*.0018));
   late=mix(late,vec3(.103,.138,.165),.92*smoothstep(.45,.78,nearSea)*(1.-smoothstep(.012,.114,h)));
   col=mix(vec3(.098,.129,.164),late,smoothstep(-.012,.041,dir.y));
 }
`;

// The existing coastline is fixed for collisions. Only the shading normal
// oscillates. Attenuate unresolved wave facets before evaluating the glint.
export const eveningSea = `
 if(!inland && amberWeight>.001){
   vec3 toward=normalize(cameraPosition-pos);
   float range=length(pos-cameraPosition);
   float footprint=max(length(dFdx(p)),length(dFdy(p)));
   float resolved=1.-smoothstep(.46,5.1,footprint);
   vec2 wind=vec2(.84,.5426);
   vec2 pq=vec2(dot(p,wind),dot(p,vec2(-wind.y,wind.x)));
   vec2 micro=vec2(f-.5,g-.5);
   float gust=fbm(pq*vec2(.044,.11)+vec2(time*.039,0.));
   vec2 crinkle=vec2(sin(pq.x*1.07+time*.91+gust*3.7),cos(pq.y*.58-time*1.11));
   // At a shallow angle a single periodic normal produces straight
   // bands all the way to the horizon. Vary its phase with the wind
   // field and filter each wavelength against the projected pixel.
   vec2 broad=pq*vec2(.008,.026)+vec2(.018,-.004)*time;
   float field=n(broad)*.58+n(broad*2.3+vec2(17.4,12.8))*.42;
   vec2 phase=pq*vec2(.142,.088)+vec2(.93,.66)*time+vec2(field,gust)*11.;
   vec2 swellD=vec2(cos(phase.x),sin(phase.y))*(1.-smoothstep(1.7,14.,footprint));
   vec2 tilt=(crinkle*.021+micro*.12)*resolved+swellD*.013;
   vec3 N=normalize(vec3(dot(tilt,wind),1.,dot(tilt,vec2(-wind.y,wind.x))));
   vec3 reflection=reflect(-toward,N);
   float skyElevation=clamp(abs(reflection.y),0.,1.);
   float fresnelWater=.0204+.9796*pow(1.-clamp(dot(toward,N),0.,1.),5.);
   float sheen=max(0.,dot(reflection,keyDirection));
   float gleam=pow(sheen,420.+1340.*resolved);
   float roughSun=pow(max(0.,dot(normalize(reflection.xz),normalize(keyDirection.xz))),69.);
   vec3 smoke=mix(vec3(.057,.097,.162),vec3(.48,.217,.148),pow(sheen,6.));
   vec3 reflected=mix(smoke,vec3(.087,.145,.238),smoothstep(.034,.32,skyElevation));
   vec3 deep=mix(vec3(.024,.062,.098),vec3(.07,.107,.132),gust);
   vec3 evening=mix(deep,reflected,.23+.69*fresnelWater);
   evening*=.76+.26*gust+.19*field+.035*swellD.y+.32*micro.y;
   evening+=vec3(1.,.502,.173)*(gleam*(.64+1.3*resolved)+roughSun*(.041+.32*pow(gust,3.)));
   float distant=smoothstep(520.,3300.,range);
   evening=mix(evening,smoke+vec3(.075,.037,.047),distant*.79);
   col=mix(col,evening,amberWeight*smoothstep(10.,63.,d));
 } else if (!inland && afterglowWeight>.5) {
   vec3 look=normalize(pos-cameraPosition);
   float west=pow(max(0.,dot(normalize(look.xz),normalize(keyDirection.xz))),9.);
   float slope=abs(look.y);
   float warm=exp(-8.*abs(slope-.041));
   vec3 last=mix(vec3(.032,.066,.091),vec3(.114,.137,.144),warm);
   last+=vec3(.21,.067,.014)*warm*west;
   last*=.87+.19*f+.093*g;
   col=mix(col,last,.86*smoothstep(4.,57.,d));
 }
`;

// Furong is sheltered. Small wind waves change only the shading normal,
// leaving the island shoreline, the launch surface and shore collisions
// on the same plane. The image is the actual reflected campus and sky.
export const eveningLake = `
   vec2 wind=vec2(.949,.315);
   vec2 axis=vec2(dot(p,wind),dot(p,vec2(-wind.y,wind.x)));
   float footprint=max(length(dFdx(p)),length(dFdy(p)));
   vec2 currents=axis*vec2(.071,.125)+vec2(time*.083,-time*.024);
   float gust=n(currents)+.42*n(currents*2.6+31.);
   // Independent oblique wave trains with a short capillary band. Filter
   // before perturbing the projective lookup to avoid distant sparkle.
   float broad=cos(dot(axis,vec2(2.62,.53))-time*2.36+gust*3.2);
   float fine=cos(dot(axis,vec2(8.93,-2.56))-time*5.22+gust*5.8);
   float resolved=1.-smoothstep(.08,.53,footprint);
   float swell=1.-smoothstep(.35,2.1,footprint);
   vec2 slope=vec2(.008,.002)*broad*swell+
      vec2(.006,-.003)*fine*resolved+(vec2(f,g)-.5)*vec2(.079,.043);
   slope*=.65+.63*gust;
   vec3 N=normalize(vec3(slope.x,1.,slope.y));
   vec3 bounce=reflect(-dir,N);
   float schlick=.0204+.9796*pow(1.-clamp(dot(dir,N),0.,1.),5.);
   vec2 tilt=vec2(dot(slope,vec2(-dir.z,dir.x)),dot(slope,dir.xz));
   vec2 uvLake=clamp(uvw+tilt*vec2(.26,1.31),vec2(.002),vec2(.998));
   vec3 reflected=texture2D(mirror,uvLake).rgb;
   vec3 body=mix(vec3(.018,.048,.067),vec3(.063,.102,.122),clamp(gust,0.,1.));
   float grazing=1.-smoothstep(.18,.87,dir.y);
   col=mix(body,reflected*vec3(.94,.90,.93),.19+.28*grazing+.47*schlick);
   float gleam=clamp(dot(bounce,keyDirection),0.,1.);
   float path=pow(gleam,88.)*(.19+.77*schlick);
   col+=vec3(1.,.445,.132)*(path*(.2+1.3*abs(slope.x))+pow(gleam,1560.)*2.7);
   col+=vec3(.016,.019,.021)*(f+g-1.);
`;
