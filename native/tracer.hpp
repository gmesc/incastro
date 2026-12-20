#pragma once

// Renderer CPU in mm. Una scena immutabile, nessuna allocazione durante il
// campionamento. Il chiamante assegna intervalli di righe disgiunti ai thread.
namespace ray {
using U=unsigned;
using Byte=unsigned char;
inline float min(float a,float b){return a<b?a:b;}
inline float max(float a,float b){return a>b?a:b;}
inline float sat(float a){return min(1,max(0,a));}
inline float abs(float x){return __builtin_fabsf(x);}
inline float sqrt(float x){return __builtin_sqrtf(x);}
inline float floor(float x){return __builtin_floorf(x);}
struct V{
  float x,y,z;
  float axis(U i)const{return i==0?x:i==1?y:z;}
  V operator+(V v)const{return {x+v.x,y+v.y,z+v.z};}
  V operator-(V v)const{return {x-v.x,y-v.y,z-v.z};}
  V operator-()const{return {-x,-y,-z};}
  V operator*(V v)const{return {x*v.x,y*v.y,z*v.z};}
  V operator*(float s)const{return {x*s,y*s,z*s};}
};
constexpr V white={1,1,1};
inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
inline V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
inline V unit(V v){return v*(1/sqrt(max(1e-25f,dot(v,v))));}
inline V mix(V a,V b,float t){return a+(b-a)*t;}
inline V lo(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
inline V hi(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
struct Config{
  float tag,rev,width,height,samples,preset,triangles,layers,mode,wall,ground,exposure;
  V eye,right,up,forward,background,light;
  float blue,green;
};
struct Triangle{
  V a,b,c,na,nb,nc;
  float uv[6];
  V color;
  float map,rough,metal;
  V ply;
  V centroid()const{return (a+b+c)*(1.f/3);}
};
struct Node{V low,high;U first,count;};
static_assert(sizeof(Config)==128&&sizeof(Triangle)==132&&sizeof(Node)==32);
// Identificatore del piano e albedo media per separare le venature
// dalle fluttuazioni Monte Carlo. Un bordo misto conserva la copertura originale.
struct Guide{
  U key;
  Byte r,g,b,pad;
  V color()const{return V{float(r),float(g),float(b)}*(1.f/255);}
};
struct Hit{float t,u,v;int face;};
struct RNG{
  U state;
  float next(){
    state^=state<<13;state^=state>>17;state^=state<<5;
    return float(state>>8)*(1.f/16777216.f);
  }
  V sphere(){
    for(int i=0;i<12;i++){
      V p={next()*2-1,next()*2-1,next()*2-1};
      float q=dot(p,p);
      if(q<=1&&q>1e-8f)return p*(1/sqrt(q));
    }
    return {0,1,0};
  }
};
inline U hash(U x){
  x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;
  return (x^(x>>16))|1u;
}
inline bool integer(float v,int a,int b){return v>=a&&v<=b&&v==int(v);}
// Validare prima di convertire in interi o indicizzare gli array.
inline U required(const Byte* bytes,U size){
  if(size<sizeof(Config)||size>84*1024*1024)return 0;
  const auto &c=*reinterpret_cast<const Config*>(bytes);
  if(c.tag!=7222||c.rev!=2||!integer(c.width,16,4096)||!integer(c.height,16,4096)||
    c.width*c.height>8400000||!integer(c.samples,1,128)||!integer(c.preset,0,2)||
    !integer(c.triangles,1,500000)||!integer(c.layers,0,5)||!integer(c.mode,0,3)||
    !(c.exposure>=.1f&&c.exposure<=5.f))return 0;
  const U n=U(c.triangles),pixels=U(c.width)*U(c.height);
  if(size!=sizeof(Config)+n*sizeof(Triangle)+U(c.layers)*1024*512*4)return 0;
  return n*(2*sizeof(Node)+sizeof(U))+pixels*(sizeof(V)+sizeof(Guide)+4);
}

struct Scene{
  const Config *cfg;
  const Triangle *tri;
  const Byte *tex;
  U w,h,nodes;
  Node *tree;
  U *order;
  V *sum;
  Guide *guide;
  Byte *out;
  void split(U index,U first,U count,U depth){
    Node &node=tree[index];
    V low={1e20f,1e20f,1e20f},high=-low;
    V cm=low,cM=high;
    for(U i=first;i<first+count;i++){
      const Triangle &t=tri[order[i]];
      low=lo(low,lo(t.a,lo(t.b,t.c)));high=hi(high,hi(t.a,hi(t.b,t.c)));
      const V c=t.centroid();cm=lo(cm,c);cM=hi(cM,c);
    }
    node={low-white*.0005f,high+white*.0005f,first,count};
    if(count<=5||depth>=40)return;
    const V size=cM-cm;
    const U axis=size.x>=size.y&&size.x>=size.z?0:size.y>=size.z?1:2;
    const float pivot=(cm.axis(axis)+cM.axis(axis))*.5f;
    U mid=first;
    for(U i=first;i<first+count;i++){
      if(tri[order[i]].centroid().axis(axis)<pivot){
        const U q=order[i];order[i]=order[mid];order[mid++]=q;
      }
    }
    if(mid<=first+count/16||mid>=first+count-count/16)mid=first+count/2;
    node.count=0;node.first=nodes;nodes+=2;
    split(node.first,first,mid-first,depth+1);
    split(node.first+1,mid,first+count-mid,depth+1);
  }
  bool prepare(const Byte *bytes,U size,Byte *work,U capacity){
    const U need=required(bytes,size);
    if(!need||capacity<need)return false;
    cfg=reinterpret_cast<const Config*>(bytes);
    const U n=U(cfg->triangles);
    const auto data=reinterpret_cast<const float*>(bytes);
    for(U i=0;i<32+33*n;i++)if(!(abs(data[i])<=2e7f))return false;
    if(abs(dot(cfg->forward,cfg->forward)-1)>.01f||abs(dot(cfg->light,cfg->light)-1)>.01f||
       cfg->green<0||cfg->green>255||cfg->blue<0||cfg->blue>255)return false;
    tri=reinterpret_cast<const Triangle*>(bytes+128);
    tex=bytes+128+n*sizeof(Triangle);
    for(U i=0;i<n;i++){
      const Triangle &f=tri[i];
      if(!integer(f.map,-1-int(cfg->layers),int(cfg->layers)-1)||f.rough<0||f.rough>1||f.metal<0||f.metal>1)return false;
      if(dot(f.na,f.na)>1.05f||dot(f.nb,f.nb)>1.05f||dot(f.nc,f.nc)>1.05f||
         f.color.x<0||f.color.y<0||f.color.z<0||f.color.x>8||f.color.y>8||f.color.z>8)return false;
      for(float x:f.uv)if(abs(x)>10000.f)return false;
    }
    w=U(cfg->width);h=U(cfg->height);
    tree=reinterpret_cast<Node*>(work);
    order=reinterpret_cast<U*>(tree+2*n);
    sum=reinterpret_cast<V*>(order+n);
    guide=reinterpret_cast<Guide*>(sum+w*h);
    out=reinterpret_cast<Byte*>(guide+w*h);
    for(U i=0;i<n;i++)order[i]=i;
    nodes=1;
    split(0,0,n,0);
    return true;
  }
  static float boxHit(const Node &b,V p,V inv,float limit){
    const V a=(b.low-p)*inv,c=(b.high-p)*inv;
    const V t=lo(a,c),u=hi(a,c);
    const float entry=max(0,max(t.x,max(t.y,t.z))),exit=min(limit,min(u.x,min(u.y,u.z)));
    return entry<=exit?entry:1e30f;
  }
  static float inv(float a){return abs(a)<1e-12f?(a<0?-1e15f:1e15f):1/a;}
  Hit intersect(V p,V direction,bool shadow=false)const{
    const V inverse={inv(direction.x),inv(direction.y),inv(direction.z)};
    Hit hit={1e12f,0,0,-1};
    U stack[48]={0},len=1;
    while(len){
      const Node &node=tree[stack[--len]];
      if(boxHit(node,p,inverse,hit.t)>hit.t)continue;
      if(!node.count){
        const U a=node.first,b=a+1;
        const float da=boxHit(tree[a],p,inverse,hit.t),db=boxHit(tree[b],p,inverse,hit.t);
        if(da<=hit.t&&db<=hit.t){
          stack[len++]=da<db?b:a;stack[len++]=da<db?a:b;
        }else if(da<=hit.t)stack[len++]=a;
        else if(db<=hit.t)stack[len++]=b;
        continue;
      }
      for(U i=node.first;i<node.first+node.count;i++){
        const U k=order[i];
        const Triangle &t=tri[k];
        const V u=t.b-t.a,v=t.c-t.a,s=cross(direction,v),diff=p-t.a;
        const float det=dot(u,s);
        if(abs(det)<1e-9f)continue;
        const float q=1/det,beta=q*dot(diff,s);
        if(beta<-.000001f||beta>1.000001f)continue;
        const V r=cross(diff,u);
        const float gamma=q*dot(direction,r);
        if(gamma<-.000001f||gamma+beta>1.000001f)continue;
        const float dist=q*dot(v,r);
        if(dist>.002f&&dist<hit.t){
          hit={dist,beta,gamma,int(k)};
          if(shadow)return hit;
        }
      }
    }
    return hit;
  }
  static int texel(float x,int size){
    float f=x-floor(x*.5f)*2;
    if(f>1)f=2-f;
    const int i=int(f*size);
    return i>=size?size-1:i<0?0:i;
  }
  V colorOf(const Triangle &t,float b,float c)const{
    const int code=int(t.map);
    if(code==-1)return t.color;
    const int layer=code<0?-2-code:code;
    const float a=1-b-c;
    const int x=texel(a*t.uv[0]+b*t.uv[2]+c*t.uv[4],1024);
    const int y=511-texel(a*t.uv[1]+b*t.uv[3]+c*t.uv[5],512);
    const Byte *pixel=tex+4*((layer*512+y)*1024+x);
    const V rgb=V{float(pixel[0]),float(pixel[1]),float(pixel[2])}*(1.f/255);
    const V lin=rgb*rgb*(rgb*.19f+white*.81f);
    const float lum=dot(lin,{.27f,.62f,.11f});
    if(code<-1)return t.color*min(1.28f,max(.70f,lum/.35f));
    const float ply=t.ply.x*a+t.ply.y*b+t.ply.z*c;
    if(ply>.5f){
      const float q=ply-floor(ply*.5f)*2;
      const float glue=min(q-floor(q),1-(q-floor(q)))<.045f?.38f:1;
      return (q>1?V{.44f,.24f,.11f}:V{.86f,.64f,.41f})*(glue*min(1.22f,max(.58f,lum/.66f)));
    }
    return t.color*lin;
  }
  V trace(V start,V direction,RNG &rng,U &key,V &base)const;
  void finish(U begin,U end,U samples)const;
  void rows(U begin,U end,U pass)const;
};
} // namespace ray
