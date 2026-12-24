varying vec3 direction;
void main(){
 vec3 d=normalize(direction);
 gl_FragColor=vec4(film(cloudSky(vec3(d.x,-d.z,d.y))),1.);
}
