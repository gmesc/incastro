import {catalog,presets,patternText,patternWords,savePattern,removePattern} from './catalogo-schemi.js'
import {esc} from './shop-dati.js'
import {button,join,pick,row,notice} from './strumenti-ui.js'
import {automatic} from './serraggio.js'

export const patternLabel=p=>(p.name===patternText(p.layout)?'':p.name+' · ')+patternWords(p.layout)
export function patternLibrary(box,context,commit){
  let options=[],saved=[]
  const get=s=>box.querySelector(s)
  function refresh(open=false,message=''){
    const {file,model}=context(),active=file.jointPattern
    try{saved=catalog()}catch{saved=[];message='Archivio degli schemi non disponibile.'}
    options=[...presets,...saved]
    const match=o=>o.layout===active?.layout&&o.name===active?.name
    if(active&&!options.some(match))options.push(active)
    const key=i=>i<presets.length?presets[i].layout:'saved-'+i
    const n=Object.keys(model.connectors?.inherited||{}).length
    const failures=Object.keys(model.connectors?.patternSkipped||{}).length
    const info=!active?'':!automatic(file)?'Sequenza sospesa. Scegli un serraggio automatico per riattivarla.':
      n+' giunti seguono la sequenza'+(failures?' · '+failures+' con un solo serraggio. Il simbolo ! indica dove la sequenza non entra.':' · le scelte sul singolo giunto hanno precedenza.')
    const wasOpen=box.querySelector('details[data-sequence]')?.open
    box.innerHTML='<details data-sequence '+(active||open||wasOpen?'open':'')+'><summary>Sequenza personalizzata</summary>'+
      '<p>Per decidere a mano l’ordine di tasselli e serraggi su tutti i giunti. Sostituisce il livello di serraggio finché resta scelta.</p>'+
      pick('jointPattern','Sequenza lungo il giunto',active?key(options.findIndex(match)):'',
      [['','Nessuna · vale la regola di serraggio'],...options.map((o,i)=>[key(i),patternLabel(o)])])+
      (info?notice(info,!!failures):'')+
      '<details '+(open?'open':'')+'><summary>Le mie sequenze ('+saved.length+')</summary>'+
      '<p>Scrivi D per un tassello e S per un serraggio. La sequenza usa il serraggio generale e le quote si adattano al giunto.</p>'+
      '<label>Nome<input name="newPatternName" maxlength="48" placeholder="Es. Ripiani lunghi"></label>'+
      '<label>Sequenza<input name="newPatternSequence" maxlength="63" placeholder="D / S / D / S / D"></label>'+
      row(button('store-pattern','Salva sequenza'))+
      '<p role="status">'+esc(message)+'</p>'+
      join(saved,(o,i)=>'<div class="pattern-item"><span>'+esc(patternLabel(o))+'</span>'+
        button('forget-pattern','Rimuovi','link','data-index="'+i+'"')+'</div>')+
      '<p>La rimozione dal catalogo lascia invariati i progetti salvati.</p></details></details>'
  }
  function handle(cmd,el){
    if(cmd==='change'&&el.name==='jointPattern'){
      const file=structuredClone(context().file)
      const pattern=options[el.selectedIndex-1]
      if(pattern)file.jointPattern={...pattern}
      else delete file.jointPattern
      try{commit(file)}finally{refresh()}
      return true
    }
    if(cmd==='store-pattern'){
      const pattern=savePattern(get('[name=newPatternName]').value,get('[name=newPatternSequence]').value.toUpperCase().replace(/[\s/]+/g,''))
      refresh(true,'Salvata · '+pattern.name+'. Sceglila qui sopra o nel dettaglio di un giunto.')
      return true
    }
    if(cmd==='forget-pattern'){
      if(!el.dataset.confirm){el.dataset.confirm='1';el.textContent='Conferma rimozione';return true}
      removePattern(saved[+el.dataset.index])
      refresh(true,'Sequenza rimossa dal catalogo.')
      return true
    }
    return false
  }
  return {refresh,handle}
}
