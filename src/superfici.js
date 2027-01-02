import * as T from 'three'
import {mats} from './mobile.js'

// Il banco, l'anteprima e lo Shop usano contesti WebGL distinti. Decodifica
// una sola volta la venatura intera e rilasciala con l'ultima vista.
const samples=new WeakMap()
function sample(img){
  let entry=samples.get(img)
  if(!entry){
    entry={users:0}
    samples.set(img,entry)
    img.loading='eager'
    entry.ready=readSample(img).then(pixels=>{
      if(!entry.users){pixels?.close?.();return}
      return entry.pixels=pixels
    })
  }
  entry.users++
  return entry
}
async function readSample(img){
  if(!img.complete)await new Promise(resolve=>{
    const done=()=>{
      img.removeEventListener('error',done)
      img.removeEventListener('load',done)
      resolve()
    }
    img.addEventListener('error',done)
    img.addEventListener('load',done)
  })
  if(!img.naturalWidth)return
  // WebGL ignora flipY se riceve un ImageBitmap. Ribalta i pixel alla lettura.
  if(typeof createImageBitmap==='function'){
    try{return await createImageBitmap(img,{imageOrientation:'flipY',premultiplyAlpha:'none'})}
    catch{} // Il percorso classico usa direttamente il campione HTML.
  }
  return img
}
function plain(key){
  const c=document.createElement('canvas')
  c.width=c.height=1
  const ctx=c.getContext('2d')
  if(ctx){ctx.fillStyle=mats[key][1];ctx.fillRect(0,0,1,1)}
  return c
}

export function superfici(renderer,draw){
  const maps=new Map()
  function texture(key){
    if(maps.has(key))return maps.get(key).map
    const img=document.querySelector('#finishes [data-wood="'+key+'"] img')
    if(!img)return null
    const entry=sample(img)
    const map=new T.Texture(entry.pixels||plain(key))
    map.colorSpace=T.SRGBColorSpace
    map.wrapS=map.wrapT=T.MirroredRepeatWrapping
    map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
    map.needsUpdate=true
    maps.set(key,{map,img,entry})
    if(!entry.pixels)entry.ready.then(pixels=>{
      if(!pixels||maps.get(key)?.map!==map)return
      // La memoria WebGL della tinta provvisoria da 1 px non è ridimensionabile.
      map.dispose()
      map.image=pixels;map.needsUpdate=true;draw()
    })
    return map
  }
  const apply=(mat,key,selected,flags,tint)=>{
    const map=selected||flags.technical?null:texture(key)
    if(!!mat.map!==!!map)mat.needsUpdate=true
    mat.map=map
    mat.color.set(selected?(flags.section?'#f1aa38':'#46bdf6'):flags.technical?'#fafbfa':tint||(map?0xffffff:mats[key][1]))
    // Il pezzo scelto e la vista tecnica mostrano il loro colore anche sopra la vernice.
    if(mat.userData?.coatOn)mat.userData.coatOn.value=selected||flags.technical?0:1
  }
  apply.dispose=()=>{
    for(const {map,img,entry} of maps.values()){
      map.dispose()
      if(--entry.users===0){
        entry.pixels?.close?.()
        samples.delete(img)
      }
    }
    maps.clear()
  }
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

// Vernice data a mano su singole facce: copre venatura, strati e tinta del
// foglio e conserva l'ombreggiatura del pannello. Si aggiunge dopo gli altri
// ritocchi dello stesso materiale, che restano validi sulle facce non dipinte.
export function coated(mat,zones=[]){
  const n=zones.length
  const base=Object.hasOwn(mat,'onBeforeCompile')?mat.onBeforeCompile:null
  const on=mat.userData.coatOn={value:1}
  const compile=shader=>{
    base?.(shader)
    shader.uniforms.coatOn=on
    if(n){
      shader.uniforms.zoneBounds={value:zones.map(z=>z.bounds)}
      shader.uniforms.zoneTone={value:zones.map(z=>z.tone)}
      shader.vertexShader='attribute vec3 coatPoint; varying vec3 vCoatPoint;\n'+
        shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vCoatPoint=coatPoint;')
      shader.fragmentShader=`varying vec3 vCoatPoint;
        uniform vec4 zoneBounds[${n}];
        uniform vec4 zoneTone[${n}];
        vec3 localCoat(vec3 base){
          for(int i=0;i<${n};i++){
            vec4 r=zoneBounds[i];
            if(abs(vCoatPoint.z-zoneTone[i].w)<0.5 &&
              all(greaterThanEqual(vCoatPoint.xy,r.xy)) && all(lessThanEqual(vCoatPoint.xy,r.zw)))return zoneTone[i].rgb;
          }
          return base;
        }
      `+shader.fragmentShader
    }
    shader.vertexShader='attribute vec3 coat; varying vec3 vCoat;\n'+
      shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vCoat=coat;')
    shader.fragmentShader='varying vec3 vCoat; uniform float coatOn;\n'+shader.fragmentShader.replace('#include <alphamap_fragment>',`
  vec3 paint=${n?'localCoat(vCoat)':'vCoat'};
  if(coatOn>0.5&&paint.r>=0.0){
    #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
      paint*=vColor.rgb;
    #endif
    diffuseColor.rgb=paint;
  }
  #include <alphamap_fragment>`)
  }
  // Un programma per combinazione: il testo della funzione composta sarebbe sempre lo stesso.
  compile.toString=()=>'coat/'+n+'/'+(base?base.toString():'')
  mat.onBeforeCompile=compile
  mat.customProgramCacheKey=()=>compile.toString()
}
