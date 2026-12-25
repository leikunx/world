// Original graphic studies for the large easels and stepped wall. The
// five inks travel with the exhibit, even if the room origin changes.
// No downloaded work, photographer's mark or caption is reproduced.
export const galleryPrints = () => `
if(f==14 && vSize.x>1.25){
  vec2 q=vLocal.xy/vSize.xy+.5;
  float px=max(.001,min(.046,fwidth(q.x)+fwidth(q.y)*.43));
  bool night=base.r<.065;
  bool lake=base.b>.49;
  bool sunset=base.r>.405;
  bool shore=base.g>.206&&!lake;
  float motif=night?0.:(lake?1.:(sunset?2.:(shore?3.:4.)));
  vec2 cloud=q*vec2(.024,.043)+base.xy*.207;
  float heightField=grain(cloud*.91)+.44*grain(cloud*2.1)+.13*grain(cloud*6.8);
  vec3 sky=night?vec3(.015,.018,.112):(sunset?vec3(.326,.169,.338):vec3(.032,.293,.682));
  vec3 low=night?vec3(.076,.119,.245):(sunset?vec3(1.,.455,.125):vec3(.869,.873,.739));
  vec3 col=mix(low,sky,smoothstep(.34,1.12,q.y));
  col+=smoothstep(.033,.422,heightField)*vec3(.29,.264,.267)*(night?.15:1.);
  vec2 orb=(q-vec2(.21+.12*motif,sunset?.595:.778))*vec2(1.52,1.);
  float d=length(orb);
  col+=vec3(1.,.655,.277)*exp(-d*(night?21.:12.))*.36;
  col=mix(col,vec3(.998,.863,.626),1.-smoothstep(.052-px,.052+px,d));
  // Ripples break the roofline in the reflected half of each print.
  float line=.308+.022*motif;
  float ripples=grain(q*vec2(.029,.379)+base.xy);
  vec2 p=q;
  if(q.y<line){
    p.y=2.*line-q.y+(.024+ripples*.041)*sin(q.y*233.);
    p.x+=ripples*.029;
  }
  float hill=.452+.075*sin(p.x*7.95+motif)+heightField*.106;
  col=mix(col,night?vec3(.012,.014,.041):vec3(.037,.171,.166),1.-smoothstep(hill-px,hill+px,p.y));
  vec3 ivory=night?vec3(.19,.198,.298):vec3(.932,.794,.562);
  vec3 tile=night?vec3(.269,.039,.029):vec3(.727,.086,.032);
  float end=.42-.016*motif;
  vec2 v=p-vec2(.5+.081*sin(motif*3.4),line);
  if(lake||sunset){
    // A floating red canopy seen from opposite shores.
    float t=abs(v.x);
    float curve=.271-1.1*t*t;
    float arc=abs(length(vec2(v.x,v.y+.125))-.481);
    if(t<.394 && v.y<curve && v.y>curve-.078)col=ivory*.85;
    if(arc<.029 && v.y>.104)col=tile;
    if(abs(t-.311+v.y*.164)<.014 && v.y<curve)col=tile*.7;
    if(t<.42&&v.y<.024)col=ivory;
    if(t<.289&&v.y<.068)col=mix(tile,ivory,step(.44,fract(p.x*31.)))*.72;
  }else{
    // Campus silhouette with arcades and tile gables.
    float stepX=(p.x+.019*motif)*5.;
    float bay=floor(stepX);
    float roof=abs(fract(stepX)-.5);
    float top=(bay==2.? .309:.152)+.041*sin(bay*5.+motif);
    if(abs(v.x)<end){
      if(v.y<top){
        col=mix(tile*.88,ivory,.207);
        vec2 pane=fract(vec2(p.x*25.,v.y*15.));
        float arch=length((pane-vec2(.5,.526))*vec2(1.,.896));
        if(arch<.294 || (abs(pane.x-.5)<.294 && pane.y<.532 && pane.y>.118))
          col=night?vec3(.97,.596,.17):vec3(.018,.067,.106);
        if(pane.y<.104)col=ivory*.86;
      }
      if(v.y<top+.092-.208*roof && v.y>top-.007)col=tile;
      if(abs(v.y-top)<.013)col=ivory;
    }
  }
  float trees=.033+.014*sin(p.x*157.)+heightField*.09;
  if(v.y<trees && (abs(v.x)>.335||shore))col=vec3(.013,.076,.025)*(1.+heightField);
  if(q.y<line){
    vec3 water=night?vec3(.009,.016,.054):vec3(.013,.133,.195);
    col=mix(water,col,.5+q.y*.665)+ripples*.09;
  }
  return max(vec3(.002),col*(1.+.089*grain(q*.998)));
}`;
