#include <common>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec4 palette;
uniform vec4 followArm;
varying vec3 pt;
varying vec4 pigment;

void main(){
 vec4 pos=vec4(position,1.);
 #ifdef USE_INSTANCING
 // Keep the narrow corridor between the camera and rider clear of
 // branches and furniture. Exclude a whole instance, including its
 // trunk, only while its centre is behind the rider. Shadows, collision
 // and the geometry used in the atlas stay intact.
 vec2 axis=followArm.zw;
 float span2=dot(axis,axis);
 if(span2>1.){
   vec2 base=instanceMatrix[3].xz-followArm.xy;
   float along=dot(base,axis)/span2;
   if(along>.045 && along<1.14){
     vec2 offset=base-along*axis;
     if(dot(offset,offset)<3.61){
       gl_Position=vec4(2.,2.,2.,1.);
       return;
     }
   }
 }
 pos=instanceMatrix*pos;
 #endif
 vec4 worldPosition=modelMatrix*pos;
 pt=vec3(worldPosition.x,-worldPosition.z,worldPosition.y);
 pigment=vec4(palette.rgb,palette.w*255.);
 gl_Position=projectionMatrix*viewMatrix*worldPosition;
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
 vDirectionalShadowCoord[0]=directionalShadowMatrix[0]*worldPosition;
 #endif
 #include <logdepthbuf_vertex>
}
