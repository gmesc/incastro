// Dalla radice del repository: node Spazio/strumenti/spazio.mjs
// La proposta è autosufficiente e usa la geometria e i calcoli della UI di base.
import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {mats} from '../src/mobile.js'

const path=s=>fileURLToPath(new URL(s,import.meta.url))
const read=s=>readFile(path(s),'utf8')
const ui='../',src=ui+'src/'
const licenses=await Promise.all(['../../node_modules/three/LICENSE','../../Panelizer-LICENSE.txt',ui+'fonti/OFL-Atkinson.txt'].map(read))
const palette={
  e30613:'0ea5e9',ff5143:'46bdf6','661515':'075985','870103':'075985',
  b4362b:'0369a1',cf392e:'0369a1',ffdddd:'d0edfa',ffdedd:'e0f2fe',f6d6d6:'ccecff',fff3f3:'eaf6fd'
}
const theme=s=>s.replace(/(#|0x)([0-9a-f]{6})\b/gi,(_,prefix,value)=>prefix+(palette[value.toLowerCase()]||value))
function extend(str,patches){
  for(const [token,replacement] of patches){
    if(!str.includes(token))throw Error('Verificare integrazione Spazio per '+token)
    str=str.replace(token,()=>replacement)
  }
  return str
}
const files=['swiss','comandi','stile','officina','assistente','riferimento','giunti','stampa','tavole','cucina']
let css=theme((await Promise.all(files.map(name=>read(src+name+'.css')))).join('\n'))
css+='\n'+(await read('stili.css'))+'\n'+await read('spazio.css')
let fonts=css.match(/@font-face\s*\{[^}]*\}/g).join('\n')
css=css.replace(/@font-face\s*\{[^}]*\}/g,'')
for(const subset of ['lat','ext']){
  const bytes=await readFile(path(ui+'fonti/AHNext-normal-'+subset+'.woff2'))
  fonts=fonts.replace('ATKINSON-'+subset,'data:font/woff2;base64,'+bytes.toString('base64'))
}
const selectionScript=await read('selezione.js')
const phaseMotion=`
  const phaseHighlight=selectionMarker('phaseHighlight')
  window.addEventListener('resize',phaseHighlight.cancel)
  reducedMotion.addEventListener('change',phaseHighlight.cancel)`
const lab={
  css:theme(await read(src+'comandi.css')+await read(src+'laboratorio.css'))+'\n'+await read('laboratorio.css'),
  script:"const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')\n"+selectionScript+'\n'+extend(await read(src+'banco.js'),[
    ['incastro.laboratorio.v1.','incastro.spazio.laboratorio.v1.'],
    ["const phases=all('[data-phase]'),menus=all('.index')","const phases=all('[data-phase]'),menus=all('.index')"+phaseMotion],
    ['    highlight()\n    persist()\n  }\n  function byId','    phaseHighlight.moveTo(phases[phase])\n    highlight()\n    persist()\n  }\n  function byId']
  ]),
  license:licenses.slice(1).join('\n')
}
const addApp=selectionScript+'\n'+await read('spazio.js')
const addScene=await read('proiezione.js')
function until(source,from,until,block){
  const start=source.indexOf(from),end=source.indexOf(until,start)
  if(start<0||end<0)throw Error('Sezione sorgente mancante: '+from+' → '+until)
  return source.slice(0,start)+block+source.slice(end)
}

function appHooks(code){
  // Stessa validazione e stessa sezione Costruzione della UI originale.
  code=until(code,'function props(){',"section('Costruzione',","function props(){\n  if(deck.dataset.tool!=='build')return toolFields()\n  return ")
  return extend(code,[
    ['incastro.ui.prova.v1','incastro.spazio.progetto.v1'],
    [' · Incastro UI',' · Incastro Spazio'],
    ["$('file').querySelector('b').textContent=p.name","$('projectName').textContent=$('projectName').title=p.name"],
    ['Trascina per ruotare &nbsp;·&nbsp; Scorri per lo zoom','Clicca una quota per modificarla &nbsp;·&nbsp; Trascina per ruotare'],
    ['<b>Incastro UI</b>',"<b>Spazio</b> permette di modificare le quote sul modello. Scegli un vano sul disegno oppure apri <b>Ripiani</b> per configurare ripiani e ante. In <b>Materiali</b> scegli finitura, spessore e verso della vena. Trascina il pannello dal titolo o dalla presa a sei punti. Per richiuderlo premi Esc o la freccia a sinistra di Misure. Incastro"],
    ['Apri il nome del progetto','Premi il logo di Incastro'],
    ['Apri il nome in alto','Premi il logo in alto a sinistra'],
    ['In Costruzione, sotto Montaggio','In Struttura, sotto Montaggio'],
    ['<b>Tavole → Laboratorio</b>','<b>Officina → Laboratorio</b>'],
    ['if(reset){\n    bay=0;', 'if(reset){\n    closeSide();bay=0;'],
    ["if(tab==='model')components()", "if(tab==='model'){components();syncBench()}"],
    ["bay:b=>{bay=+b.dataset.index;fields()}", "bay:pickBay"],
    ["$$('.dropdown').forEach(d=>d.classList.toggle('currentNav',!!d.querySelector('button[aria-pressed=true]')))","syncNavigation()"],
    ['function work(refresh=false){','function renderWork(refresh=false){'],
    ['{project:p,saveFile,saveRows,isCurrent,rebuild:next=>{',
      '{project:p,saveFile,saveRows,isCurrent,onSelection:referenceHighlight.moveTo,rebuild:next=>{'],
    ["$$('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view))","setActiveView(view)"],
    ["$$('[data-view]').forEach(el=>el.setAttribute('aria-pressed','false'))","setActiveView()"],
    ['function closeSide(){', "function closeSide(source){\n  hideInspector(source==='escape')"],
    ["smallScreen.addEventListener('change',closeSide)", "smallScreen.addEventListener('change',()=>{if(tab!=='model')closeSide()})"],
    ["if(d.pick){highlight(d.pick);closeSide();", "if(d.pick){highlight(d.pick);"],
    ['if(mode&&smallScreen.matches', "if(mode&&tab!=='model'&&smallScreen.matches"],
    ["b.title=on?'Mostra le proprietà':'Amplia l’area 3D'", "b.title=on?'Mostra strumenti':'Nascondi strumenti'\n  if(on){closeSide();highlight('')}"],
    ["if(e.target.matches('input,select')){", "if(e.key==='Escape'&&deck.dataset.tool){\n    if(e.target.matches('input,select'))fields()\n    closeSide('escape');return\n  }\n  if(e.target.matches('input,select')){"],
    ["$(b.getAttribute('aria-controls')).hidden=false","$(b.getAttribute('aria-controls')).hidden=false\n    alignMenu(b)"],
    ['renderIcons()\ntry{scene=',addApp+'\nrenderIcons()\ntry{scene=']
  ])
}
function sceneHooks(code){
  // La dimensione dell'inquadratura dipende solo dalla scena e dalla finestra.
  return extend(code,[
    ['const tex=wood(),sh=shadow()', 'const sh=shadow()\n  '+addScene],
    ['const {position:q,normal:n,uv,shade}=g.attributes',`const {position:q,normal:n,uv,shade}=g.attributes
  const scale=mats[p.mat][2]?1680:510
  const edge=p.mat==='betulla'?{V:0,T:0,H:1,F:2,P:2}[piece.kind]:null
  const ply=edge==null?null:new Float32Array(q.count)
  const layers=ply?Math.max(3,Math.round((piece.t/1.5-1)/2)*2+1):0`],
    ['uv.setXY(i,v[u]/1410+idx*.271+.5,v[b]/705+idx*.613+.5)',`uv.setXY(i,v[u]/scale+.5+(idx*.297%1-.5)*.29,v[b]*2/scale+.5+(idx*.619%1-.5)*.61)
    if(ply&&face!==edge)ply[i]=1+layers*(v[edge]/piece.t+.5)`],
    ["g.setAttribute('color',new T.Float32BufferAttribute(colors,3))",`if(ply)g.setAttribute('ply',new T.BufferAttribute(ply,1))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))`],
    ['const mesh=new T.Mesh(geo,mat)',`if(geo.hasAttribute('ply')&&!flags.xray)mat.onBeforeCompile=birchEdges
      const mesh=new T.Mesh(geo,mat)`],
    ["obj.material.color.set(hit?'#46bdf6':mats[p.mat][1])","coat(obj.material,hit)"],
    ['map:mats[p.mat][2]?tex:null,vertexColors:true,color:mats[p.mat][1]', 'vertexColors:true'],
    ['const first=!p\n    p=project;', 'const first=!p,previous=box\n    p=project;'],
    ["select(sel);fit(first?'iso':null)", "select(sel)\n    if(first||!box.equals(previous)||lastDimensions!==flags.dims)fit(first?'iso':null)\n    lastDimensions=flags.dims"],
    ["dims.innerHTML=''","dims.innerHTML=''\n    projectBays()"],
    ["const gap=width<480?22:34","const gap=gapMM()"],
    ["if((k===1&&nx>0)||(k!==1&&ny<0))",`const vertical=k===1||Math.abs(ny)<.015
      if(vertical?(quoteRight?nx<0:nx>0):ny<0)`],
    ['dims.innerHTML+=\'<g stroke=',"labelQuote(k,x+dx/2,y+dy/2,deg)\n      dims.innerHTML+='<g stroke="],
    ['const size=bounds.getSize(new V()),margin=flags.dims&&!flags.explode?(width<480?78:128):65','const size=bounds.getSize(new V())'],
    ['cam.zoom=fitZoom=Math.min(Math.max(90,width-margin)/size.x,Math.max(85,height-85-margin)/size.y)',
      'frameModel(size)'],
    ['if(auto)fit();else draw()', 'if(auto)fit();else {const z=cam.zoom/fitZoom;fit(null,false);cam.zoom=clamp(fitZoom*z,.02,24);cam.updateProjectionMatrix();auto=false;draw()}']
  ])
}
const {outputFiles}=await build({
  entryPoints:[path(src+'app.js')],bundle:true,write:false,minify:true,format:'iife',target:'es2022',define:{LAB_ASSETS:JSON.stringify(lab)},
  plugins:[{name:'spazio',setup(build){
    build.onLoad({filter:/\.js$/},async({path:file})=>{
      if(!file.startsWith(path(src)))return
      let contents=theme(await readFile(file,'utf8')).replaceAll('In rosso · ','In blu · ')
      if(file===path(src+'app.js'))contents=appHooks(contents)
      if(file===path(src+'officina.js'))contents=contents.replace('Confronta le soluzioni','Assistente costruttivo')
      if(file===path(src+'riferimento.js'))contents=extend(contents,[
        ["    list.scrollTop=before\n    highlight()", "    list.scrollTop=before\n    config.onSelection?.(find('bar').querySelector('button[aria-pressed=true]'))\n    highlight()"],
        ["    view?.release()\n    if(title===find('head')){","    view?.release()\n    if(title===find('head')){\n      config.onSelection?.(null)"]
      ])
      if(file===path(src+'scena.js'))contents=sceneHooks(contents)
      return {contents,loader:'js'}
    })
  }}]
})
const [tools,body,overlays]=(await read('spazio.html')).split(/<!--(?:inspector|overlays)-->/)
const finishes=await Promise.all(['rovere','betulla','noce','mdf','bianco'].map(async(key,i)=>{
  const img=await readFile(path('materiali/'+key+'.webp'))
  const short=['Rovere','Betulla','Noce','MDF','Bianco'][i]
  const full=mats[key][0]
  return `<button data-wood="${key}" aria-pressed="false" aria-label="${full}" title="${full}"><i><img alt="" src="data:image/webp;base64,${img.toString('base64')}"></i><span>${full}</span><small>${short}</small></button>`
}))
const page=until(await read(src+'pagina.html'),'</svg>Incastro</div>','    </div>\n    <nav',`</svg></button>
      <b id="projectName"></b>
      <i class="sep" aria-hidden="true"></i>
`)
const html=extend(page,[
  ['Incastro · Proposta UI','Incastro · Spazio'],
  ['<div class="brand">','<button class="brand" id="file" data-act="file" aria-label="Progetto" aria-haspopup="dialog" aria-controls="dialog" title="Progetto · Modelli, nome ed esportazione">'],
  ['Officina<span data-i="down"></span>','Officina'],
  ['Verifiche<span data-i="down"></span>','Verifiche'],
  ['title="Amplia l’area 3D"','title="Nascondi strumenti"'],
  ['<aside id="side"', '<div id="toolbox">'+tools+'<aside id="side"'],
  ['<div id="sideTabs">',body.replace('<!--finishes-->',()=>finishes.join('\n'))+'<div id="sideTabs">'],
  ['<button class="sideClose" data-act="closeSide" data-i="close" title="Chiudi pannello"></button>',''],
  ['</aside>','</aside></div>'],
  ['<div id="selected"',overlays+'\n      <div id="selected"'],
  ['<div id="hint"></div>','<div id="hint"></div><button id="toBench" data-act="toLab"><span data-i="lab"></span>Laboratorio<span data-i="diagonal"></span></button>'],
  ['/*FONTS*/',fonts],['/*STYLE*/',css],
  ['/*BUNDLE*/','/*\n'+licenses.join('\n')+'\n*/\n'+outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')]
])
await writeFile(path('../Incastro - Spazio.html'),html)
