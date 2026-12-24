import {catalog,presets,patternText,savePattern,removePattern} from './catalogo-schemi.js'
import {esc} from './shop-dati.js'
import {button,join,pick,row,notice} from './strumenti-ui.js'
import {automatic} from './serraggio.js'

export const patternLabel=p=>p.name===patternText(p.layout)?p.name:p.name+' · '+patternText(p.layout)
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
    const info=!active?'':!automatic(file)?'Schema sospeso. Scegli un serraggio automatico per riattivarlo.':
      n+' contatti strutturali con schema'+(failures?' · '+failures+' in automatico. Il simbolo ! indica dove lo schema non entra.':' · le modifiche locali hanno precedenza.')
    box.innerHTML=pick('jointPattern','Schema generale del mobile',active?key(options.findIndex(match)):'',
      [['','Automatico · senza schema'],...options.map((o,i)=>[key(i),patternLabel(o)])])+
      (info?notice(info,!!failures):'')+
      '<details '+(open?'open':'')+'><summary>I miei schemi ('+saved.length+')</summary>'+
      '<p>D = DOMINO, S = serraggio. La sequenza segue il serraggio generale. Le quote si adattano al giunto.</p>'+
      '<label>Nome<input name="newPatternName" maxlength="48" placeholder="Es. Ripiani lunghi"></label>'+
      '<label>Sequenza<input name="newPatternSequence" maxlength="63" placeholder="D / S / D / S / D"></label>'+
      row(button('store-pattern','Salva schema'))+
      '<p role="status">'+esc(message)+'</p>'+
      join(saved,(o,i)=>'<div class="pattern-item"><span>'+esc(patternLabel(o))+'</span>'+
        button('forget-pattern','Rimuovi','link','data-index="'+i+'"')+'</div>')+
      '<p>La rimozione dal catalogo lascia invariati i progetti salvati.</p></details>'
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
      refresh(true,'Salvato · '+pattern.name+'. Selezionalo nello schema generale o nel dettaglio di un giunto.')
      return true
    }
    if(cmd==='forget-pattern'){
      if(!el.dataset.confirm){el.dataset.confirm='1';el.textContent='Conferma rimozione';return true}
      removePattern(saved[+el.dataset.index])
      refresh(true,'Schema rimosso dal catalogo.')
      return true
    }
    return false
  }
  return {refresh,handle}
}
