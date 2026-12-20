// ABI 1. I puntatori WebAssembly sono offset in byte, le lunghezze contano elementi.
#ifdef __wasm__
#define API(name) extern "C" __attribute__((export_name(#name)))
#else
#define API(name) extern "C"
#endif
API(version) int version(){return 1;}
#include "collision.hpp"
#include "bending.hpp"
#include "edges.hpp"
#include "geometry.hpp"
#include "surface.hpp"
#include "light.hpp"

#ifdef __wasm__
static ray::Scene renderer{};
API(needed) unsigned needed(const unsigned char* bytes,unsigned size){return ray::required(bytes,size);}
API(prepare) unsigned prepare(const unsigned char* bytes,unsigned size,unsigned char* work,unsigned capacity){
  if(!renderer.prepare(bytes,size,work,capacity))return 0;
  return (unsigned)(__UINTPTR_TYPE__)renderer.out;
}
API(resolveFrame) void resolveFrame(unsigned passes){
  if(passes&&passes<=renderer.cfg->samples)renderer.finish(0,renderer.h,passes);
}
API(trace) void trace(unsigned first,unsigned end,unsigned pass){
  if(first<end&&end<=renderer.h&&pass<renderer.cfg->samples)renderer.rows(first,end,pass);
}
#endif
