import * as T from 'three'
import {mats} from './mobile.js'

// Più moduli possono usare finiture diverse. Ogni scena carica una volta
// ciascuna delle cinque mappe, riutilizzando le immagini dei campioni.
export function superfici(renderer,draw){
  const maps=new Map()
  function texture(key){
    if(maps.has(key))return maps.get(key)
    const img=document.querySelector('#finishes [data-wood="'+key+'"] img')
    if(!img)return null
    img.loading="eager"
    const map=new T.Texture(img)
    map.colorSpace=T.SRGBColorSpace
    map.wrapS=map.wrapT=T.MirroredRepeatWrapping
    map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
    const ready=()=>{map.needsUpdate=true;draw()}
    if(img.complete&&img.naturalWidth)ready()
    else img.addEventListener('load',ready,{once:true})
    maps.set(key,map)
    return map
  }
  const apply=(mat,key,selected,flags,tint)=>{
    const map=selected||flags.technical?null:texture(key)
    if(!!mat.map!==!!map)mat.needsUpdate=true
    mat.map=map
    mat.color.set(selected?(flags.section?'#f1aa38':'#46bdf6'):flags.technical?'#fafbfa':tint||(map?0xffffff:mats[key][1]))
  }
  apply.dispose=()=>{for(const map of maps.values())map.dispose();maps.clear()}
  return apply
}
// Sul bordo a vista del multistrato alterna le facce delle impiallacciature.
// La densità è indicativa. Alle scale piccole sfuma nel colore medio per
// evitare lo sfarfallio delle linee durante la rotazione.
export function birchEdges(shader){
  shader.vertexShader='attribute float ply; varying float vPly;\n'+
    shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vPly=ply;')
  shader.fragmentShader='varying float vPly;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
  #include <color_fragment>
  #ifdef USE_MAP
    float sizePx=fwidth(vPly);
    if(vPly>0.5){
      // La fascia scura è la testa delle fibre, alternata alla costa
      // longitudinale. La colla segue lo spessore, anche dentro le cave.
      float px=clamp(sizePx,0.003,1.6);
      float k=1.0-smoothstep(0.54,1.6,px);
      float rim=abs(fract(vPly+0.5)-0.5);
      float bond=(1.0-smoothstep(0.015,0.055+px*0.42,rim))*(1.0-smoothstep(0.4,1.0,px));
      float odd=smoothstep(-0.24-px,0.24+px,sin(3.14159265*vPly));
      float across=mix(0.5,odd,k);
      vec3 tone=mix(vec3(0.91,0.687,0.426),vec3(0.32,0.171,0.079),across);
      float grain=clamp(dot(diffuseColor.rgb,vec3(0.28,0.59,0.13))/0.67,0.5,1.3);
      diffuseColor.rgb=tone*mix(0.94,grain,0.72)*(1.0-0.72*bond);
    }
  #endif`)
}

// Mantiene le fibre dell'MDF, senza moltiplicare il colore per il bruno
// della texture grezza. La stessa tinta attraversa facce, coste e fori.
export function tintedMDF(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
  #ifdef USE_MAP
    vec3 fiber=texture2D(map,vMapUv).rgb;
    diffuseColor.rgb*=clamp(dot(fiber,vec3(0.27,0.62,0.11))/0.35,0.70,1.28);
  #endif`)
}
