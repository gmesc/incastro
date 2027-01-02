import {documentForSave,documentForOpen} from '../formato.js'
import {archive} from './archive.js'
import {storage} from './storage.js'
import {esc} from '../shop-dati.js'

const unsafe=new Set(),pending=new Map()
const dates=new Intl.DateTimeFormat('it-IT',{dateStyle:'medium',timeStyle:'medium'})
function savedText(key){
  if(unsafe.has(key)||storage.atRisk())return 'Salvataggio incompleto. Esporta una copia prima di chiudere.'
  if(pending.has(key))return 'Scrittura su disco in corso…'
  try{
    const saved=Number(storage.getItem(key+'.salvato'))
    if(saved>0&&saved<=Date.now())return 'Ultimo salvataggio · '+dates.format(saved)
  }catch{}
  return 'Data dell’ultimo salvataggio non disponibile.'
}
function confirmed(key){
  if(!storage.atRisk())try{storage.setItem(key+'.salvato',String(Date.now()))}catch{}
  const label=document.querySelector('[data-stored]')
  if(label?.dataset.stored===key){
    label.textContent=savedText(key)
  }
  const node=document.querySelector('[data-project-save]')
  if(node&&node.dataset.projectSave===key){
    node.title=savedText(key)
    node.textContent=storage.atRisk()?'Salva una copia':'Salvato in locale'
  }
}
export function savedCaption(key){
  const text=unsafe.has(key)||storage.atRisk()?'Salva una copia':pending.has(key)?'Salvataggio…':'Salvato in locale'
  return '<span data-project-save="'+key+'" title="'+esc(savedText(key))+'">'+text+'</span>'
}
let tell=()=>{}
const book=archive(storage,msg=>tell(msg))
export function watchProjects(notify){
  tell=notify
  window.addEventListener('incastro-storage',event=>{
    tell(event.detail)
    document.getElementById('status').textContent='Controlla il salvataggio'
  })
  window.addEventListener('beforeunload',event=>{
    if(!unsafe.size&&!storage.atRisk())return
    event.preventDefault()
    event.returnValue=true
  })
}
export function openProject(key,read){
  try{return book.open(key,file=>read(documentForOpen(file)))}
  catch{tell('Archivio locale non disponibile. Esporta una copia prima di chiudere.');return null}
}
export function keepProject(key,doc){
  try{
    const changed=book.save(key,documentForSave(doc))
    unsafe.delete(key)
    if(changed){
      if(!window.incastroDesktop)confirmed(key)
      else{
        const ticket=Symbol()
        pending.set(key,ticket)
        storage.settled().then(()=>{
          if(pending.get(key)!==ticket)return
          pending.delete(key);confirmed(key)
        })
      }
    }
    return true
  }
  catch(e){
    const conflict=e.message?.includes('altra scheda')
    if(!unsafe.has(key))tell(conflict?e.message:'Salvataggio locale non riuscito. Usa Salva prima di chiudere.')
    unsafe.add(key)
    return false
  }
}
export function historyDialog({key,read,restore,modal,saveFile}){
  let entries
  try{entries=book.list(key,file=>read(documentForOpen(file)))}
  catch{tell('Cronologia locale non disponibile.');return}
  const where=window.incastroDesktop?'su questo computer':'in questo browser'
  modal('Cronologia · '+(key.includes('cucina')?'Cucina':'Mobile'),
    '<p data-stored="'+key+'" role="status">'+esc(savedText(key))+'</p>'+
    '<p>Fino a otto versioni precedenti '+where+'. Puoi annullare un ripristino. Usa Salva per conservare una copia indipendente.</p>'+
    '<div id="revisioni">'+(entries.length?entries.map(({file,time},i)=>
      '<div class="revision"><div><b>'+esc(file.name)+'</b><small>'+esc(dates.format(time))+'</small></div>'+
      '<button type="button" class="link" data-backup="'+i+'">Esporta</button>'+
      '<button type="button" class="outline" data-restore="'+i+'">Ripristina</button></div>').join(''):
      '<p>La prima revisione comparirà dopo una modifica.</p>')+'</div>')
  const rows=document.getElementById('revisioni')
  rows.onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    const row=entries[Number(b.dataset.backup??b.dataset.restore)]
    if(!row)return
    if(b.hasAttribute('data-backup')){
      saveFile('.archivio.incastro.json',book.export({...row,file:documentForSave(row.file)}),'application/json',row.file.name)
      return
    }
    try{
      if(restore(row.file)===false)return
      document.getElementById('dialog').close()
      tell('Revisione ripristinata. Puoi tornare indietro con Annulla.')
    }catch{tell('Impossibile aprire questa revisione.')}
  }
}
