import {readProject} from './mobile.js'
import {readKitchen} from './cucina.js'

// Le modifiche interessano il modulo selezionato. La verifica passa anche
// per il lettore della composizione per tenere conto di PT1 e dei vincoli.
export function pathDraft(ctx,index,q){
  if(!ctx.combined){
    const file=readProject(q)
    return {file,q:file}
  }
  const updated=structuredClone(ctx.file)
  updated.modules[index].q=q
  const file=readKitchen(updated)
  return {file,q:file.modules[index].q}
}
