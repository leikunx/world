// Full azimuth sky and water share the directional light. Directions are
// east, up, south. The sun is above the west-southwest horizon in winter.
export const eveningSky = `
 if (amberWeight>.001) {
   float height=max(0.,dir.y);
   float angle=length(dir-sun);
   float glow=exp(-3.15*angle);
   // Match the angular colour bands of the graded panorama even on a
   // metered connection. The low break in the clouds is wider to the south.
   float crossSun=dot(dir.xz,vec2(.4384,.8988));
   float west=clamp(dot(dir.xz,sun.xz)/max(.37,length(dir.xz)),0.,1.);
   float warm=clamp(west+.28*max(0.,crossSun),0.,1.);
   float band=1.-smoothstep(.12,.61,height);
   float scatter=pow(warm,6.)*band;
   float lowLight=exp(-5.7*abs(height-.205))*pow(glare,1.22);
   vec3 dusk=mix(vec3(.046,.053,.098),vec3(.157,.189,.381),smoothstep(.03,.64,height));
   dusk+=vec3(.149,.05,.028)*smoothstep(.02,.83,west)*(1.-smoothstep(.29,.62,height));
   // The lower bank drifts more quickly than the streaks above it. Use
   // the direction on the dome so both layers wrap during a full turn.
   vec2 q=dir.xz/(height+.129);
   vec2 wind=mat2(.906,.423,-.423,.906)*q;
   wind.x+=time*.0018;
   vec2 high=wind*vec2(1.34,5.1);
   float wisp=fbm(high+vec2(0.,field*2.4));
   float cover=fbm(wind*vec2(1.71,2.87)+vec2(field*1.6,wisp*1.44-time*.005));
   float threads=fbm(high*vec2(1.6,1.95)+vec2(wisp*1.22,cover*2.7));
   float mass=smoothstep(.385,.675,.63*cover+.26*wisp+.11*threads);
   float thin=smoothstep(.42,.72,.58*threads+.42*wisp);
   float gap=(height-.087)+.084*(cover-.49);
   float breakLight=exp(-145.*gap*gap)*smoothstep(.695,.909,warm+.115*(wisp-.49));
   dusk+=vec3(1.19,.355,.198)*scatter+vec3(.81,.228,.039)*breakLight;
   float edge=4.*mass*(1.-mass);
   dusk*=1.+(.49-mass)*(.32+.7*scatter+.45*breakLight);
   dusk+=vec3(.32,.087,.04)*lowLight*(edge*.58+thin*.72);
   dusk+=vec3(.077,.081,.105)*(thin-.39)*smoothstep(.061,.29,height);
   float remote=smoothstep(.41,.68,fbm(dir.xz*vec2(21.,19.)+vec2(4.,height*75.)));
   dusk*=1.-.38*remote*(1.-smoothstep(.012,.109,height));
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
   float gust=.68*n(currents)+.32*n(currents*2.6+31.);
   // Let successive swells bend through wind patches. Filter each train
   // continuously as it falls below two pixels per cycle at the far bank.
   // The wind breaks up the long crests on the sheltered side.
   float eddy=n(axis*vec2(.27,.52)+vec2(time*.091,-time*.078));
   float phase=dot(axis,vec2(2.17,.91))-time*2.52+gust*5.4+eddy*3.8;
   float crossPhase=dot(axis,vec2(4.59,-2.47))-time*3.72+gust*5.1-eddy*3.4;
   float swell=cos(phase)*(1.-smoothstep(1.,3.14,fwidth(phase)));
   float chop=cos(crossPhase)*(1.-smoothstep(1.,3.14,fwidth(crossPhase)));
   float resolved=1.-smoothstep(.09,.61,footprint);
   float catspaw=n(axis*vec2(2.25,.81)+vec2(-time*.72,time*.13))-.5;
   vec2 micro=(vec2(f,g)-.5)*(.013+.016*resolved)*resolved;
   micro+=vec2(.016,.003)*catspaw*(1.-smoothstep(.25,1.65,footprint));
   vec2 wave=vec2(.0032,.00135)*swell+vec2(.0027,-.0015)*chop+micro;
   vec2 slope=(wind*wave.x+vec2(-wind.y,wind.x)*wave.y)*(.41+.74*gust+.29*eddy);
   vec3 N=normalize(vec3(slope.x,1.,slope.y));
   vec3 bounce=reflect(-dir,N);
   float schlick=.0204+.9796*pow(1.-clamp(dot(dir,N),0.,1.),5.);
   // Project the change in reflected direction through the same lens as
   // the shore. Preserve the world-space anchor while reusing a mirror.
   vec3 change=bounce-vec3(-dir.x,dir.y,-dir.z);
   vec4 warped=coord+mirrorView*vec4(change*length(cameraPosition-pos),0.);
   vec2 uvLake=.5+.5*warped.xy/warped.w;
   vec3 reflected=texture2D(mirror,uvLake).rgb;
   vec3 body=mix(vec3(.014,.042,.053),vec3(.043,.085,.104),gust);
   float grazing=1.-smoothstep(.18,.89,dir.y);
   col=mix(body,reflected*vec3(.97,.946,.976),.21+.31*grazing+.455*schlick);
   float gleam=clamp(dot(bounce,keyDirection),0.,1.);
   float path=pow(gleam,88.)*(.19+.77*schlick);
   col+=vec3(1.,.445,.132)*(path*(.2+1.3*abs(slope.x))+pow(gleam,1560.)*2.7);
   col+=vec3(.012,.017,.019)*((f+g-1.)*.64*resolved+.17*swell+.092*chop+.35*catspaw);
`;
