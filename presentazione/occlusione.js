import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

// Il colore resta sul canvas antialias. Usiamo la profondità del secondo
// passaggio solo per modulare il contatto tra superfici vicine.
export function occlusione(scene,camera,renderer){
  if(!renderer.extensions.has('EXT_color_buffer_float'))return ()=>{}
  const ao=new GTAOPass(scene,camera,1,1,undefined,
    {radius:220,thickness:310,samples:12,distanceFallOff:.74,scale:1.18},
    {depthPhi:42,normalPhi:3.6,radius:5,samples:12})
  ao.output=GTAOPass.OUTPUT.Off
  const ultimo=new FullScreenQuad(ao.blendMaterial)
  ao.blendMaterial.uniforms.tDiffuse.value=ao.pdRenderTarget.texture
  return (intensita,raggio)=>{
    if(intensita<.002)return
    const {width,height}=renderer.domElement
    const livello=Math.min(1,Math.sqrt(1296000/(width*height)))
    const w=Math.ceil(width*livello),h=Math.ceil(height*livello)
    if(ao.width!==w||ao.height!==h)ao.setSize(w,h)
    const esclusi=[]
    scene.traverseVisible(o=>{
      if(o.isMesh&&(!o.material.depthWrite||o.material.opacity<.6)){
        esclusi.push(o);o.visible=false
      }
    })
    const ombre=renderer.shadowMap.autoUpdate,pulisci=renderer.autoClear
    try{
      renderer.shadowMap.autoUpdate=false
      ao.updateGtaoMaterial({radius:raggio,thickness:raggio*1.3})
      ao.render(renderer)
      renderer.setRenderTarget(null)
      renderer.autoClear=false
      ao.blendMaterial.uniforms.intensity.value=intensita
      ultimo.render(renderer)
    }finally{
      renderer.setRenderTarget(null)
      renderer.autoClear=pulisci
      renderer.shadowMap.autoUpdate=ombre
      for(const o of esclusi)o.visible=true
    }
  }
}
