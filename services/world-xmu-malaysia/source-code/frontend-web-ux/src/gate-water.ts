// 031 | compact, air-side fountain. The nozzles, returning drops and
// impact rings share a layout and a clock. VT000 fixes the oval, not the
// discharge. All hydraulic dimensions are estimates.
import * as T from "three";
import { common, type Light, transparentOverlay } from "./light";
import { nameStone, random, rise } from "./survey";
import basin from "./gate-basin.json" with { type: "json" };

const { waterX, waterZ, water, jetX, jetZ, count, head } = basin;

function pool(light: Light, mask: T.Texture) {
  const vertices = [0, 0, 0],
    indices: number[] = [];
  for (let i = 0; i < 96; i++) {
    const a = (i * Math.PI) / 48;
    vertices.push((waterX + 0.005) * Math.sin(a), 0, (waterZ + 0.005) * Math.cos(a));
    indices.push(0, i + 1, ((i + 1) % 96) + 1);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  const material = new T.ShaderMaterial({
    uniforms: { ...light.uniforms, slabMask: { value: mask } },
    vertexShader: `
      varying vec3 p;
      varying vec2 local;
      void main(){
        local=position.xz;
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:
      common +
      `
      varying vec3 p;
      varying vec2 local;

      uniform sampler2D slabMask;
      // Normal-only capillary bands. Return signed slopes and the resolved
      // crest, suppressing frequencies too fine for this pixel.
      vec3 basinWave(vec2 d,float k,float h){
        float phase=dot(local,d)*k-uTime*sqrt(9.81*k);
        float resolved=1.-smoothstep(.55,2.9,fwidth(phase));
        return resolved*h*k*vec3(d*cos(phase),sin(phase));
      }

      void main(){
        if(uDepthOnly>.5) discard;
        const vec2 jets=vec2(${jetX},${jetZ});
        const float stepAngle=${(Math.PI * 2) / count};
        vec2 unit=local/jets;
        float angle=floor(atan(unit.x,unit.y)/stepAngle+.5)*stepAngle;
        vec2 fromJet=local-jets*vec2(sin(angle),cos(angle));
        float r=max(length(fromJet),.0001);
        float footprint=max(length(dFdx(local)),length(dFdy(local)));
        float phase=54.*r-uTime*sqrt(9.81*54.);
        float fall=exp(-7.3*r)*(1.-smoothstep(.213,.464,r));
        float pulse=(1.-smoothstep(.46,2.92,54.*footprint))*fall;
        vec3 wavelet=basinWave(vec2(.8,.6),18.,.0022)+basinWave(vec2(-.6,.8),37.,.00171)
          +basinWave(vec2(.28,-.96),69.,.00114)+basinWave(vec2(-.96,-.28),102.,.00078);
        vec2 slope=wavelet.xy+fromJet/r*(.61*cos(phase)-.082*sin(phase))*pulse;
        vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
        vec3 v=normalize(cameraPosition-p);
        vec3 ray=reflect(-v,n);
        vec3 sky=skyColor(ray);

        // Analytic local reflection of the stone on either side, plus the
        // dark inner return at the perimeter. There is no screen grab.
        const vec2 slab=vec2(${basin.width / 2},${basin.depth / 2});
        vec2 dir=mix(vec2(-1.),vec2(1.),step(vec2(0.),ray.xz));
        vec2 inv=dir/max(abs(ray.xz),vec2(.0001));
        vec2 nearPlane=(-dir*slab-local)*inv;
        float t=max(nearPlane.x,nearPlane.y);
        vec2 q=local+ray.xz*t;
        float h=t*ray.y;
        float sep=max(max(abs(q.x)-slab.x,abs(q.y)-slab.y),h-${basin.height - water});
        float stone=step(0.,t)*(1.-smoothstep(.001,.04,sep));
        vec2 uv=vec2(.5+q.x/${basin.width},h/${basin.height - water});
        float ink=texture2D(slabMask,clamp(uv,0.,1.),.8).a*step(slab.y-.001,q.y);
        vec3 granite=vec3(.35,.361,.381)*(.94-.64*uNight);
        vec3 gold=vec3(.88,.695,.408)*(1.-.38*uNight);
        vec3 reflected=mix(sky,mix(granite,gold,ink),stone);
        float edge=1.-length(local/vec2(${waterX},${waterZ}));
        reflected=mix(vec3(.34,.24,.16)*(.94-.73*uNight),reflected,
          smoothstep(0.,.08,edge*max(.12,ray.y)*5.));

        // Transmitted appearance of the dark basin with estimated 15 cm
        // water depth. Use the refracted distance, not a depth buffer.
        vec3 under=refract(-v,n,.75019);
        float path=.15/max(.55,-under.y);
        vec3 attenuation=exp(-vec3(1.67,.97,.8)*path);
        float sun=shadow(p,vec3(0.,1.,0.));
        vec3 bed=vec3(.27,.239,.195)*(.8+.4*noise((local+path*under.xz)*32.));
        vec3 body=mix(vec3(.108,.163,.145),bed,attenuation)*(.69+.31*sun)*(1.-.78*uNight);
        float f=.02037+.97963*pow(1.-sat(dot(n,v)),5.);
        float sparkle=pow(sat(dot(ray,uSun)),380.)*sun*(1.-uNight);
        float white=fall*(.76+.22*sin(phase)*pulse+wavelet.z*.71);
        vec3 rgb=sqrt(mix(body*body,reflected*reflected,f)+sparkle*vec3(.7,.58,.48));
        rgb=mix(rgb,vec3(.91,.954,.958)*(.8+.2*sun)*(1.-.68*uNight),sat(white));
        if(uLayer==1)rgb=body;
        if(uLayer==2||uLayer==3)rgb=vec3(.5)*(.5+.5*sun);
        if(uLayer==4)rgb=vec3(sun);
        if(uLayer==8)rgb=.5+.5*n;
        if(uLayer==9)rgb=reflected;
        if(uLayer==10)rgb=vec3(f);
        if(uLayer==11)rgb=attenuation;
        if(uLayer==12)rgb=vec3(sparkle);
        if(uLayer==13)rgb=vec3(white);
        gl_FragColor=vec4(haze(rgb,p),1.);
      }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = "031 basin";
  return mesh;
}

export function streams(small: boolean) {
  const perJet = small ? 32 : 64;
  const offsets: number[] = [],
    data: number[] = [];
  const rand = random(31137);
  for (let i = 0; i < count; i++) {
    const a = (i * 2 * Math.PI) / count;
    for (let j = 0; j < perJet; j++) {
      // Low foaming outlets, with a smaller population of clear drops
      // arcing into the surrounding impact patch.
      const mist = j % 4 === 0,
        az = rand() * 2 * Math.PI;
      const radial = mist ? 0.22 + rand() * 0.33 : 0.028 + rand() * 0.175;
      const speed = Math.sqrt(
        2 * 9.81 * head * (mist ? 0.41 + rand() * 0.91 : 0.63 + rand() * 0.43),
      );
      offsets.push(jetX * Math.sin(a), 0, jetZ * Math.cos(a));
      data.push(radial * Math.cos(az), speed, radial * Math.sin(az), (j + rand()) / perJet);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(offsets, 3));
  g.setAttribute("stream", new T.Float32BufferAttribute(data, 4));
  g.computeBoundingSphere();
  g.boundingSphere!.radius += 0.26;
  return g;
}

export function gateWater(light: Light, small: boolean, mask: T.Texture) {
  const group = new T.Group();
  group.position.set(0, water - rise, nameStone.z);
  const sheet = pool(light, mask);
  const viewport = new T.Vector4();
  const material = transparentOverlay(light, {
    uniforms: { ...light.uniforms, viewport: { value: viewport } },
    vertexShader: `
      uniform float uTime;
      uniform vec4 viewport;
      attribute vec4 stream;
      varying vec2 axis;
      varying vec3 size;
      varying vec3 p;
      void main(){
        float period=2.*stream.y/9.81;
        float t=period*fract(uTime/period+stream.w);
        vec3 arc=stream.xyz*t;
        arc.y-=4.905*t*t;
        vec3 v=stream.xyz-vec3(0.,9.81*t,0.);
        p=(modelMatrix*vec4(position+arc,1.)).xyz;
        vec4 eye=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        float scale=.5*projectionMatrix[1][1]*viewport.w/max(.01,-eye.z);
        vec2 motion=(mat3(viewMatrix)*v).xy;
        float blur=length(motion)*scale/90.;
        axis=normalize(motion*vec2(1.,-1.)+vec2(0.,.0001));
        float diameter=scale*(length(v.xz)>.21?.013:.054);
        float width=max(1.,diameter);
        float extent=width+blur;
        gl_PointSize=extent;
        size=vec3(extent/width,min(1.,diameter*diameter/(extent*width)),arc.y);
      }`,
    fragmentShader:
      common +
      `
      varying vec2 axis;
      varying vec3 size;
      varying vec3 p;
      void main(){
        if(uDepthOnly>.5) discard;
        vec2 q=gl_PointCoord*2.-1.;
        float r=length(vec2(dot(q,axis),dot(q,vec2(-axis.y,axis.x))*size.x));
        float weight=(1.-smoothstep(.28,1.,r))*size.y;
        float crest=smoothstep(0.,.12,size.z);
        vec3 rgb=mix(vec3(.70,.785,.80),vec3(.935,.964,.977),crest*.71+.29*(1.-r));
        gl_FragColor=vec4(haze(rgb*(1.-.64*uNight),p),weight*${small ? 0.84 : 0.57});
      }`,
  });
  const jets = new T.Points(streams(small), material);
  jets.onBeforeRender = (renderer) => {
    renderer.getCurrentViewport(viewport);
  };
  jets.name = "031 jets";
  group.add(sheet, jets);
  return {
    group,
    update(d2: number) {
      group.visible = d2 < (small ? 35 * 35 : 51 * 51);
      jets.visible = d2 < (small ? 22 * 22 : 31 * 31);
    },
  };
}
