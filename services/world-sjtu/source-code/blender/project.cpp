// Offline, two-sided orthographic reference pass. X and Y are pixel centres,
// greater Z is closer. No perspective or web rendering is done here.
#include <algorithm>
#include <cmath>
#include <cstdint>

struct Point {float x,y,z;};
struct Pixel {uint8_t r,g,b,kind;};
extern "C" void project(const Point* v,const int32_t* index,const Pixel* colors,
    int count,int width,int height,float* depth,uint8_t* result) {
  for (int i=0; i<count; ++i) {
    const auto a=v[index[i*3]],b=v[index[i*3+1]],c=v[index[i*3+2]];
    int x0=std::max(0,(int)std::ceil(std::min({a.x,b.x,c.x})));
    int x1=std::min(width-1,(int)std::floor(std::max({a.x,b.x,c.x})));
    int y0=std::max(0,(int)std::ceil(std::min({a.y,b.y,c.y})));
    int y1=std::min(height-1,(int)std::floor(std::max({a.y,b.y,c.y})));
    if(x0>x1 || y0>y1) continue;
    float ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
    float nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,d=ux*vy-uy*vx;
    if(std::abs(d)<1e-7f) continue;
    auto m=colors[i];
    float light=.69f+.4f*std::max(0.f,(-.45f*nx-.65f*ny+.61f*d)*
      std::copysign(1.f,d)/std::sqrt(nx*nx+ny*ny+d*d));
    if(m.kind==3){m={88,151,161,3};light=1;}
    uint8_t r=std::min(255.f,m.r*light),g=std::min(255.f,m.g*light),b2=std::min(255.f,m.b*light);
    for(int y=y0;y<=y1;++y) for(int x=x0;x<=x1;++x) {
      float u=((x-a.x)*vy-(y-a.y)*vx)/d,w=((y-a.y)*ux-(x-a.x)*uy)/d;
      if(u<-.000001f||w<-.000001f||u+w>1.000001f) continue;
      float z=a.z+u*uz+w*vz;
      int offset=y*width+x;
      if(z>depth[offset]){
        depth[offset]=z;
        auto p=result+offset*3;
        p[0]=r;p[1]=g;p[2]=b2;
      }
    }
  }
}
