export const Lime = 1,
  Flags = 2,
  Rock = 3,
  Wood = 4,
  Tile = 5,
  Grass = 6,
  Glass = 7,
  Bark = 8,
  Earth = 9;

export const earthGLSL = `vec4 fracture=texture2D(paper,uv*vec2(.38,.69)+grain*.18);
   float patina=smoothstep(.412,.741,dirt.r*.68+fracture.r*.58-.104*P.y);
   float fleck=1.-smoothstep(.008,.043,abs(fracture.g-.472+fine.b*.085));
   diffuseColor.rgb*=mix(vec3(.95,.94,1.),vec3(.57,.723,.391),patina*.819);
   shade=(.811+grain*.642+grit*.897+.453*(fracture.b-.5))*(1.-.241*fleck);`;

// The material owns its uniforms and the finish branches after bark.
// Insert the same local-space coordinates into both stages of the Lambert shader.
export function applyFinishes(
  shader: { vertexShader: string; fragmentShader: string },
  declarations: string,
  extra: string,
) {
  const vary = "varying vec3 place,plane; varying float kind;\n";
  shader.vertexShader =
    vary +
    "attribute float finish;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `
  #include <begin_vertex>
  place=position; plane=normal; kind=finish;`,
    );
  shader.fragmentShader =
    vary +
    declarations +
    `
   float randomStone(vec2 p){
    vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
   }
  ` +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      () => `
  #include <color_fragment>
  vec3 P=place;
  vec2 uv=abs(plane.y)>.67 ? P.xz:vec2(abs(plane.x)>abs(plane.z)?P.z:P.x,P.y);
  vec4 dirt=texture2D(paper,uv*.155);
  vec4 fine=texture2D(paper,uv*.91+vec2(.7,.3));
  vec2 pixel=fwidth(uv);
  float grit=dot(fine-.5,vec4(.08,.18,.26,.56));
  float grain=dot(dirt-.5,vec4(.16,.22,.19,.25));
  float erosion=clamp(.74-P.y*.77+grain*.92+grit*.5,0.,1.);
  float shade=1.+grit*.45+grain*.32;
  if (kind>0.5 && kind<1.5){
   // Capillary staining at the lime/stone joint and vertical rain marks.
   shade=(1.+.46*grit+.4*grain)*(1.-.32*erosion);
   shade*=1.-.105*smoothstep(.51,.8,texture2D(paper,uv*vec2(.96,.04)).g+dirt.r*.22);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.72,.72,.57),erosion);
  } else if(kind>1.5&&kind<3.5){
   vec2 sz=kind<2.5?vec2(1.06,.42):vec2(.77,.253);
   vec2 q=uv/sz;
   q.x+=.5*mod(floor(q.y),2.);
   vec2 d=(.5-abs(fract(q+grain*.016)-.5))*sz;
   vec2 aa=clamp(pixel,vec2(.0001),vec2(.2));
   vec2 joint=smoothstep(vec2(.007)-aa,vec2(.012)+aa,d);
   float clarity=1.-smoothstep(.016,.15,max(pixel.x,pixel.y));
   float edge=1.-min(joint.x,joint.y);
   float id=randomStone(floor(q));
   shade=(.83+.29*id+.91*grit+.62*grain)*mix(1.,1.-edge*.72,clarity);
   shade+=.22*clarity*(1.-edge)*(1.-smoothstep(.009,.024,min(d.x,d.y)));
   diffuseColor.rgb*=mix(vec3(.9,.97,1.),vec3(1.07,1.,.92),id);
   if(kind>2.5)diffuseColor.rgb*=mix(vec3(.34,.46,.36),vec3(1.),smoothstep(-.83,.12,P.y+grain*.63));
  } else if(kind>3.5&&kind<4.5){
   vec4 f=texture2D(paper,uv*vec2(2.3,.094));
   shade=.78+.37*f.g+.21*(f.a-.5)+.28*grain+.18*grit;
  } else if(kind>4.5&&kind<5.5){
   float t=fract((P.y+grain*.007)*7.);
   shade=.88+grain*.82+grit*.6+(.1-.46*smoothstep(.8,.98,t))*(1.-smoothstep(.026,.12,max(pixel.x,pixel.y)));
  } else if(kind>5.5&&kind<6.5){
   shade=.92+grain*.84+grit*1.25;
   diffuseColor.rgb*=mix(vec3(.64,.78,.63),vec3(1.13,1.01,.8),dirt.r);
  } else if(kind>6.5&&kind<7.5){
   float sky=clamp(.34+.35*normalize(P-cameraPosition).y+grain*.21,.03,.93);
   totalEmissiveRadiance+=sky*vec3(.098,.151,.162);
   shade=.69+sky*.45;
  } else if(kind>7.5&&kind<8.5){
   vec4 bark=texture2D(paper,uv*vec2(2.4,.21)+grain*.05);
   shade=.43+.69*bark.b+.41*bark.g+grit*.51;
  } ${extra}
  vec2 localUV=(P.xz-fieldOrigin)*.01;
  float within=1.-smoothstep(.264,.489,max(abs(localUV.x-.5),abs(localUV.y-.5)));
  float occlusion=(1.-texture2D(contactMap,localUV).r)*within*(1.-smoothstep(.29,2.17,P.y));
  diffuseColor.rgb*=max(.12,shade)*(1.-occlusion*vec3(.72,.67,.57));

  `,
    );
}
