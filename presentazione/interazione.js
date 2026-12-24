import {packScene} from '../src/render/scene-file.js'
import {palco} from './palco.js'
import {scene,mobili,durata,indice,lim,step,mix,orologio,primaPosa,fasiBanco,faseBanco,faseCerniera,poseCerniera,tappeShowroom,rallentamentoShowroom} from './regia.js'

const $=s=>document.querySelector(s)
const models=JSON.parse($('#progetti').textContent)
const opzioni=new URLSearchParams(location.search)
const abitata=opzioni.get('apertura')==='casa'
const ritmo=opzioni.get('ritmo')||undefined
const clock=orologio(ritmo),percorso=orologio(ritmo,{manuale:true})
const numero=i=>String(i+1).padStart(2,'0')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const minore=()=>motion.matches
const slider=$('#cursore input'),indiceUI=$('#indice'),capitolo=$('#capitolo')
const hero=$('#copia'),play=$('#play')
const track=$('main')
const velocita=$('#velocita')
// Orologio comune anche per il replay, lo zoom e l'apertura dei mobili.
// Cambiare velocità mantiene la posizione corrente della camera.
let fattore=Number(velocita.value),origine=performance.now(),trascorso=0
const ora=(reale=performance.now())=>trascorso+(reale-origine)*fattore
velocita.onchange=()=>{
  const adesso=performance.now()
  trascorso=ora(adesso)
  origine=adesso
  fattore=Number(velocita.value)
  dimensionaPercorso()
}
let t=0,current=-1,controller,playing=false,anim,request,focus=0,pan=0,zoomAt
const range=()=>Math.max(1,document.documentElement.scrollHeight-innerHeight)
// Conserva la posa esatta tra due pixel anche quando si mette in pausa.
let ultimaY,ultimaPosa
const target=()=>scrollY===ultimaY?ultimaPosa:percorso.posa(lim(scrollY/range())*percorso.secondi)
function scrollToT(v){
  scrollTo(0,Math.round(range()*percorso.tempo(v)/percorso.secondi))
  ultimaY=scrollY
  ultimaPosa=v
}
const posizioni=[...document.querySelectorAll('#passaggi button:not(#ripeti)')]
const ripeti=$('#ripeti')
const passi=id=>fasiBanco[id]?.tempi||poseCerniera
const fase=(id,v)=>fasiBanco[id]?faseBanco(id,v):faseCerniera(v)
function posaScena(v){
  const s=scene[indice(v)]
  return (s.id==='ferramenta'||fasiBanco[s.id])?passi(s.id)[fase(s.id,v)]:s.t
}
ripeti.onclick=()=>{
  if(anim?.rivedi){pausa();return}
  pausa()
  const id=scene[current].id
  const from=id==='taglio'?33.5:38
  const to=id==='taglio'?37.82:41.94
  const start=ora()
  anim={from,to,start,end:start+1000*(clock.tempo(to)-clock.tempo(from)),rivedi:true}
  statoPlay(true)
  ripeti.lastElementChild.textContent='Pausa';ripeti.setAttribute('aria-label','Pausa')
  loop()
}
for(const [i,el] of posizioni.entries())el.onclick=()=>{
  pausa()
  const dest=passi(scene[current].id)[i]
  if(minore()||Math.abs(fase(scene[current].id,t)-i)>1){scrollToT(dest);disegna(dest);return}
  const start=ora()
  anim={start,end:start+Math.min(2650,Math.abs(clock.tempo(t)-clock.tempo(dest))*380+320),from:t,to:dest}
  loop()
}
const scelte=$('#scelte'),links=[]
const visteIsola=[...document.querySelectorAll('#isola button')]
const vistePiega=[...document.querySelectorAll('#angolo button')]
const schemi=[...document.querySelectorAll('#schema button')]
const montato={retro:0,macro:0,angolo:0,cassetti:0,zoccolo:0,esploso:0,giunto:0,baseH:0,cerniera:0,guida:0}
const separato={...montato,esploso:1}
const elencoViste=(from,to)=>{
  const passaggi=[]
  const inserisci=(posa,ms)=>passaggi.push({posa,ms:ms*rallentamentoShowroom})
  // Prima si richiudono gli elementi mobili. Per entrare nel giunto si passa
  // per la figura intera, così si può seguire da quale vano proviene.
  if(from.angolo*to.angolo<0)inserisci(montato,900)
  if(to.esploso&&!from.esploso&&Object.values(from).some(Boolean))inserisci(montato,840)
  const dettaglio=v=>['giunto','baseH','cerniera','guida'].find(k=>v[k])
  if(dettaglio(from)&&dettaglio(from)!==dettaglio(to)&&(!to.esploso||dettaglio(to)))inserisci(separato,990)
  if(dettaglio(to)&&!from.esploso)inserisci(separato,1000)
  inserisci(to,passaggi.length?995:1190)
  return passaggi
}
let giro=null,island=montato,vistaIsola=0,vistaPiega=0,modalita=0
function orienta(i,immediato=false,modo=0){
  modalita=modo
  vistaIsola=focus===3?i:0
  vistaPiega=focus===5?i:0
  const next={retro:vistaIsola===2?1:0,macro:vistaIsola===1?1:0,angolo:vistaPiega===1?-1:vistaPiega===2?1:0,cassetti:vistaPiega===3?1:0,zoccolo:vistaPiega===4?1:0,
    esploso:modo?1:0,giunto:modo===2?1:0,baseH:modo===3?1:0,cerniera:modo===4?1:0,guida:modo===5?1:0}
  if(immediato||minore()){island=next;giro=null}
  else giro={from:island,start:ora(),passaggi:elencoViste(island,next)}
  visteIsola.forEach((el,k)=>el.setAttribute('aria-pressed',String(vistaIsola===k)))
  vistePiega.forEach((el,k)=>el.setAttribute('aria-pressed',String(vistaPiega===k)))
  if(current===scene.length-1)scelta()
  loop()
}
schemi.forEach((el,i)=>{el.onclick=()=>orienta(0,false,i)})
Array.from($('#richiami').children).forEach((el,i)=>{
  el.onclick=()=>{
    schemi[4+i].focus({preventScroll:true})
    schemi[4+i].click()
  }
})
for(const gruppo of [visteIsola,vistePiega])gruppo.forEach((button,i)=>{button.onclick=()=>orienta(i)})
const dots=scene.map(({t,id,nome},i)=>{
  const el=document.createElement('i')
  el.style.left=clock.tempo(primaPosa(scene[i]))/clock.secondi*100+'%'
  $('#punti').append(el)
  const link=document.createElement('a')
  link.href='#'+id
  link.innerHTML='<span class="mono">'+numero(i)+'</span>'+nome
  link.onclick=e=>{e.preventDefault();apri(false);vai(i)}
  indiceUI.append(link)
  return el
})
slider.max=clock.secondi
$('#tot').textContent=scene.length
for(const [i,{p,angolo}] of models.entries()){
  const b=document.createElement('button')
  b.textContent=angolo?.nome||p.name.split(' · ')[0]
  b.onclick=()=>{
    const next=i+1===focus?0:i+1
    if(t<durata-.01)vai(scene.length-1)
    zoomAt={from:focus,to:next,origine:controller?.vista,precedente:island,start:ora()}
    focus=next
    orienta(0,true,next&&modalita===1?1:0)
    loop()
  }
  scelte.append(b)
  links.push(b)
}
function descrizione(){
  const {p,m,angolo,ritorno}=models[Math.max(0,focus-1)]
  const [nome,tipo]=angolo?[angolo.nome,angolo.tipo]:p.name.split(' · ')
  const copie=[
    'Piano e zoccolo in multistrato di betulla. Il piano sporge di 25 mm sul lato del lavello.',
    'Vasca in acciaio e miscelatore ad arco. Scasso di esempio 640 × 380 mm e foro da 35 mm.',
    'Sotto i 360 mm di sbalzo trovano posto due sgabelli con seduta a 645 mm da terra.'
  ]
  const piega=[
    'Due altezze e una nicchia passante. Prova le ante dell’angolo una alla volta.',
    'Lato lungo. Cerniere a destra, asola a sinistra. L’anta del ritorno resta chiusa.',
    'Lato corto. Cerniere a sinistra, asola a destra. Le prese si allontanano dall’angolo.',
    'Due cassetti larghi sotto la nicchia passante, con frontali in MDF color terracotta.',
    'Su entrambi i lati lo zoccolo è alto 35 mm e rientra di 20 mm rispetto alla scocca.'
  ]
  $('#titolo').innerHTML=focus===3?'Isola <em>Riva.</em>':focus?tipo+'<br><em>'+nome+'.</em>':'Come si<br><em>monta?</em>'
  const quote=[p.w,p.h,p.d].join(' × ')+' mm. '
  const ordinario=[
    scene.at(-1).testo,
    quote+'Cinque schiene in betulla chiudono solo i vani con ante e cassetti.',
    quote+'Le due ante in MDF terracotta lasciano a vista il ripiano centrale.',
    copie[vistaIsola],
    quote+'Sotto l’anta ocra, uno zoccolo a H alto 30 mm.',
    piega[vistaPiega]
  ]
  const n=m.parts.length+(ritorno?.m.parts.length||0)
  const d=m.tenons.length+(ritorno?.m.tenons.length||0)
  const cerniere=m.hinges.length+(ritorno?.m.hinges.length||0)
  const guide=m.slides.length+(ritorno?.m.slides.length||0)
  const h=m.hinges[0],slitta=m.slides[0]
  const viti=m.holes.filter(o=>o.group===h.group&&o.kind==='plate').length
  const {numero,spessore,lunghezza,bordo,faccia,supporto}=models[Math.max(0,focus-1)].esempio
  $('#testo').textContent=[
    ordinario[focus],
    n+' pannelli e '+d+' DOMINO. '+cerniere+' cerniere'+(guide?' e '+guide+' guide per i cassetti':' con le rispettive basette')+'.',
    numero+' DOMINO da '+spessore+' × '+lunghezza+' mm uniscono il ripiano '+bordo+' al '+supporto+' '+faccia+'.',
    'Una traversa centrale parallela al fronte unisce i due fianchi. Altezza dello zoccolo 30 mm.',
    'Cerniera di '+h.door+'. Tazza da '+h.d+' mm sull’anta e basetta a '+viti+' viti sul pannello '+h.wall+'.',
    slitta&&'Guida da '+slitta.length+' mm. Il profilo intermedio accompagna il cassetto per una corsa di '+slitta.travel+' mm.'
  ][modalita]
}
function scelta(){
  links.forEach((el,i)=>el.setAttribute('aria-pressed',String(i+1===focus)))
  $('#schema').hidden=!focus
  schemi.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===modalita)))
  $('#base-h').hidden=focus!==4
  $('#dettaglio-guida').hidden=!models[focus-1]?.m.slides.length
  $('#isola').hidden=focus!==3||!!modalita
  $('#angolo').hidden=focus!==5||!!modalita
  if(current===scene.length-1)descrizione()
}
scelta()
const materiali='<span><b style="background:linear-gradient(116deg,#dca56d,#f2d3ac 46%,#d9b88c)"></b>Multistrato di betulla <small>25 mm</small></span>'+
  '<span><b style="background:#44654e"></b>MDF verde <small>19 mm</small></span>'
const {m,taglio,stima}=models[0]
const costo=stima.cost.toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2})
const minuti=Math.round(stima.minutes)
const note={materiali,
  guide:'Guida 300 mm &nbsp; · &nbsp; Corsa 246 mm',
  aperture:'4 ante singole &nbsp; · &nbsp; 2 cassetti',
  giunto:'R1.2 &nbsp; ↔ &nbsp; F1 &nbsp; · &nbsp; DOMINO 8 × 40 mm',
  esploso:'Selva 300 &nbsp; · &nbsp; '+m.parts.length+' pannelli e '+m.tenons.length+' DOMINO',
  nesting:m.parts.length+' pezzi &nbsp; · &nbsp; '+taglio.sheets.length+' fogli &nbsp; · &nbsp; '+stima.cuts+' tagli',
  struttura:stima.mortises+' mortase &nbsp; · &nbsp; '+m.tenons.length+' tasselli',
  scocca:'Stima di esempio &nbsp; · &nbsp; '+Math.floor(minuti/60)+' h '+minuti%60+' min',
  frontali:'Stima di esempio &nbsp; · &nbsp; '+costo+' CHF a '+stima.rate+' CHF/h',
  casa:'Scocca e schiene in multistrato di betulla'
}
const commenti={
  taglio:[
    scene[9].testo,
    'La tavola di F1 riporta l’inizio e la fine della scanalatura, la distanza dal retro e la profondità.',
    'Segui la fresa a 28 mm dal retro. La scanalatura per la schiena S1 è larga 6,3 mm e profonda 8 mm.',
    'I centri delle due basette arrivano dalla scheda della cerniera. Otto prefori da 2,5 mm, profondi 8 mm.'
  ],
  pezzi:[
    'Allinea i centri per il ripiano R1.1 a 50, 200 e 350 mm dal fronte del fianco. Le quote partono dallo stesso bordo.',
    scene[10].testo,
    'Dodici mortase per il fondo, i due ripiani e il cielo. Sul fianco ritrovi i codici dei quattro pezzi da unire.'
  ]
}
let ultimoCommento=''
function commenta(id,t){
  const j=fase(id,t),key=id+j
  const testo=commenti[id]?.[j]
  if(key!==ultimoCommento){
    ultimoCommento=key
    posizioni.forEach((el,k)=>el.setAttribute('aria-pressed',String(j===k)))
    if(testo)$('#testo').textContent=testo
  }
}
function aggiorna(i){
  if(i===current)return
  current=i
  const s=scene[i]
  $('#categoria').textContent=i?numero(i)+'  /  '+s.nome:'Libreria  /  Selva 300'
  hero.classList.toggle('prima',i===0)
  const [one,two]=s.titolo.split('|')
  $('#titolo').innerHTML=one+(two?'<br><em>'+two+'</em>':'')
  $('#testo').textContent=s.testo
  $('#nome').textContent=s.nome
  $('#numero').textContent=numero(i)
  $('#scorri').hidden=i!==0
  const banco=fasiBanco[s.id]
  ultimoCommento=''
  $('#passaggi').hidden=s.id!=='ferramenta'&&!banco
  $('#passaggi').setAttribute('aria-label',banco?'Fasi di lavorazione di F1':'Dal disegno tecnico alla cerniera')
  if(!$('#passaggi').hidden)posizioni.forEach((el,i)=>{
    const nome=(banco?.nomi||['Disegno','Fori','Cerniera'])[i]
    el.hidden=!nome
    el.textContent=nome||''
  })
  ripeti.hidden=!banco
  if(!anim?.rivedi)etichettaReplay()
  $('#extra').hidden=!note[s.id]
  $('#extra').classList.toggle('stima',s.id==='scocca'||s.id==='frontali')
  $('#extra').innerHTML=note[s.id]||''
  $('#catalogo').hidden=i!==scene.length-1
  if(!$('#catalogo').hidden)scelta()
  $('#prima').disabled=i===0
  $('#poi').disabled=i===scene.length-1
  Array.from(indiceUI.children).forEach((a,k)=>k===i?a.setAttribute('aria-current','step'):a.removeAttribute('aria-current'))
  slider.setAttribute('aria-valuetext',numero(i)+' di '+scene.length+' · '+s.nome)
}
function disegna(v){
  t=lim(v,0,durata)
  const i=indice(t)
  if(i<scene.length-1&&(focus||pan||zoomAt)){
    focus=pan=modalita=vistaIsola=vistaPiega=0
    giro=zoomAt=null;island=montato
  }
  aggiorna(i)
  if(!$('#passaggi').hidden)commenta(scene[i].id,t)
  slider.value=clock.tempo(t)
  $('#cursore').style.setProperty('--letto',clock.tempo(t)/clock.secondi*100+'%')
  dots.forEach((d,k)=>d.classList.toggle('gia',t>=primaPosa(scene[k])-.005))
  const left=i?(scene[i-1].t+scene[i].t)/2:-10
  const right=i===scene.length-1?100:(scene[i].t+scene[i+1].t)/2
  const opacity=minore()?1:step(Math.min(t-left,right-t),0,.52)
  // Lascia spazio al disegno tecnico mentre cambiano titolo e comandi.
  const cambio=!minore()&&(i===4||i===5)?step(Math.abs(t-14.875),0,.17):1
  hero.style.opacity=String((.87+.13*opacity)*cambio)
  hero.style.translate='0 '+((1-opacity)*(t<scene[i].t?4:-4))+'px'
  controller?.disegnaScena(t,focus,pan,island)
}
function apri(stato){
  indiceUI.hidden=!stato
  capitolo.setAttribute('aria-expanded',String(stato))
}
let last=0
function frame(reale){
  const now=ora(reale)
  request=0
  const dt=lim((now-last)/1000,0,.08*fattore)
  last=now
  let v=t
  if(playing){
    v=clock.posa(clock.tempo(t)+dt)
    scrollToT(v)
    if(v>=durata)pausa()
  }else if(anim){
    const f=anim.rivedi||anim.zoomCerniera||anim.apertura?lim((now-anim.start)/(anim.end-anim.start)):step(now,anim.start,anim.end)
    v=f>=1?anim.to:anim.zoomCerniera?mix(anim.from,anim.to,f):clock.posa(mix(clock.tempo(anim.from),clock.tempo(anim.to),f))
    scrollToT(v)
    if(f>=1){if(anim.rivedi)pausa();else anim=null}
  }else{
    const dest=target()
    const da=clock.tempo(t),a=clock.tempo(dest)
    v=minore()?posaScena(dest):Math.abs(a-da)<.02?dest:clock.posa(mix(da,a,1-Math.exp(-dt*8)))
  }
  if(zoomAt){
    const f=minore()?1:step(now,zoomAt.start,zoomAt.start+1550)
    pan={...zoomAt,f}
    if(f>=1)zoomAt=null
  }
  if(giro){
    const {posa,ms}=giro.passaggi[0]
    const f=minore()?1:step(now,giro.start,giro.start+ms)
    island=Object.fromEntries(Object.keys(posa).map(k=>[k,mix(giro.from[k],posa[k],f)]))
    if(f>=1){
      island=posa
      giro.passaggi.shift()
      if(!giro.passaggi.length)giro=null
      else{giro.from=posa;giro.start=now}
    }
  }
  disegna(v)
  if(playing||anim||zoomAt||giro||(!minore()&&Math.abs(clock.tempo(target())-clock.tempo(v))>.012))loop()
  else if(location.hash!=='#'+scene[current].id)history.replaceState(null,'','#'+scene[current].id)
}
function loop(){if(!request)request=requestAnimationFrame(frame)}
function etichettaReplay(){
  ripeti.lastElementChild.textContent='Rivedi'
  ripeti.setAttribute('aria-label',scene[current]?.id==='pezzi'?'Rivedi le tre fresature con la DF 500':'Rivedi le lavorazioni di F1')
}
function statoPlay(avviato){
  play.firstElementChild.firstElementChild.setAttribute('href',avviato?'#ferma':'#avvia')
  play.title=avviato?'Pausa':'Riproduci la sequenza'
  play.setAttribute('aria-label',play.title)
}
function pausa(){
  if(anim?.rivedi)etichettaReplay()
  playing=false
  anim=null
  statoPlay(false)
}
function vai(i,snap=false,passaggio=null){
  pausa()
  const dest=scene[lim(i,0,scene.length-1)]
  const tempi=fasiBanco[dest.id]?.tempi||(dest.id==='ferramenta'?poseCerniera:null)
  const at=tempi?.[passaggio]??primaPosa(dest)
  if(location.hash!=='#'+dest.id)history.replaceState(null,'','#'+dest.id)
  // Un salto dall’indice non deve far sfilare tutti i capitoli intermedi.
  if(snap||minore()||Math.abs(indice(at)-current)>1){
    scrollToT(at);disegna(at)
  }else{
    const start=ora()
    // La camera ha già la propria curva di accelerazione. Tra queste due
    // pose le frecce percorrono lo zoom senza ripetere la pausa di lettura.
    const zoomCerniera=(current===4&&dest.id==='ferramenta'||current===5&&dest.id==='aperture')
      &&Math.min(t,at)>=scene[4].t&&Math.max(t,at)<=poseCerniera[0]
    const ms=zoomCerniera?Math.abs(t-at)*1450:Math.min(3400,880+Math.abs(clock.tempo(t)-clock.tempo(at))*165)
    const apertura=Math.max(t,at)<=scene[1].t
    anim={start,end:start+ms,from:t,to:at,zoomCerniera,apertura}
    loop()
  }
}
function passo(d){vai(current+d)}
play.onclick=()=>{
  if(playing||anim?.rivedi)return pausa()
  if(t>=durata-.15)vai(0,true)
  anim=null;playing=true;last=ora()
  statoPlay(true)
  loop()
}
$('#prima').onclick=()=>passo(-1)
$('#poi').onclick=()=>passo(1)
$('#scorri').onclick=()=>vai(1)
$('#logo').onclick=e=>{e.preventDefault();vai(0)}
capitolo.onclick=()=>{pausa();apri(indiceUI.hidden)}
// Una richiesta di ridisegno durante lo scroll può aggiornare l'indirizzo
// prima che arrivi hashchange. Conserva la destinazione del gesto originale.
const salto=e=>{
  const hash=e?.newURL?new URL(e.newURL).hash:location.hash
  vai(Math.max(0,scene.findIndex(s=>s.id===hash.slice(1))),true,e?null:opzioni.get('passo'))
}
addEventListener('hashchange',salto)
addEventListener('pointerdown',e=>{if(!indiceUI.contains(e.target)&&!capitolo.contains(e.target))apri(false)})
addEventListener('wheel',pausa,{passive:true})
addEventListener('touchstart',e=>{if(!play.contains(e.target)&&!ripeti.contains(e.target)&&e.target!==velocita)pausa()},{passive:true})
addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.target===velocita)return
  if(e.key==='Escape'){apri(false);pausa();return}
  if(e.target===slider&&e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();passo(e.key==='ArrowRight'?1:-1)}
  if(e.key===' '&&e.target===document.body){e.preventDefault();play.click()}
  if(['ArrowDown','ArrowUp','PageUp','PageDown','Home','End'].includes(e.key))pausa()
})
slider.oninput=()=>{
  pausa()
  const v=clock.posa(Number(slider.value))
  scrollToT(v);disegna(minore()?posaScena(v):v)
}
slider.onpointermove=e=>{
  if(e.pointerType==='touch')return
  const r=slider.getBoundingClientRect(),a=lim((e.clientX-r.left)/r.width)
  const note=$('#nota')
  note.textContent=scene[indice(clock.posa(clock.secondi*a))].nome
  note.style.left=lim(a*100,9,91)+'%'
  note.hidden=false
}
slider.onpointerleave=()=>$('#nota').hidden=true
addEventListener('scroll',loop,{passive:true})
document.addEventListener('visibilitychange',()=>{if(document.hidden)pausa()})
function dimensionaPercorso(){
  track.style.height=Math.round(innerHeight+Math.max(560,innerHeight*1.3)*(scene.length-1)/fattore)+'px'
  scrollToT(t)
}
function layout(){
  dimensionaPercorso()
  controller?.layout()
  disegna(t)
}
addEventListener('resize',layout)
function statiche(){
  const image=$('#statica')
  let id
  document.documentElement.dataset.modalita='fotogrammi'
  $('#modello').hidden=$('#segni').hidden=$('#richiami').hidden=true
  if($('#fotogramma'))$('#fotogramma').hidden=true
  $('#velo').style.opacity='0'
  image.hidden=false
  controller={layout(){},disegnaScena(v,n){
    const i=indice(v)
    const schema=modalita===3?'nido-h':({1:'esploso-',2:'domino-',4:'cerniera-',5:'guida-'})[modalita]+n
    const banco=fasiBanco[scene[i].id]
    const key=banco?banco.viste[faseBanco(scene[i].id,v)]:i===scene.length-1&&n&&modalita?schema:scene[i].id==='ferramenta'?['disegno-cerniera','fori-cerniera','ferramenta'][faseCerniera(v)]:i===scene.length-1&&n===5&&vistaPiega?'piega-'+vistaPiega:i===scene.length-1&&n===3&&vistaIsola?'isola-'+vistaIsola:!i&&abitata?'apertura-casa':i===scene.length-1&&n?'modello-'+n:scene[i].id
    if(key===id)return
    id=key
    image.src='./viste/'+id+'.webp'
  }}
}
async function init(){
  history.scrollRestoration='manual'
  layout()
  salto()
  const mobile=opzioni.get('mobile')
  if(current===scene.length-1&&mobili.includes(mobile)){
    focus=mobili.indexOf(mobile)+1
    pan={from:0,to:focus,f:1}
    const richiesto=lim(Math.round(Number(opzioni.get('esploso'))||0),0,5)
    const modo=richiesto===3&&focus!==4||richiesto===5&&!models[focus-1].m.slides.length?1:richiesto
    orienta(modo?0:lim(Math.round(Number(opzioni.get('vista'))||0),0,focus===3?2:focus===5?4:0),true,modo)
  }
  await document.fonts.ready
  try{
    if(!$('#modello').getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'}))throw Error('WebGL 2 non disponibile')
    controller=await palco($('#modello'),models,abitata)
    $('#modello').addEventListener('webglcontextlost',e=>{e.preventDefault();statiche();disegna(t)})
  }catch(e){
    console.warn(__PROVE__?e.stack:e.message)
    statiche()
  }
  disegna(t)
  $('#carico').hidden=true
  document.documentElement.dataset.ready='true'
  if(__PROVE__)window.prova={controller,disegna,scene,models,pausa,packScene,
    mostraModello(i,orientamento=0,modo=0){pan={from:0,to:i,f:1};focus=i;orienta(orientamento,true,modo)
      cancelAnimationFrame(request);request=0
      disegna(durata);scelta()},
    finale(v){
      // Nella seconda parte ogni modello si apre lungo gli stessi assi
      // usati dai pulsanti dello showroom. Il dettaglio parte a pezzi fermi.
      if(v>=tappeShowroom[0][0]){
        const [inizio,fine,id,zoom]=tappeShowroom.find(([,fine])=>v<fine)||tappeShowroom.at(-1)
        const a=v-inizio,b=fine-v
        const tempo=(l,r)=>step(a,l,r)*step(b,l,r)
        const f=tempo(.08,1.25),e=tempo(1.55,2.7),z=zoom?tempo(3.45,4.45):0
        const i=f>.06?id:0
        const modo=z>.02?zoom:e>.02?1:0
        if(focus!==i||modalita!==modo){
          focus=i;orienta(0,true,modo)
          cancelAnimationFrame(request);request=0
        }
        island={...montato,esploso:e,giunto:zoom===2?z:0,baseH:zoom===3?z:0,cerniera:zoom===4?z:0,guida:zoom===5?z:0}
        pan={from:0,to:id,f}
        disegna(durata)
        return
      }
      const piega=v>=14
      const destinazione=piega?5:3
      const intervallo=(a,b,c,d)=>step(v,a,b)*(1-step(v,c,d))
      const f=piega?intervallo(14.2,15.9,34.1,35.6):intervallo(1.2,2.85,12.2,13.78)
      const i=f>.01?destinazione:0
      const frame=piega?(v<16.85?0:v<20.5?1:v<21.1?0:v<24.7?2:v<25.4?0:v<28.5?3:v<29.1?0:v<33.6?4:0):
        v<3.45?0:v<6.95?1:v<10.7?2:0
      if(i!==focus||frame!==(piega?vistaPiega:vistaIsola)){
        focus=i;orienta(frame,true);cancelAnimationFrame(request);request=0;scelta()
      }
      island={...montato,retro:intervallo(7.02,8.74,10.48,12.08),macro:intervallo(3.45,4.86,6.46,7.45),
        angolo:-intervallo(16.85,18.3,19.76,20.9)+intervallo(21.15,22.55,24.03,25.2),
        cassetti:intervallo(25.46,26.68,28.12,29.22),
        zoccolo:intervallo(29.24,30.67,32.86,34.04)}
      pan={from:0,to:destinazione,f}
      disegna(durata)
    }}
}
init().catch(e=>{
  $('#carico').textContent='La vista 3D richiede WebGL 2. Puoi aprire la guida illustrata.'
  console.error(e)
})
