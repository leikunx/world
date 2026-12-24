// Broken daylight at the edge of the two covered B1 spaces.
export function courtyardDay() {
  return `
    float skyFall=smoothstep(-3.,7.,vP.x);
    float shade=smoothstep(.06,.224,grain(vP.xz*.025)+.3*grain(vP.zx*.127));
    if(f==42){
      vec2 q=vP.xz/vec2(.106,2.81);
      q.y+=fract(floor(q.x)*.37);
      float fibre=grain(vP.xz*vec2(.37,.029));
      base*=1.+fibre*.33+.28*grain(vP.xz*vec2(.78,.081));
      base*=1.-.58*seam(q, .009);
      base*=.79+.448*fract(floor(q.x)*.369+floor(q.y)*.169);
    }
    if(f==43){
      vec2 uv=vec2(vP.x+vP.z,vP.y);
      float fleck=grain(uv*.266)+.31*grain(uv*.873);
      float silhouette=dot(n,normalize(cameraPosition-vP));
      if(fleck<-.046 && silhouette<.634)discard;
      float glint=smoothstep(.071,.316,fleck);
      base=base*(.893+fleck*1.33)+vec3(.16,.21,.014)*glint;
    }
    if(f!=8 && f!=9 && f!=6){
      base*=mix(.736,1.58,skyFall);
      base*=1.-skyFall*shade*.23;
      if(vP.y<.061){
        // Pools of daylight between the square brick piers.
        float sunlit=smoothstep(2.+.37*grain(vP.xz*.024),6.,vP.x-.32*vP.z);
        base+=vec3(.217,.231,.249)*sunlit;
      }
    }
  `;
}
