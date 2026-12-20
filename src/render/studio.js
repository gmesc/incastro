import {whenClosed} from '../runtime/dialog.js'
import {scene3D} from '../scena.js'
import {esc} from '../shop-dati.js'
import {icon} from '../icons.js'
import {lightPresets} from './look.js'
import {packScene} from './scene-file.js'
import {renderPacket} from './run.js'
import {engine} from '../engine/kernel.js'
import {movingDoors} from '../cucina3d.js'

function download(canvas,title){
  canvas.toBlob(blob=>{
    if(!blob)return
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download=title.replace(/[^a-zA-ZÀ-ÿ0-9 _.-]/g,'_')+' - Render.png'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  },'image/png')
}
export function studioDialog(api,ctx){
  const {file,model,view,articles}=ctx
  const mobile=movingDoors(model).length||model.drawers?.length
  const native=!!window.incastroDesktop?.render
  const flags={preview:true,realistic:true,perspective:true,wall:!!ctx.combined,preset:0,aperture:0}
  const lights=lightPresets.map((l,i)=>'<label><input type="radio" name="light" value="'+i+'" '+(!i?'checked':'')+'><span class="sw-light sw-'+i+'"></span>'+l.name+'</label>').join('')
  api.modal('Studio di rendering','<div id="studio">'+
    '<section class="studio-main"><div class="studio-stage">'+
    '<div class="studio-host"><svg data-dims hidden></svg><svg data-axes hidden></svg></div>'+
    '<canvas class="studio-photo" hidden aria-label="Rendering del progetto"></canvas></div>'+
    '<div class="studio-tools"><b>'+esc(file.name)+'</b><div>'+
      '<button data-pose="iso" class="link" title="Inquadra il mobile">'+icon('cube',16)+' 3D</button>'+
      '<button data-pose="front" class="link">Fronte</button><button data-pose="side" class="link">Lato</button>'+
      '<button data-pose="top" class="link">Alto</button></div></div>'+
    '<p class="studio-help">Trascina per ruotare. Scorri per regolare lo zoom.</p></section>'+
    '<aside class="studio-setup"><fieldset><legend>Illuminazione</legend><div class="studio-light">'+lights+'</div></fieldset>'+
    '<label class="studio-range" '+(!mobile?'hidden':'')+'>Apertura <output>0%</output><input type="range" min="0" max="100" value="0" aria-label="Apertura ante e cassetti"></label>'+
    '<fieldset class="studio-view"><legend>Inquadratura</legend>'+
    '<label>Proiezione<select name="projection"><option value="photo">Prospettiva</option><option value="ortho">Ortogonale</option></select></label>'+
    '<label>Ambiente<select name="room"><option value="plain">Fondale continuo</option><option value="wall" '+(flags.wall?'selected':'')+'>Parete e pavimento</option></select></label></fieldset>'+
    '<fieldset><legend>Immagine</legend><label>Risoluzione<select name="pixels">'+
      '<option value="640">640 × 480</option><option value="960" selected>960 × 720</option><option value="1600">1.600 × 1.200</option><option value="2560">2.560 × 1.920</option><option value="3200">3.200 × 2.400</option></select></label>'+
      '<label>Qualità<select name="samples"><option value="4">Bozza · 4 campioni</option><option value="16" selected>Standard · 16 campioni</option><option value="64">Alta · 64 campioni</option></select></label></fieldset>'+
    '<div class="studio-result"><progress max="1" value="0" aria-label="Avanzamento del rendering" hidden></progress>'+
    '<p role="status"></p><button class="primary" id="studioStart">Genera render</button>'+
    '<button class="outline" id="studioSave" hidden>'+icon('download',16)+' Salva PNG</button></div>'+
    '</aside></div>')
  const panel=document.getElementById('studio'),el=s=>panel.querySelector(s)
  const host=el('.studio-host'),photo=el('.studio-photo'),meter=el('progress'),message=el('[role=status]')
  const start=el('#studioStart'),save=el('#studioSave'),range=el('[type=range]'),opts=panel.querySelectorAll('fieldset, input, [data-pose]')
  let viewer,running,closed=false
  function ready(){
    photo.hidden=true;save.hidden=meter.hidden=true
    host.inert=false
    start.textContent='Genera render'
    message.textContent='Anteprima realistica'
    el('.studio-help').textContent='Trascina per ruotare. Scorri per regolare lo zoom.'
  }
  function lock(active){
    for(const input of opts)input.disabled=active
    host.inert=active||!photo.hidden
    panel.setAttribute('aria-busy',String(active))
  }
  function close(){
    if(closed)return
    closed=true
    running?.abort();viewer?.dispose()
    photo.width=photo.height=0
  }
  whenClosed(panel,close)
  try{
    viewer=scene3D(host,()=>{},()=>{})
    viewer.update(view,model,flags,articles)
    viewer.fit('iso')
  }catch(e){
    start.disabled=true
    message.textContent='Anteprima non disponibile. Attiva WebGL 2 e riapri lo studio.'
    console.error(e);return
  }
  ready()
  if(!engine()&&!native){
    start.disabled=true
    message.textContent='Il calcolo della luce richiede WebAssembly.'
  }
  for(const button of panel.querySelectorAll('[data-pose]'))button.onclick=()=>{ready();viewer.fit(button.dataset.pose)}
  for(const light of panel.querySelectorAll('[name=light]'))light.onchange=()=>{
    ready();flags.preset=Number(light.value);viewer.lighting(flags.preset)
  }
  range.oninput=()=>{
    ready();flags.aperture=+range.value
    el('output').textContent=range.value+'%';viewer.opening(false)
  }
  for(const select of panel.querySelectorAll('select'))select.onchange=ready
  el('[name=projection]').onchange=e=>{
    ready();flags.perspective=e.target.value==='photo';viewer.lighting(flags.preset)
  }
  el('[name=room]').onchange=e=>{
    ready();flags.wall=e.target.value==='wall';viewer.lighting(flags.preset)
  }
  save.onclick=()=>download(photo,file.name)
  start.onclick=async()=>{
    if(running){running.abort();return}
    if(!photo.hidden){ready();return}
    const width=+el('[name=pixels]').value,height=width*.75,samples=+el('[name=samples]').value
    running=new AbortController()
    const {signal}=running
    meter.value=0;meter.hidden=false;lock(true)
    start.textContent='Interrompi'
    message.textContent='Preparo i materiali…'
    el('.studio-help').textContent=(native?'C++ nativo':'C++ · WebAssembly')+' · '+width+' × '+height+' px'
    const time=performance.now()
    try{
      const packet=await packScene(viewer.snapshot(),{width,height,samples,preset:flags.preset},signal)
      signal.throwIfAborted()
      if(closed)return
      photo.width=width;photo.height=height
      const canvas=photo.getContext('2d')
      await renderPacket(packet,signal,({image,progress,pass})=>{
        if(signal.aborted)return
        meter.value=progress
        if(image){
          const bytes=new Uint8ClampedArray(image.buffer,image.byteOffset,image.byteLength)
          canvas.putImageData(new ImageData(bytes,width,height),0,0)
          photo.hidden=false
        }
        message.textContent='Calcolo della luce · '+Math.round(progress*100)+'%'+(pass?' · '+pass+'/'+samples:'')
      })
      signal.throwIfAborted()
      message.textContent='Pronto in '+((performance.now()-time)/1000).toLocaleString('it-IT',{maximumFractionDigits:1})+' s'
    }catch(err){
      if(signal.aborted)message.textContent=photo.hidden?'Calcolo interrotto.':'Calcolo interrotto. Puoi salvare la bozza.'
      else message.textContent='Render non riuscito. '+err.message
    }finally{
      running=null
      if(!closed){
        lock(false);meter.hidden=true
        start.textContent=photo.hidden?'Genera render':'Torna all’anteprima'
        save.hidden=photo.hidden
      }
    }
  }
}
