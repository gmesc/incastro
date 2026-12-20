#pragma once
#include "tracer.hpp"
namespace ray {
// Campionamento di una sorgente estesa, visibilità dal punto colpito,
// rimbalzi diffusi e riflessioni con rugosità. Colori accumulati in luce lineare.
inline V Scene::trace(V p,V d,RNG &rng,U &key,V &base)const{
  const Config &c=*cfg;
  const bool dark=c.preset==2;
  const float area=c.preset==1?.16f:.30f;
  const V sun=c.preset==2?V{.79f,.88f,1}:V{1,c.green/255,c.blue/255};
  V radiance={},weight=white;
  for(int bounce=0;bounce<3;bounce++){
    const Hit hit=intersect(p,d);
    const float floorT=d.y<-.0001f?(c.ground-.08f-p.y)/d.y:-1;
    const float wallT=(U(c.mode)&2u)&&d.z<-.0001f?(c.wall-p.z)/d.z:-1;
    const bool wallHit=wallT>.01f&&wallT<hit.t&&(!(floorT>.01f)||wallT<floorT);
    const bool floorHit=floorT>.01f&&floorT<hit.t&&!wallHit;
    const bool room=wallHit||floorHit;
    if(hit.face<0&&!room){
      if(!bounce)return c.background;
      const float sky=sat(.48f+.48f*d.y);
      V env=mix(V{.73f,.61f,.5f},V{.83f,.92f,1},sky)*(dark?.43f:.69f);
      float light=sat((dot(d,c.light)-.94f)*16.66666f);
      radiance=radiance+weight*(env+sun*(light*light*.8f));
      break;
    }
    V n,albedo;
    float metal=0,rough=1;
    if(room){
      n=wallHit?V{0,0,1}:V{0,1,0};albedo=c.background*.73f;
      p=p+d*(wallHit?wallT:floorT);
    }else{
      const Triangle &t=tri[hit.face];
      p=p+d*hit.t;
      n=unit(t.na*(1-hit.u-hit.v)+t.nb*hit.u+t.nc*hit.v);
      if(dot(n,n)<.5f)n=unit(cross(t.b-t.a,t.c-t.a));
      if(dot(d,n)>0)n=-n;
      albedo=colorOf(t,hit.u,hit.v);
      rough=t.rough;metal=t.metal;
    }
    if(!bounce&&!room){
      const Triangle &t=tri[hit.face];
      const V plane=unit(cross(t.b-t.a,t.c-t.a));
      const float distance=dot(plane,t.a);
      U nx=U(sat(.5f+plane.x*.5f)*126+.5f),ny=U(sat(.5f+plane.y*.5f)*126+.5f);
      key=2u+(hash(U(int(distance*4))^(nx<<24)^(ny<<16)^(plane.z<0?1<<15:0))>>1);
      base=lo(white,albedo*.94f+white*.06f);
    }
    p=p+n*.045f;
    const V l=unit(c.light+rng.sphere()*area);
    const float angle=sat(dot(n,l));
    const bool lit=angle>0&&intersect(p,l,true).face<0;
    if(room){
      if(bounce==0){
        if(wallHit)key=0xfffffffeu;
        // Fondale continuo con ombra di contatto. Il pavimento conserva
        // il colore del fondale anche in proiezione ortografica frontale.
        const Hit near=intersect(p,unit(n+rng.sphere()));
        const float ao=near.face<0?0:1/(1+near.t*.014f);
        // Parete opaca e pavimento hanno due normali e due livelli
        // di luce diversi. Ciascun piano occlude la luce diffusa dell'altro.
        const float edge=wallHit?p.y-c.ground:p.z-c.wall;
        const float contact=(U(c.mode)&2u)?1-.24f/(1+.015f*abs(edge)):1;
        const float ambient=wallHit?.77f:1;
        const float shade=(lit?1.f:.62f)*(1-.56f*ao)*contact*ambient;
        return c.background*shade;
      }
      radiance=radiance+weight*albedo*(lit?.75f:.24f);
      break;
    }
    const V diffuse=albedo*(1-metal);
    const float grazing=1-sat(-dot(n,d)),fifth=grazing*grazing*grazing*grazing*grazing;
    const V f0=mix(white*.037f,albedo,metal);
    const V fresnel=mix(f0,white,fifth*.73f);
    if(lit){
      const V h=unit(l-d);
      const float nh=sat(dot(n,h)),a=max(.025f,rough*rough),a2=a*a;
      const float k=1-nh*nh*(1-a2),shine=min(5.f,a2/(4.f*k*k+.000001f));
      radiance=radiance+weight*sun*(diffuse+fresnel*shine)*(angle*(dark?1.47f:1.16f));
    }
    radiance=radiance+weight*diffuse*(dark?.026f:.058f);
    if(bounce==2)break;
    const V reflected=d-n*(2*dot(n,d));
    const float spec=metal*.82f+fifth*.08f;
    if(spec<.02f)radiance=radiance+weight*fresnel*(.38f-.25f*rough);
    if(spec>=.02f&&rng.next()<spec){
      d=unit(reflected+rng.sphere()*(rough*rough*.84f));
      if(dot(d,n)<0)d=reflected;
      weight=weight*fresnel*(1.f/spec);
    }else{
      d=unit(n+rng.sphere());
      weight=weight*diffuse*(.89f/(1.f-spec));
    }
    weight=lo(weight,white*1.45f);
  }
  return lo(white*3.5f,hi({},radiance));
}
inline Byte channel(float v){
  // Compressione graduale delle alte luci e trasferimento sullo schermo.
  const float t=v<.7f?v:.7f+.3f*(v-.7f)/(v-.4f);
  return Byte(sqrt(sat(t))*255+.5f);
}
inline void Scene::rows(U begin,U end,U pass)const{
  const Config &c=*cfg;
  const float invCount=1.f/(pass+1);
  for(U y=begin;y<end;y++)for(U x=0;x<w;x++){
    const U i=x+y*w;
    RNG rng={hash(i^(hash(pass+274))^0xd3fd3bd1u)};
    const float dx=(x+rng.next())*(2.f/w)-1,dy=1-(y+rng.next())*(2.f/h);
    U key=1;V base=white;
    const bool perspective=(U(c.mode)&1u)!=0;
    const V offset=c.right*dx+c.up*dy;
    const V value=trace(perspective?c.eye:c.eye+offset,
                        perspective?unit(c.forward+offset):c.forward,rng,key,base);
    Guide &g=guide[i];
    if(pass){
      if(g.key!=key)key=0;
      base=mix(g.color(),base,invCount);
    }
    g={key,Byte(sat(base.x)*255+.5f),Byte(sat(base.y)*255+.5f),Byte(sat(base.z)*255+.5f),0};
    sum[i]=pass?sum[i]+value:value;
  }
}
inline void Scene::finish(U begin,U end,U passes)const{
  const float gain=cfg->exposure/passes;
  const int r=passes<12?4:passes<40?3:2;
  for(U y=begin;y<end;y++)for(U x=0;x<w;x++){
    const U i=y*w+x;
    V color=sum[i]*gain;
    if(guide[i].key){
      const V alb=guide[i].color();
      V total={};float wt=0;
      for(int j=-r;j<=r;j++)for(int k=-r;k<=r;k++){
        if(x+k>=w||y+j>=h)continue;
        const U neighbor=(y+j)*w+x+k;
        if(guide[i].key!=guide[neighbor].key)continue;
        const V a=guide[neighbor].color(),v=sum[neighbor];
        const float f=1/(1+(k*k+j*j)*.25f);
        total=total+V{v.x/a.x,v.y/a.y,v.z/a.z}*f;
        wt+=f;
      }
      color=total*alb*(gain/wt);
    }
    Byte *dst=out+i*4;
    dst[0]=channel(color.x);dst[1]=channel(color.y);dst[2]=channel(color.z);dst[3]=255;
  }
}
}
