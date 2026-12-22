import {orologio,ritmoBase,primaPosa} from './regia.js'
const {scenes,models}=DATISCENE
const $=s=>document.querySelector(s)
const $$=s=>Array.from(document.querySelectorAll(s))
const pad=v=>String(v).padStart(2,'0')
const key='incastro.selva.regia.v2'
let saved={}
try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
const stampa=el=>s=>{el.insertAdjacentHTML('beforeend',s)}
const inserisciScena=stampa($('#scene')),inserisciMobile=stampa($('#mobili'))
for(const [i,s] of scenes.entries()){
  const cod=pad(i+1)+' / '+s.nome
  inserisciScena('<div class="art"><a class="foto" data-scene="'+s.id+'" target="_blank" rel="noopener"><img src="Fotogrammi/'+s.id+'.jpg" alt="Prova la scena '+cod+'"></a>'+
    '<div class="tit"><span class="numero">'+pad(i+1)+'</span><b>'+s.nome+'</b><span class="tempo">—</span></div>'+
    '<p><strong>'+s.titolo.replace('|',' ')+'</strong> '+s.testo+'</p>'+
    '<details><summary>Regia e movimento</summary><p>'+s.nota+'</p></details><label class="ritmo">Ritmo della scena<select aria-label="Ritmo, '+cod+'" id="r-'+s.id+'">'+
    '<option value="l">Più lenta</option><option value="n" selected>Originale</option><option value="v">Più veloce</option></select></label>'+
    '<textarea aria-label="Appunti, '+cod+'" rows="2" id="n-'+s.id+'" placeholder="Note sul testo o sulla scena"></textarea></div>')
  $('#r-'+s.id).value=ritmoBase[i]
}
for(const [i,m] of models.entries()){
  inserisciMobile('<article><a class="foto" href="Fotogrammi/'+m.src+'.jpg" target="_blank" rel="noopener"><img src="Sito/viste/'+m.src+'.webp" alt="Ingrandisci '+m.name+'"></a>'+
    '<div class="tit"><span class="numero">'+pad(i+1)+'</span><b>'+m.name+'</b></div>'+
    '<div class="misure">'+m.size+' mm</div>'+
    '<a class="vedi-mobile" data-mobile="'+m.slug+'" target="_blank" rel="noopener">Montato ↗</a> '+
    '<a class="vedi-mobile" data-esploso="'+m.slug+'" target="_blank" rel="noopener">Esploso ↗</a> '+
    '<a class="vedi-mobile" data-macro="4" data-id="'+m.slug+'" target="_blank" rel="noopener">Cerniera ↗</a> '+
    (m.guida?'<a class="vedi-mobile" data-macro="5" data-id="'+m.slug+'" target="_blank" rel="noopener">Guida ↗</a>':'')+'</article>')
}
const apri=nome=>$('input[name="'+nome+'"]:checked').value
const campi=$$('input,select,textarea')
for(const el of campi){
  if(el.type==='radio'){
    if(saved[el.name]===el.value)el.checked=true
  }else if(typeof saved[el.id]==='string'){
    if(el.tagName!=='SELECT'||/^[lnv]$/.test(saved[el.id]))el.value=saved[el.id]
  }
}
function stato(){
  const a={apertura:apri('apertura')}
  for(const el of campi)if(el.type!=='radio')a[el.id]=el.value
  return a
}
function aggiorna(){
  const a=stato()
  const ritmo=scenes.map(s=>a['r-'+s.id]).join('')
  const link=(inizio,id='inizio',extra='')=>'Sito/index.html?apertura='+inizio+'&ritmo='+ritmo+extra+'#'+id
  $('#vedi-isola').href=link(a.apertura,'showroom','&mobile=riva')
  $('#vedi-piega').href=link(a.apertura,'showroom','&mobile=piega')
  for(const el of $$('[data-mobile]'))el.href=link(a.apertura,'showroom','&mobile='+el.dataset.mobile)
  for(const el of $$('[data-esploso]'))el.href=link(a.apertura,'showroom','&mobile='+el.dataset.esploso+'&esploso=1')
  for(const el of $$('[data-isola]'))el.href=link(a.apertura,'showroom','&mobile=riva&vista='+el.dataset.isola)
  for(const el of $$('[data-piega]'))el.href=link(a.apertura,'showroom','&mobile=piega&vista='+el.dataset.piega)
  for(const el of $$('[data-banco]'))el.href=link(a.apertura,el.dataset.banco,'&passo='+el.dataset.fase)
  for(const el of $$('[data-macro]'))el.href=link(a.apertura,'showroom','&mobile='+el.dataset.id+'&esploso='+el.dataset.macro)
  for(const el of $$('[data-passo]'))el.href=link(a.apertura,'ferramenta','&passo='+el.dataset.passo)
  for(const el of $$('[data-preview]'))el.href=link(a.apertura)
  for(const el of $$('[data-open]'))el.href=link(el.dataset.open)
  for(const el of $$('[data-scene]'))el.href=link(a.apertura,el.dataset.scene)
  $('[data-scene="inizio"] img').src='Fotogrammi/'+(a.apertura==='casa'?'apertura-casa':'inizio')+'.jpg'
  const clock=orologio(ritmo)
  $$('.art .tempo').forEach((el,i)=>{
    const t=primaPosa(scenes[i])
    el.textContent=clock.tempo(t).toLocaleString('it-IT',{maximumFractionDigits:1})+' s'
  })
  $('#tempo').textContent='Riproduzione · '+Math.round(clock.secondi)+' s'
  try{
    localStorage.setItem(key,JSON.stringify(a))
    $('#avviso').textContent='Appunti salvati in questo browser. Scarica il file per condividerli.'
  }catch{$('#avviso').textContent='Il browser non conserva gli appunti locali. Scaricali prima di chiudere.'}
}
for(const el of campi)el.addEventListener('input',aggiorna)
aggiorna()
$('#esporta').onclick=()=>{
  const a=stato()
  const righe=['INCASTRO  /  SELVA 300','Appunti per la terza bozza','',
    a.apertura==='casa'?'Apertura B · La casa arredata':'Apertura A · Il mobile quotato',
    'Isola Riva · Betulla a vista e MDF verde',
    a['note-isola'].trim(),'Piega · Libreria a L',a['note-piega'].trim(),$('#tempo').textContent,'']
  for(const [i,s] of scenes.entries()){
    const nota=a['n-'+s.id].trim(),r=a['r-'+s.id]
    const nome={n:'Originale',l:'Più lenta',v:'Più veloce'}[r]
    if(nota||r!=='n')righe.push(pad(i+1)+'   '+s.nome+'  /  '+nome,nota,'')
  }
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([righe.join('\n')],{type:'text/plain;charset=utf-8'}))
  link.download='Incastro - Appunti di regia 02.txt'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
