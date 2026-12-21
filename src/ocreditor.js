import {readScan,linePreview} from './ocrlocale.js'
import {textSuggestions,titleOf} from './pdfquote.js'
import {readNum} from './quoteprofilo.js'

export const ocrTools=()=>'<div class="ocr-tools" hidden data-ocr-tools>'+
  '<label>Lingua OCR<select data-ocr-lang><option value="ita+eng">Italiano + inglese</option><option value="ita">Italiano</option><option value="eng">English</option><option value="deu">Deutsch</option></select></label>'+
  '<label>Contenuto<select data-ocr-layout><option value="11">Disegno e quote</option><option value="6">Testo o tabella</option><option value="7">Riga singola</option></select></label>'+
  '<label>Rotazione OCR<select data-ocr-turn><option value="0">Nessuna</option><option value="90">90° a destra</option><option value="270">90° a sinistra</option><option value="180">180°</option></select></label>'+
  '<button type="button" class="outline" data-ocr-read>Leggi con OCR</button>'+
  '<span role="status" data-ocr-state></span></div>'

export const ocrReview=()=>'<details data-ocr-results hidden><summary>Quote isolate e testo OCR</summary>'+
  '<p>Scegli un numero per vedere la riga originale. Puoi assegnare a mano le misure senza etichetta.</p>'+
  '<div data-ocr-numbers></div><div data-ocr-line></div>'+
  '<div class="ocr-assign" hidden data-ocr-assign><label>Campo<select data-ocr-dest></select></label>'+
  '<label>Quota<input type="text" inputmode="decimal" data-ocr-value></label>'+
  '<button type="button" class="outline" data-ocr-add>Aggiungi</button></div>'+
  '<div data-ocr-error role="alert" class="hw-error"></div><pre data-ocr-text></pre></details>'

export function needsOCR(sheet){
  return sheet.hasImages&&!sheet.lines.some(s=>/\d/.test(s)&&/(?:mm\b|[ø⌀∅]|for[oi]|scass|bohr|hole|notch|tazza)/i.test(s))
}

export function ocrProposals(lines,target){
  const {fields,ratio}=textSuggestions(lines.map(l=>l.text.slice(0,650)),target)
  return {ratio,fields:fields.map(q=>{
    const line=lines.find(l=>l.text&&q.note.startsWith(l.text.slice(0,155)))
    return {...q,source:'OCR',line}
  })}
}

export function ocrEditor(panel,refresh){
  const el=k=>panel.querySelector('[data-ocr-'+k+']')
  const run=el('read'),state=el('state'),settings=['lang','turn','layout'].map(el)
  const numbers=el('numbers'),dest=el('dest'),value=el('value')
  const groups=Object.entries(titleOf).filter(([k])=>!['c.hookHoles','h.cupHoles'].includes(k))
  dest.replaceChildren(new Option('Scegli il campo',''),...groups.map(([k,label])=>new Option(label,k)))
  let context,job,lines=[],manual=[],turn=0,chosen=null,fullRows=[]
  const status=(s,bad=false)=>{state.textContent=s;state.classList.toggle('hw-error',bad)}
  function busy(active){
    for(const input of settings)input.disabled=active
    run.textContent=active?'Interrompi OCR':lines.length?'Ripeti OCR':'Leggi con OCR'
    run.setAttribute('aria-busy',String(active))
  }
  function cancel(){
    job?.abort()
    job=null
    busy(false)
  }
  function clearResults(){
    lines=[];manual=[];chosen=null
    numbers.replaceChildren();el('line').replaceChildren()
    el('text').textContent=el('error').textContent=value.value=''
    el('assign').hidden=el('results').hidden=true
    el('results').open=false
  }
  function clear(){
    clearResults()
    cancel()
    context=null
    fullRows=[]
    el('tools').hidden=true
    status('')
  }
  function setup(next){
    const cached=context?.canvas===next.canvas?fullRows:[]
    clear()
    fullRows=cached
    context=next
    el('tools').hidden=false
    el('turn').value='0'
    el('layout').value='11'
    if(!next.manual&&needsOCR(next.sheet))start()
    else status('OCR locale disponibile per scansioni o dettagli privi di testo.')
  }
  function detail(row,line){
    row.replaceChildren()
    const label=document.createElement('small')
    label.textContent=line.raw
    row.append(linePreview(context.canvas,context.sheet.view,line.rect,turn),label)
  }
  function sourceLink(q){
    if(!q.line)return null
    const b=document.createElement('button')
    b.type='button';b.className='link ocr-source'
    b.textContent=(q.line.check?'Controlla lettura · ':'')+'Mostra riga'
    b.setAttribute('aria-expanded','false')
    b.onclick=()=>{
      if(b.getAttribute('aria-expanded')==='true'){
        b.nextElementSibling.remove()
        b.setAttribute('aria-expanded','false')
      }else{
        const box=document.createElement('div')
        box.className='ocr-source-row'
        detail(box,q.line);b.after(box)
        b.setAttribute('aria-expanded','true')
      }
    }
    return b
  }
  function showNumbers(){
    el('results').hidden=!lines.length
    el('text').textContent=lines.map(l=>l.raw).join('\n')
    for(const line of lines){
      const numeric=line.text.replace(/\([\d.,\s\-/]+["″]?\)/g,'').replace(/©\s*\d{4}/g,'')
      for(const match of numeric.matchAll(/[+-]?\d+(?:[.,]\d+)?/g)){
        if(numbers.childElementCount>=240)return
        const button=document.createElement('button')
        button.type='button';button.textContent=match[0];button.title=line.raw
        button.onclick=()=>{
          const old=numbers.querySelector('[aria-pressed=true]')
          if(old)old.setAttribute('aria-pressed','false')
          button.setAttribute('aria-pressed','true')
          chosen=line;value.value=match[0]
          el('error').textContent=''
          el('assign').hidden=false
          detail(el('line'),line)
        }
        numbers.append(button)
      }
    }
  }
  el('add').onclick=()=>{
    const s=value.value.trim(),key=dest.value
    if(!key){el('error').textContent='Scegli il campo a cui assegnare il valore.';return}
    if(!chosen||!s||!key.endsWith('Holes')&&!Number.isFinite(readNum(s))){
      el('error').textContent='Controlla il numero da assegnare.'
      return
    }
    el('error').textContent=''
    manual=manual.filter(q=>q.key!==key)
    manual.push({key,value:s,line:chosen,source:'OCR',note:'Assegnazione manuale · '+chosen.raw.slice(0,100)})
    refresh()
    el('results').open=false
  }
  async function start(){
    if(!context)return
    const controller=new AbortController()
    job=controller
    busy(true)
    status('Avvio OCR sul dispositivo…')
    const angle=+el('turn').value
    try{
      const result=await readScan({...context,view:context.sheet.view,language:el('lang').value,turn:angle,
        layout:+el('layout').value,signal:controller.signal,onProgress:n=>{
          if(job===controller)status('Lettura OCR sul dispositivo · '+n+'%')
        }})
      if(job!==controller)return
      clearResults()
      turn=angle
      lines=result
      if(!context.area&&angle===0)fullRows=lines
      else if(context.area&&angle===0){
        const {x,y,w,h}=context.area
        lines=lines.concat(fullRows.filter(l=>{
          const r=l.rect
          return r.x>=x&&r.y>=y&&r.x+r.w<=x+w&&r.y+r.h<=y+h&&!result.some(q=>q.text===l.text)
        }))
      }
      showNumbers()
      const count=lines.filter(l=>/\d/.test(l.text)).length
      const {ratio}=ocrProposals(lines,'case')
      const scale=ratio?' Scala letta 1 a '+String(ratio).replace('.',',')+'. Verificala prima di impostarla.':''
      status(count?'OCR locale · '+count+(count===1?' riga con numeri.':' righe con numeri.')+' Verifica simboli, virgole e cifre.'+scale:
        'Nessuna cifra leggibile. Prova Isola vista, un’altra lingua o una rotazione.')
      refresh(lines)
    }catch{
      if(job===controller)status('OCR non riuscito. Prova a isolare un dettaglio o a usare Chrome aggiornato.',true)
    }finally{
      if(job===controller){job=null;busy(false)}
    }
  }
  run.onclick=()=>{
    if(job){cancel();status('Lettura interrotta. Puoi ripeterla in qualsiasi momento.')}
    else start()
  }
  function proposals(target){
    const {fields}=ocrProposals(lines,target)
    return [...manual,...fields.filter(q=>!manual.some(m=>m.key===q.key&&m.value===q.value))]
  }
  return {clear,setup,proposals,sourceLink}
}
