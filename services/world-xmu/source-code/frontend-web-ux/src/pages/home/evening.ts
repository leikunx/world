// Full azimuth sky and water share the directional light. Directions are
// east, up, south. The sun is above the west-southwest horizon in winter.
export const eveningSky = `
 if (amberWeight>.001) {
   float height=max(0.,dir.y);
   float angle=length(dir-sun);
   float glow=exp(-3.15*angle);
   float band=exp(-6.7*height);
   vec3 azimuth=mix(vec3(.216,.278,.351),vec3(1.,.405,.164),pow(glare,3.));
   vec3 dusk=mix(vec3(.043,.094,.204),vec3(.19,.335,.501),1.-smoothstep(.13,.57,height));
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
   dusk=mix(dusk,rain,.82*mass);
   float remote=smoothstep(.46,.715,farBank-height*.72);
   dusk=mix(dusk,under+glow*vec3(.62,.27,.1),remote*(1.-smoothstep(.016,.106,height))*.75);
   float veil=1.-.65*mass-.41*remote*(1.-smoothstep(0.,.065,height));
   vec3 bloom=vec3(1.,.59,.236)*(glow*.378+exp(-17.*angle)*.77+exp(-58.*angle)*.71);
   float pixel=max(fwidth(angle),.00027);
   float disc=1.-smoothstep(.00464-pixel,.00464+pixel,angle);
   dusk+=(bloom+vec3(4.,3.5,1.94)*disc)*max(.1,veil);
   dusk=mix(vec3(.416,.281,.25)+glow*vec3(.44,.115,.016),dusk,smoothstep(-.015,.011,dir.y));
   col=mix(col,dusk,amberWeight);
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
 }
`;
