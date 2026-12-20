#pragma once
// Linea elastica di una trave semplicemente appoggiata. Lunghezze in mm,
// carichi in N e modulo elastico in N/mm². Peso proprio sempre uniforme.
// Diagrammi di riferimento in docs/ARCHITETTURA.md.
API(bending) void bending(double length,double depth,double thick,double modulus,
  double selfWeight,double load,int point,unsigned steps,double *out){
  const double inertia=depth*thick*thick*thick/12;
  const double factor=length*length*length/(modulus*inertia);
  for(unsigned i=0;i<=steps;i++){
    const double x=double(i<steps-i?i:steps-i)/steps;
    const double distributed=x*(1-2*x*x+x*x*x)/24;
    const double center=x*(3-4*x*x)/48;
    out[i]=factor*(selfWeight*distributed+load*(point?center:distributed));
  }
}
