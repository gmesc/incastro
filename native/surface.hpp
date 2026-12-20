#pragma once
namespace finishes {
// Valori di luce, mai usati per quote o lavorazioni. Polinomi limitati
// rispettivamente a [0, 6.8] e [-pi/2, pi/2] per evitare dipendenze libc.
inline double fade(double x){
  const double a=-x/16;
  double f=1+a*(1+a*(.5+a*(1./6+a*(1./24+a*(1./120+a*(1./720+a/5040))))));
  f*=f;f*=f;f*=f;return f*f;
}
inline double depthCurve(double d){
  const double x=(d-.5)*3.141592653589793,r=x*x;
  return 1+r*(-.5+r*(1./24+r*(-1./720+r*(1./40320+r*(-1./3628800+r/479001600)))));
}
inline double gap(double x,double lo,double hi){
  return x<lo?lo-x:x>hi?x-hi:0;
}
struct Surface {
  double axis,scale,edge,t,layers,du,dv,origin,ox,oy,side;
  double center[3],w,h,base,depth,open,back,rear,foot;
};
static_assert(sizeof(Surface)==22*sizeof(double));
}
API(surface) void surface(const finishes::Surface* options,const double* boxes,unsigned boxCount,
    unsigned count,const float* positions,const float* normals,const float* shade,
    float* uv,float* ply,float* colors){
  using namespace finishes;
  const Surface& o=*options;
  const int axis=(int)o.axis,edge=(int)o.edge;
  for(unsigned i=0;i<count;i++){
    const float *v=positions+3*i,*n=normals+3*i;
    int f=__builtin_fabsf(n[0])>=__builtin_fabsf(n[1])?0:1;
    if(__builtin_fabsf(n[f])<__builtin_fabsf(n[2]))f=2;
    const int u=f==axis?(axis+1)%3:axis,b=3-u-f;
    const bool join=o.origin&&f==2;
    uv[2*i]=join?(v[u]+o.ox)/o.scale:v[u]/o.scale+o.du;
    uv[2*i+1]=join?(v[b]*o.side+o.oy)*2/o.scale:v[b]*2/o.scale+o.dv;
    if(ply)ply[i]=f!=edge?1+o.layers*(v[edge]/o.t+.5):0;
    if(!colors)continue;
    double light=(1.12+n[1]*.18-n[0]*.16+n[2]*.045)*(f==axis?.89:1.);
    if(shade)light*=shade[i];
    const double coord[]={v[0]+o.center[0],v[1]+o.center[1],v[2]+o.center[2]};
    if(o.open&&((f==0&&coord[0]>1&&coord[0]<o.w-1)||(f==1&&coord[1]>o.base+1&&coord[1]<o.h-1)
        ||(f==2&&o.rear&&n[2]>0))){
      const double z=-coord[2]/o.depth,deep=z<0?0:z>1?1:z;
      light*=1-(o.back?.46:.25)*__builtin_sqrt(deep)*(o.back?1:depthCurve(deep));
      if(o.rear)light*=1.12;
    }
    for(unsigned j=0;j<boxCount;j++){
      const double *lo=boxes+6*j,*hi=lo+3;
      if(n[f]>0?hi[f]<coord[f]+.05:lo[f]>coord[f]-.05)continue;
      const double a=gap(coord[u],lo[u],hi[u]),c=gap(coord[b],lo[b],hi[b]);
      const double distance=__builtin_sqrt(a*a+c*c);
      if(distance<170)light*=1-.25*fade(distance/25)-.18*fade(distance/75);
    }
    colors[3*i]=colors[3*i+1]=colors[3*i+2]=o.foot?light*.54:light;
  }
}

// RGB nello spazio tangente, A moltiplica la rugosità. Campionamento
// unilaterale ai bordi per rispettare le ripetizioni specchiate della mappa.
API(relief) void relief(const unsigned char* image,int w,int h,float gain,unsigned char* out){
  auto lum=[&](int x,int y){
    const unsigned char *p=image+4*(x+y*w);
    return (54*p[0]+183*p[1]+19*p[2])/65280.f;
  };
  for(int y=0;y<h;y++)for(int x=0;x<w;x++){
    const float nx=gain*(lum(x?x-1:x,y)-lum(x+1<w?x+1:x,y));
    const float ny=gain*(lum(x,y+1<h?y+1:y)-lum(x,y?y-1:y));
    const float s=127.5f/__builtin_sqrtf(1+nx*nx+ny*ny);
    *out++=(unsigned char)(127.5f+nx*s+.5f);
    *out++=(unsigned char)(127.5f+ny*s+.5f);
    *out++=(unsigned char)(127.5f+s+.5f);
    *out++=(unsigned char)(254-54*lum(x,y));
  }
}
