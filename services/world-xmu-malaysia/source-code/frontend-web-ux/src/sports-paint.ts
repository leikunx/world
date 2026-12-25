import { pitch } from "./athletics";

// The tour (155) shows a full-size centre circle and corner arcs on the
// pitch. Use these narrower lines for the grass blades and ground together.
export const pitchPaint = `
 const vec3 fieldChalk=vec3(.663,.659,.734);
 float football(vec2 point,vec2 span){
   const float end=${pitch.half},side=${pitch.side},line=.105;
   vec2 v=abs(point);
   float ink=pitchLines(point,span,line,.115,9.15,.105);
   ink=max(ink,extent(length(point)-.11,max(span.x,span.y)));
   vec2 corner=v-vec2(end,side);
   float turn=length(corner);
   ink=max(ink,chalk(turn-1.,line,radialSpan(corner,span))*extent(corner.x,span.x)*extent(corner.y,span.y));
   return ink;
 }
`;

// Tour 150 shows green at centre, dark paint behind each basket and
// patches of exposed concrete in the free throw lanes.
export const courtPaint = `
 // The maintenance patches do not repeat with the court lines.
 // Read the offset before folding the lanes. VT001 shows a triangular
 // remnant beside the central court. VT149 and VT151 show straight cuts.
 float oldCoat(vec2 p,vec2 span,vec4 bounds){
   vec2 d=max(bounds.xy-p,p-bounds.zw);
   return extent(d.x,span.x)*extent(d.y,span.y);
 }
 vec3 courtFinish(vec2 point,vec2 span,vec2 limits,int sport,float scuff,float stain,float bankOffset){
   CourtLines lines=courtLines(point,span,limits,sport,.056,.056);
   float wear=.095,paint=0.;
   if(sport==BASKETBALL){
     paint=1.-smoothstep(-1.65,1.64,lines.arc+scuff);
     float post=1.-smoothstep(-.51,1.43,lines.post+scuff);
     wear+=.245*paint+.596*post;
   }
   vec3 base=mix(vec3(.25,.238,.287),vec3(.349,.386,.372),lines.area*(1.-paint));
   if(sport==VOLLEYBALL || sport==TENNIS){
     vec2 bank=vec2(bankOffset,point.y);
     float blue,scar=0.;
     float fleck=smoothstep(-.49,.26,scuff+.32*stain);
     if(sport==VOLLEYBALL){
       // The worn blue edging broadens beyond the end line, with a short
       // return on the right. The painted interior has mostly faded to grey.
       float strip=oldCoat(bank,span,vec4(-4.54,10.02,1.74,10.91));
       float corner=oldCoat(bank,span,vec4(5.71,9.04,6.97,10.91));
       float tail=oldCoat(bank,span,vec4(-6.95,2.05,-4.54,6.11));
       float chipped=smoothstep(3.62,4.44,point.y+.79*(bankOffset+4.5)+scuff);
       blue=max(max(strip,corner),tail*max(chipped,.33*fleck));
       scar=max(oldCoat(bank,span,vec4(-2.43,-8.98,4.46,-6.39)),
                oldCoat(bank,span,vec4(-4.46,.10,-3.14,5.13)));
       float worn=oldCoat(bank,span,vec4(-2.98,-6.43,-.32,8.94));
       wear+=.214*worn;
     }else{
       float endStrip=oldCoat(bank,span,vec4(5.16,7.44,9.89,8.17));
       float side=oldCoat(bank,span,vec4(6.26,-5.64,8.26,.65));
       blue=max(endStrip,side*(.72+.28*fleck));
     }
     base=mix(vec3(.384,.363,.366),vec3(.445,.423,.421),lines.area);
     base=mix(base,vec3(.319,.394,.354),scar*(.38+.49*fleck));
     base=mix(base,vec3(.211,.462,.629),blue*(.67+.31*fleck));
     wear+=.238-.11*blue;
   }else if(sport==FUTSAL){
     float exposed=smoothstep(.05,.48,.19+scuff+.48*stain);
     base=mix(vec3(.267,.354,.302),vec3(.396,.383,.402),exposed);
     wear+=.19;
   }
   float abrasion=smoothstep(.17,1.12,wear+.79*scuff+.39*stain)*(.76+.21*lines.key);
   base=mix(base,vec3(.692,.63,.658),abrasion);
   return mix(base,vec3(.927,.91,.87),lines.ink*(1.-.65*abrasion));
 }
`;
