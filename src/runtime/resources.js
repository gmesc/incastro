// Il portatile conserva i byte nell'HTML. Web e desktop usano gli stessi
// identificatori logici, file relativi con impronta e lettura su richiesta.
/** @param {string} id @param {AbortSignal} [signal] @returns {Promise<unknown>} */
export async function resource(id,signal){
  const node=document.getElementById(id)
  if(!(node instanceof HTMLScriptElement))throw Error('Risorsa assente · '+id)
  signal?.throwIfAborted()
  const binary=node.type==='application/octet-stream'
  if(!binary&&node.type!=='application/json')throw Error('Formato risorsa non valido.')
  if(!node.dataset.src){
    if(!binary)return JSON.parse(node.textContent)
    const data=atob(node.textContent),buffer=new Uint8Array(data.length)
    for(let i=0;i<data.length;i++)buffer[i]=data.charCodeAt(i)
    return buffer
  }
  if(!/^assets\/[a-z0-9-]+\.[a-f0-9]{16}\.[a-z0-9]+$/.test(node.dataset.src))throw Error('Percorso risorsa non valido.')
  if(!/^sha256-[A-Za-z0-9+/]{43}=$/.test(node.dataset.integrity??''))throw Error('Impronta mancante o non valida.')
  const res=await fetch(node.dataset.src,{mode:'same-origin',credentials:typeof INCASTRO_SESSION!=='undefined'&&INCASTRO_SESSION?'same-origin':'omit',redirect:'error',
    integrity:node.dataset.integrity,signal})
  if(!res.ok)throw Error('Risorsa non disponibile · '+id)
  return binary?new Uint8Array(await res.arrayBuffer()):res.json()
}
/** @param {string} name @param {AbortSignal} [signal] */
export async function workerFor(name,signal){
  const code=await resource(name,signal)
  signal?.throwIfAborted()
  if(typeof code!=='string')throw Error('Modulo di calcolo non valido.')
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
  try{return new Worker(url,{name:'Incastro · '+name})}
  finally{URL.revokeObjectURL(url)}
}
