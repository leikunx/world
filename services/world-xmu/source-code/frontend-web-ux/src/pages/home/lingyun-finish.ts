import * as T from "three";
import { studyLight } from "./light-study";
import { noise } from "./noise";

// The coarse lining is always available with the district. Only a visit
// near the road loads the close-range brickwork, grout and bounced light.
export function finishLining(scene: T.Scene) {
  const arch = scene.getObjectByName("凌云隧道衬砌");
  if (!(arch instanceof T.Mesh)) throw Error("Lingyun lining missing");
  const cover = scene.getObjectByName("凌云隧道覆土");
  if (!(cover instanceof T.Mesh)) throw Error("Lingyun ridge missing");
  arch.material.dispose();
  cover.material.dispose();
  cover.material = arch.material = new T.ShaderMaterial({
    side: T.DoubleSide,
    toneMapped: false,
    uniforms: {
      atlas: { value: noise },
      span: { value: arch.userData.length },
      ...studyLight,
    },
    vertexShader: `
      attribute float finish;
      varying float kind;
      varying vec2 pt;
      varying vec3 ws;
      void main(){
        pt=uv;
        kind=finish;
        ws=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      uniform float span, nightWeight, amberWeight, cloudWeight;
      varying vec2 pt;
      varying float kind;
      varying vec3 ws;
      float n(vec2 a){return texture2D(atlas,a/256.).r;}
      float joints(vec2 q, float w){
        vec2 pixel=max(fwidth(q),vec2(.001));
        vec2 margin=.5-abs(fract(q)-.5);
        vec2 line=1.-smoothstep(vec2(w)-pixel*.58,vec2(w)+pixel*.58,margin);
        return max(line.x,line.y)*(1.-smoothstep(.34,.92,max(pixel.x,pixel.y)));
      }
      void main() {
        vec2 p=pt;
        float s=p.x, t=p.y;
        float face=floor(kind+.5);
        float gap=min(s,span-s);
        float day=1.-.91*nightWeight;
        float mouth=exp(-max(0.,gap-2.)*.151);
        float lamp=pow(max(0.,.5-.5*cos(6.283185*14.*s/span)),2.);
        float noise0=n(p*.54);
        float coarse=n(p*4.8);
        float fine=n(p*114.);
        float dust=.89+.13*noise0+.09*coarse+.105*(fine-.5);
        vec3 bounce=vec3(.004,.005,.006)+vec3(.006,.005,.004)*lamp
          +day*vec3(1.04,1.02,.95)*mouth;
        // The floodlights are paired across the road. Their pools share
        // longitudinal phase with the housings, even through the bend.
        float lit=(1.-smoothstep(-.05,7.,-gap))*(.14+.86*nightWeight);
        bounce+=vec3(.189,.148,.098)*lit*(.29+.76*lamp);
        // Bands and course joints follow arc length up the wall, rather
        // than stretching toward the crown or cutting across a bend.
        vec3 paint;
        if ((face==0.||face==7.) && gap< -20. && n(p*111.)<smoothstep(20.,31.9,-gap)) discard;
        if(face==2.) {
          vec2 q=p/vec2(.155,.084);
          float tile=n(floor(q)+.5);
          float line=joints(q,.032);
          float low=1.-smoothstep(.55,1.26,t);
          float damp=low*clamp(1.15-.8*noise0+.38*n(p*vec2(26.,1.4)),0.,1.);
          float band=max(1.-step(.085,abs(t-1.43)),1.-step(.09,abs(t-3.35)));
          float facing=1.-smoothstep(3.39,3.45,t);
          vec3 ceramic=vec3(.855,.846,.797)*(.93+.14*tile);
          ceramic=mix(ceramic,vec3(.228,.185,.155),max(band,1.-step(.324,t)));
          ceramic*=1.-.52*line;
          vec3 vault=vec3(.594,.57,.526)*(.78+.36*n(p*1.02)+.16*coarse);
          vault*=1.-.36*smoothstep(4.,6.9,t);
          paint=mix(vault,ceramic,facing)*(1.-damp*.95);
          paint+=vec3(.039,.038,.032)*lamp*exp(-abs(t-3.61)*2.);
          bounce+=vec3(.135,.131,.112)*mouth*day;
          bounce+=vec3(.78,.578,.34)*lit*lamp*exp(-abs(t-3.55)*2.55);
        } else if (face==3. || face==4.) {
          vec2 h=face==3.?vec2(.51,.246):vec2(.487,.81);
          vec2 q=p/h;
          if (face==3.) q.x+=.5*mod(floor(q.y),2.);
          float joint=joints(q,.013);
          paint=mix(vec3(.63,.619,.57),vec3(.865,.85,.805),step(3.5,face))*(.88+.18*n(floor(q)+.5));
          paint*=1.-.57*joint;
          bounce=vec3(.91,.924,.91)*day*(.73+.29*smoothstep(.4,4.,ws.y-45.));
        } else if(face==5.) {
          vec2 q=mat2(.76,.65,-.65,.76)*p/vec2(.47,.215);
          q.x+=.5*mod(floor(q.y),2.);
          float tone=n(floor(q)+.5);
          paint=mix(vec3(.25,.194,.114),vec3(.71,.661,.506),tone);
          paint*=1.-.85*joints(q,.052);
          bounce=vec3(1.36,1.32,1.18)*day*(.48+.65*smoothstep(-.65,2.9,t+noise0));
        } else if(face==8. || face==9.) {
          float v=n(p*.89)+.41*coarse;
          vec3 stone=mix(vec3(.044,.036,.024),vec3(.245,.205,.181),v);
          vec3 shade=mix(vec3(.053,.079,.012),vec3(.187,.234,.077),noise0);
          paint=face==8.?stone:shade;
          float seam=n(p*vec2(.34,.15));
          float grit=abs(fract(p.y*.56+seam*.89-p.x*.13+.08*coarse)-.5);
          if(face==8.)paint*=.55+.51*smoothstep(.003,.071,grit);
          paint*=.71+.42*fine+.18*n(p*11.);
          bounce=vec3(.79,.77,.71)*day*(.45+.69*smoothstep(-.2,3.1,t+noise0));
        } else if(face==1. || face==6.) {
          paint=vec3(.468,.448,.405)*(.83+.214*coarse);
          paint*=1.-.18*joints(p/vec2(1.45,.46),.012);
          if(face==6.)paint*=.67;
        } else {
          float blend=1.-smoothstep(13.,28.,-gap);
          paint=vec3(.186,.181,.174)*(.89+.13*coarse-.12*noise0);
          paint*=.93+.11*n(p*89.)+.02*n(p*221.);
          paint*=1.-.28*smoothstep(1.89,2.76,abs(t));
          if(face==7.) paint=vec3(.78,.516,.044)*(.52+.47*blend);
          else paint=mix(vec3(.101,.102,.112),paint,blend);
          if(s>span && face==0.){
            vec2 cover=vec2(s-span-4.63,t+.96);
            float r=length(cover);
            float tread=step(.57,fract((cover.x+cover.y)*13.))*step(.44,fract((cover.x-cover.y)*14.));
            if(r<.34)paint=vec3(.066+.039*tread+.028*step(.303,r));
            vec2 grate=vec2(s-span-4.94,t-1.92);
            if(abs(grate.x)<.335 && abs(grate.y)<.304){
              paint=vec3(.055);
              if(abs(grate.x)<.30 && abs(grate.y)<.26 && fract(grate.y*15.)>.49)paint=vec3(.009);
            }
          }
          float shade=(1.-smoothstep(.5,11.,max(0.,-gap)))*mouth;
          bounce*=1.-shade*(.18+.24*smoothstep(-.3,.79,noise0-.4*coarse));
          float leaf=n(p*2.3)+.49*noise0+.23*coarse;
          bounce*=1.-.51*(1.-smoothstep(.6,1.07,leaf))*day*smoothstep(.0,2.,-gap);
          bounce+=vec3(.017,.017,.018);
        }
        bounce*=mix(vec3(1.),vec3(1.09,.81,.61),amberWeight*.65);
        bounce*=mix(vec3(1.),vec3(.91,.943,1.01),cloudWeight);
        gl_FragColor=vec4(paint*bounce*dust,1.);
        #include <colorspace_fragment>
      }`,
  });
}
