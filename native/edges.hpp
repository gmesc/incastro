#pragma once
// Identità geometrica anziché indice del vertice: UV e normali creano vertici
// distinti su uno stesso spigolo. Risoluzione di 0,0001 mm solo per il disegno.
namespace edges {
struct Point {float x,y,z;};
struct Key {int x,y,z;};
inline int snap(float x){return (int)__builtin_floor((double)x*10000.0+.5);}
inline Key key(Point p){return {snap(p.x),snap(p.y),snap(p.z)};}
inline bool equal(Key u,Key v){return u.x==v.x&&u.y==v.y&&u.z==v.z;}
inline unsigned mix(unsigned n){
  n^=n>>16;n*=0x7feb352du;n^=n>>15;n*=0x846ca68bu;
  return n^(n>>16);
}
inline unsigned code(Key p){return mix(p.x)^mix(373u+p.y)^mix(7919u+p.z);}
struct Entry {unsigned a,b;Point normal;unsigned state;};
static_assert(sizeof(Entry)==24);
inline Point normal(Point a,Point b,Point c){
  using namespace collision;
  Vec s=cross({b.x-a.x,b.y-a.y,b.z-a.z},{c.x-a.x,c.y-a.y,c.z-a.z});
  const double d=dot(s,s),q=d>0?1/__builtin_sqrt(d):0;
  return {(float)(s.x*q),(float)(s.y*q),(float)(s.z*q)};
}
}
// Ogni lato condiviso compare in direzioni opposte nei due triangoli di un solido.
API(creases) int creases(const edges::Point* points,unsigned vertices,const unsigned *index,unsigned count,
                         edges::Entry* table,unsigned capacity,edges::Point *out,double cosine){
  using namespace edges;
  if(!capacity||(capacity&(capacity-1))||capacity<=count||count%3)return -1;
  for(unsigned i=0;i<capacity;i++)table[i].state=0;
  unsigned n=0;
  for(unsigned i=0;i<count;i+=3){
    const unsigned *ids=index+i;
    if(ids[0]>=vertices||ids[1]>=vertices||ids[2]>=vertices)return -1;
    const Key keys[3]={key(points[ids[0]]),key(points[ids[1]]),key(points[ids[2]])};
    if(equal(keys[0],keys[1])||equal(keys[1],keys[2])||equal(keys[0],keys[2]))continue;
    const Point v=normal(points[ids[0]],points[ids[1]],points[ids[2]]);
    unsigned codes[3]={code(keys[0]),code(keys[1]),code(keys[2])};
    for(unsigned j=0;j<3;j++){
      const unsigned k=(j+1)%3;
      unsigned slot=(codes[j]^codes[k])&(capacity-1);
      for(;;slot=(slot+1)&(capacity-1)){
        Entry &edge=table[slot];
        if(!edge.state){edge={ids[j],ids[k],v,1};break;}
        const Key p=key(points[edge.a]),q=key(points[edge.b]);
        if(equal(keys[j],p)&&equal(keys[k],q))break;
        if(!equal(keys[j],q)||!equal(keys[k],p))continue;
        if(edge.state==1){
          const Point w=edge.normal;
          if(v.x*w.x+v.y*w.y+v.z*w.z<=cosine){
            out[n++]=points[ids[j]];out[n++]=points[ids[k]];
          }
          edge.state=2;
        }
        break;
      }
    }
  }
  for(unsigned i=0;i<capacity;i++)if(table[i].state==1){
    out[n++]=points[table[i].a];out[n++]=points[table[i].b];
  }
  return n;
}
