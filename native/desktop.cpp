// Processo monouso. Solo un pacchetto binario in ingresso, fotogrammi RGBA
// in uscita. Nessun argomento, nome di file o richiesta di rete.
#include "light.hpp"
#include <algorithm>
#include <atomic>
#include <cstdio>
#include <thread>
#include <vector>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif

using ray::Byte;
using ray::U;
static_assert(sizeof(U)==4);

template<class Task>
void parallel(U height,Task task){
  const U count=std::clamp(std::thread::hardware_concurrency(),2u,9u)-1;
  std::atomic<U> next{0};
  auto work=[&]{
    for(U y=next.fetch_add(8);y<height;y=next.fetch_add(8))
      task(y,std::min(y+8,height));
  };
  std::vector<std::thread> pool;
  pool.reserve(count-1);
  for(U i=1;i<count;i++){
    try{pool.emplace_back(work);}
    catch(...){break;} // se il sistema è saturo, prosegui con meno thread
  }
  work();
  for(auto &thread:pool)thread.join();
}

int render(){
  U length=0;
  if(std::fread(&length,4,1,stdin)!=1||length<128||length>84*1024*1024)return 2;
  std::vector<Byte> data(length);
  if(std::fread(data.data(),1,length,stdin)!=length)return 2;
  const U required=ray::required(data.data(),length);
  if(!required)return 2;
  std::vector<Byte> workspace(required);
  ray::Scene scene{};
  if(!scene.prepare(data.data(),length,workspace.data(),required))return 2;
  const U total=U(scene.cfg->samples);
  for(U pass=1;pass<=total;pass++){
    parallel(scene.h,[&](U a,U b){scene.rows(a,b,pass-1);});
    // Le guide del filtro leggono anche righe vicine, dopo la barriera.
    const bool preview=pass==total||pass<=2||pass%4==0;
    const U header[2]={pass,preview?scene.w*scene.h*4:0};
    if(preview)parallel(scene.h,[&](U a,U b){scene.finish(a,b,pass);});
    if(std::fwrite(header,4,2,stdout)!=2||
      (preview&&std::fwrite(scene.out,1,header[1],stdout)!=header[1])||
      std::fflush(stdout))return 3;
  }
  return 0;
}
int main(){
#ifdef _WIN32
  _setmode(_fileno(stdin),_O_BINARY);
  _setmode(_fileno(stdout),_O_BINARY);
#endif
  try{return render();}
  catch(...){return 4;}
}
