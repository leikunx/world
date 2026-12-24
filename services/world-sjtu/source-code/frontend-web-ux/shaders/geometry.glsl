#include <common>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec4 palette;
#ifdef USE_INSTANCING
attribute float crownRadius2;
#else
attribute vec3 streetProp;
#endif
uniform vec4 followArm;
varying vec3 pt;
varying vec4 pigment;

void main(){
 vec4 pos=vec4(position,1.);
 // Keep the narrow corridor between the camera and rider clear of
 // branches and furniture. Exclude a whole instance, including its
 // trunk, only while its centre is behind the rider. Shadows, collision
 // and the geometry used in the atlas stay intact.
 vec2 axis=followArm.zw;
 float span2=dot(axis,axis);
 #ifdef USE_INSTANCING
 if(span2>1.){
   vec2 base=instanceMatrix[3].xz-followArm.xy;
   float along=dot(base,axis)/span2;
   if(along>.045 && (along<1.14 || crownRadius2>0.)){
     // A crown can cover the lens even when the trunk is behind it.
     // Use the closest point on the arm, including the lens endpoint.
     vec2 offset=base-(crownRadius2>0. ? min(along,1.) : along)*axis;
     vec3 scaled=instanceMatrix[0].xyz;
     float radius2=max(3.61,crownRadius2*dot(scaled,scaled));
     if(dot(offset,offset)<radius2){
       gl_Position=vec4(2.,2.,2.,1.);
       return;
     }
   }
 }
 pos=instanceMatrix*pos;
 #else
 // Unlike instanced trees, some street props are baked into a tile.
 // All vertices of a prop share its centre and corridor radius.
 if(streetProp.z>0. && span2>1.){
   vec3 prop=streetProp*(1./32.);
   vec2 base=prop.xy-followArm.xy;
   float along=dot(base,axis)/span2;
   vec2 offset=base-min(along,1.)*axis;
   if(along>.045 && dot(offset,offset)<prop.z*prop.z){
     gl_Position=vec4(2.,2.,2.,1.);
     return;
   }
 }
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
