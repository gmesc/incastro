#pragma once
// Le sei griglie sono centrate sul pezzo in mm. Le facce non condividono
// normali: la testa della fibra può avere UV diverse dalla costa.
API(boxMesh) void boxMesh(double w,double h,double d,int x,int y,int z,float* p,float* n,unsigned* ix){
  const double size[]={w,h,d};
  const int divs[]={x,y,z};
  unsigned vertex=0;
  // Ordine delle facce e diagonali condiviso con l'esportatore storico.
  const int right[]={2,0,0},up[]={1,2,1};
  for(int k=0;k<3;k++){
    const int u=right[k],v=up[k];
    const int cols=divs[u],rows=divs[v];
    for(int side=1;side>=-1;side-=2){
      const int du=k==0?-side:k==1?1:side,dv=k==1?side:-1;
      for(int j=0;j<=rows;j++)for(int i=0;i<=cols;i++,vertex++){
        p[3*vertex+k]=side*size[k]/2;
        p[3*vertex+u]=du*(i*(size[u]/cols)-size[u]/2);
        p[3*vertex+v]=dv*(j*(size[v]/rows)-size[v]/2);
        n[3*vertex+k]=side;n[3*vertex+u]=0;n[3*vertex+v]=0;
        if(i==cols||j==rows)continue;
        const unsigned below=vertex+cols+1;
        *ix++=vertex;*ix++=below;*ix++=vertex+1;
        *ix++=below;*ix++=below+1;*ix++=vertex+1;
      }
    }
  }
}

// Profili convessi delle mortase, dei tenoni e delle aperture fresate.
// Imbocco e fondo condividono le posizioni con i contorni delle facce.
API(walls) int walls(const collision::Vec* loop,unsigned count,const collision::Vec* center,
                     int inner,float* position,float* normal,unsigned* indices){
  using namespace collision;
  if(count<3||count>4096)return 0;
  for(unsigned i=0;i<count;i++){
    unsigned k=(i+1)%count;
    const Vec p=loop[i],q=loop[k],b=loop[count+i];
    const Vec n=cross({q.x-p.x,q.y-p.y,q.z-p.z},{b.x-p.x,b.y-p.y,b.z-p.z});
    const double len=__builtin_sqrt(dot(n,n));
    if(!(len>1e-10))return 0;
    bool flip=(dot({p.x-center->x,p.y-center->y,p.z-center->z},n)>0)==bool(inner);
    const double f=(flip?-1.:1.)/len;
    const Vec a[]={p,q,loop[count+k],b};
    for(auto r:a){
      *position++=r.x;*position++=r.y;*position++=r.z;
      *normal++=f*n.x;*normal++=f*n.y;*normal++=f*n.z;
    }
    const unsigned u=4*i;
    // Stessa diagonale del quadrilatero proiettato dal percorso JS.
    double component=__builtin_fabs(n.y)>__builtin_fabs(n.x)?n.y:n.x;
    if(__builtin_fabs(n.z)>__builtin_fabs(component))component=n.z;
    const unsigned ccw[]={2,3,0,0,1,2},cw[]={1,0,3,3,2,1};
    const unsigned *face=component>0?ccw:cw;
    const bool reverse=(component>0)==flip;
    for(unsigned j=0;j<6;j+=3){
      *indices++=u+face[j];
      *indices++=u+face[j+(reverse?2:1)];
      *indices++=u+face[j+(reverse?1:2)];
    }
  }
  return 1;
}
