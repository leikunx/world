// Adapted for Three.js from SJTU-Minhang/web/render.js (9ae9991).
// Copyright (c) 2026 xiaoxiaowilliamwang & contributors. MIT, see resources/LICENSE.

uniform vec3 sun;
uniform float night, amber, rain, tick, quality;

float hash(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
vec3 horizon(){
 return mix(mix(mix(vec3(.79,.87,.93),vec3(1.,.76,.53),amber),vec3(.63,.68,.71),rain),vec3(.09,.135,.21),night);
}
vec3 sky(vec3 d){
 float s=max(dot(d,sun),0.);
 vec3 zenith=mix(mix(mix(vec3(.18,.48,.79),vec3(.27,.39,.63),amber),vec3(.39,.45,.49),rain),vec3(.015,.032,.085),night);
 vec3 c=mix(horizon(),zenith,pow(clamp(d.z,0.,1.),.48));
 c+=mix(vec3(1.,.91,.73),vec3(1.,.55,.24),amber)*(.21*pow(s,6.)+.48*pow(s,85.)+1.8*smoothstep(.9998,.99998,s))*(1.-rain)*(1.-night*.92);
 return c;
}
vec3 film(vec3 c){
 c=max(c,vec3(0));
 vec3 h=max(c-.78,0.);
 return min(c,.78)+.22*(1.-exp(-4.545*h));
}

// Thin broken clouds, projected onto two height bands in east/north space.
vec3 cloudSky(vec3 d){
 vec3 c=sky(d);
 if(d.z<.01)return c;
 vec2 q=d.xy/(d.z+.12)*2.15;
 q.x*=.79;
 float density=noise(q)*.49+noise(2.45*q)*.27+noise(q*5.9)*.16+noise(q*14.1)*.08;
 float w=smoothstep(.485,.705,density)*smoothstep(.01,.34,d.z);
 vec3 edge=mix(vec3(.98,.985,.997),vec3(1.,.702,.49),amber);
 c=mix(c,mix(edge,vec3(.75,.79,.86),smoothstep(.57,.85,density)),w*.89*(1.-night));
 float star=step(.9976,hash(floor(d.xy/(.45+d.z)*580.)));
 return c+star*night*smoothstep(.14,.55,d.z)*.52;
}
