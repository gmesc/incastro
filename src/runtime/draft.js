import {photoDraft} from '../bozza-foto.js'
import {assemble} from '../cucina.js'
import {storage,selectDraft} from './storage.js'

export async function prepareDraft(fragment){
  const code=fragment.slice('#bozza='.length)
  if(!/^1\.[A-Za-z0-9_-]{54,8190}$/.test(code))throw Error('Collegamento incompleto.')
  const response=await fetch('/bozza',{method:'POST',credentials:'same-origin',mode:'same-origin',
    redirect:'error',cache:'no-store',headers:{'X-Incastro-Azione':'bozza'},body:code,signal:AbortSignal.timeout(15000)})
  if(!response.ok)throw Error(response.status===401?'Accedi di nuovo a Incastro.':'Verifica di aver aperto il link completo.')
  // I primi 24 byte del contenuto cifrato sono il nonce casuale del link.
  const id=code.slice(2,34)
  selectDraft(id)
  const key='incastro.cucina.v1'
  if(storage.getItem(key)===null){
    const spec=await response.json()
    const file=photoDraft(spec)
    const {view,conflicts}=assemble(file)
    if(conflicts.length||view.w!==spec.width||view.h!==spec.height||view.d!==spec.depth)
      throw Error('Verifica le misure e la posizione dei moduli.')
    storage.setItem(key,JSON.stringify(file))
    storage.setItem(key+'.salvato',String(Date.now()))
  }
  document.documentElement.dataset.draft='true'
}
