// Offline orthographic depth pass shared by campus, radar and planting tools.
// Coordinates are measured at sample centres. Use only the source geometry.
#include <algorithm>
#include <cmath>
#include <cstdint>

struct Vec { float x,y,z; };
using std::min;
using std::max;
extern "C" void raster(const Vec* points, const int* index, int count,
                       float* depth, uint16_t* ids, int width, int height,
                       int id, const float* limit, float ceiling, uint8_t* edges) {
    for (int t=0; t<count; t++) {
        const Vec a=points[index[3*t]], b=points[index[3*t+1]], c=points[index[3*t+2]];
        const int x0=max(0,(int)ceilf(min({a.x,b.x,c.x})));
        const int y0=max(0,(int)ceilf(min({a.y,b.y,c.y})));
        const int x1=min(width-1,(int)floorf(max({a.x,b.x,c.x})));
        const int y1=min(height-1,(int)floorf(max({a.y,b.y,c.y})));
        const float ax=b.x-a.x, ay=b.y-a.y, bx=c.x-a.x, by=c.y-a.y;
        const float det=ax*by-ay*bx;
        if (edges && fabsf(det)<.04 && max({a.z,b.z,c.z})-min({a.z,b.z,c.z})>.4f) {
            // Thin vertical walls can have no plan area, including posts at
            // a gate. Rasterize their body-height silhouette separately.
            Vec v[]={a,b,c};
            for(int k=0;k<3;k++){
                auto p=v[k], q=v[(k+1)%3];
                int steps=1+(int)ceilf(max(fabsf(q.x-p.x),fabsf(q.y-p.y)));
                for(int j=0;j<=steps;j++){
                    float u=(float)j/steps;
                    int x=lroundf(p.x+u*(q.x-p.x)), y=lroundf(p.y+u*(q.y-p.y));
                    if(x<0||x>=width||y<0||y>=height)continue;
                    int i=y*width+x;
                    if(min({a.z,b.z,c.z}) < limit[i]+1.72f && max({a.z,b.z,c.z}) > limit[i]+.58f)
                        edges[i]=1;
                }
            }
        }
        if(x1<x0||y1<y0||fabsf(det)<1e-7f)continue;
        for (int y=y0;y<=y1;y++) {
            for(int x=x0;x<=x1;x++) {
                const float u=((x-a.x)*by-(y-a.y)*bx)/det;
                const float v=((y-a.y)*ax-(x-a.x)*ay)/det;
                if(u<-.000001f||v<-.000001f||u+v>1.000001f)continue;
                int i=y*width+x;
                float z=a.z+u*(b.z-a.z)+v*(c.z-a.z);
                if (limit && z > limit[i]+ceiling)continue;
                if (z>depth[i]) {
                    depth[i]=z;
                    if (ids) ids[i]=id;
                }
            }
        }
    }
}
