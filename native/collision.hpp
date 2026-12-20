#pragma once
namespace collision {
struct Vec {double x,y,z;};
struct Box {Vec center; double half[3]; Vec axis[3];};
static_assert(sizeof(Box)==15*sizeof(double));
inline double dot(Vec a,Vec b){return a.x*b.x+a.y*b.y+a.z*b.z;}
inline Vec cross(Vec a,Vec b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
inline double radius(const Box &box,Vec n){
  double r=0;
  for(int i=0;i<3;i++)r+=box.half[i]*__builtin_fabs(dot(box.axis[i],n));
  return r;
}
}
// Separazione con segno (mm), tre assi per pezzo più i nove prodotti vettoriali.
// Un limite finito consente di terminare appena si dimostra che c'è luce sufficiente.
namespace collision {
inline double distance(const Box &a,const Box &b,double limit){
  Vec delta={b.center.x-a.center.x,b.center.y-a.center.y,b.center.z-a.center.z};
  double best=-__builtin_inf();
  auto test=[&](Vec n){
    double d=__builtin_fabs(dot(n,delta))-radius(a,n)-radius(b,n);
    if(d>best)best=d;
    return best>=limit;
  };
  for(Vec n:a.axis)if(test(n))return best;
  for(Vec n:b.axis)if(test(n))return best;
  for(Vec u:a.axis)for(Vec w:b.axis){
    const Vec n=cross(u,w);
    const double s=dot(n,n);
    if(s<=1e-14)continue;
    const double k=1/__builtin_sqrt(s);
    if(test({n.x*k,n.y*k,n.z*k}))return best;
  }
  return best;
}
struct Volume{Box box;double bounds[3],group;};
static_assert(sizeof(Volume)==19*sizeof(double));
inline bool near(const Volume &a,const Volume &b,double gap){
  const Vec p=a.box.center,q=b.box.center;
  return __builtin_fabs(p.x-q.x)<a.bounds[0]+b.bounds[0]+gap-1e-6&&
         __builtin_fabs(p.y-q.y)<a.bounds[1]+b.bounds[1]+gap-1e-6&&
         __builtin_fabs(p.z-q.z)<a.bounds[2]+b.bounds[2]+gap-1e-6;
}
}
API(separation) double separation(const collision::Box* boxes,double limit){
  return collision::distance(boxes[0],boxes[1],limit);
}

// Scansione di una posa completa. [mobili][fissi][eventuali posizioni di riposo].
// Prima la scatola allineata agli assi, poi le prove sui 15 assi orientati.
API(contacts) int contacts(const collision::Volume* boxes,unsigned moving,unsigned fixed,
                           int individual,double gap,double* out,unsigned capacity){
  using namespace collision;
  unsigned count=0;
  for(unsigned i=0;i<moving;i++){
    const auto &a=boxes[i];
    const unsigned n=moving+fixed;
    for(unsigned k=0;k<n;k++){
      if(!individual&&k>=fixed&&k-fixed<=i)continue;
      const unsigned j=k<fixed||individual?moving+k:k-fixed;
      const auto &b=boxes[j];
      if(a.group==b.group||!near(a,b,gap))continue;
      const double d=distance(a.box,b.box,gap);
      if(d>=gap-1e-6)continue;
      if(count>=capacity)return -1;
      out[count*3]=i;out[count*3+1]=j;out[count*3+2]=d;
      count++;
    }
  }
  return int(count);
}
