export const historyKey='incastro.cronologia.v2'
const maxHistory=1400000
const kinds=['incastro.progetto.v1','incastro.cucina.v1']

/** @typedef {{key:string,time:number,text:string}} Revision */
/** @typedef {Pick<Storage,'getItem'|'setItem'>} Store */
/** @param {unknown} data */
export function unwrap(data){
  if(data&&typeof data==='object'&&'format' in data&&data.format==='incastro-archivio'){
    if(!('version' in data)||data.version!==2||!('document' in data))throw Error('Versione dell’archivio non supportata.')
    return data.document
  }
  return data
}

/** @param {Store} store @param {(message:string)=>void} warn */
export function archive(store,warn=()=>{}){
  /** @type {Map<string,string|null>} */
  const seen=new Map()
  /** @type {Set<string>} */
  const invalid=new Set()
  /** @returns {Revision[]} */
  function entries(){
    const raw=store.getItem(historyKey)
    if(!raw)return []
    try{
      const book=JSON.parse(raw)
      if(book.version!==2||!Array.isArray(book.entries))throw Error()
      return book.entries.slice(0,16).filter(/** @param {Revision} row */row=>row&&kinds.includes(row.key)&&
        Number.isSafeInteger(row.time)&&row.time>=0&&row.time<=8640000000000000&&
        typeof row.text==='string'&&row.text.length<=1000000)
    }catch{
      warn('Cronologia danneggiata. Il progetto corrente è ancora disponibile.')
      return []
    }
  }
  /** @template T @param {string} key @param {(value:unknown)=>T} read */
  function list(key,read){
    const saved=[]
    for(const row of entries())if(row.key===key){
      try{saved.push({time:row.time,file:read(JSON.parse(row.text))})}catch{}
    }
    return saved
  }
  /** @template T @param {string} key @param {(value:unknown)=>T} read */
  function open(key,read){
    const raw=store.getItem(key)
    seen.set(key,raw)
    if(raw!==null){
      try{return read(JSON.parse(raw))}
      catch{
        invalid.add(key)
        // Se non c'è spazio per conservare l'originale, non sovrascriverlo.
        try{store.setItem(key+'.danneggiato',raw)}catch{}
      }
    }
    const prior=list(key,read)[0]
    if(prior){
      warn('Recuperata l’ultima revisione valida dalla cronologia.')
      return prior.file
    }
    if(raw!==null)warn('Copia locale illeggibile. Il dato originale è stato conservato.')
    return null
  }
  /** @param {string} key @param {object} file */
  function save(key,file){
    const text=JSON.stringify(file)
    const previous=store.getItem(key)
    if(seen.has(key)&&seen.get(key)!==previous&&text!==previous)
      throw Error('Progetto modificato in un’altra scheda. Salva una copia prima di ricaricare.')
    if(previous===text){seen.set(key,text);return false}
    const broken=invalid.has(key)
    if(broken&&store.getItem(key+'.danneggiato')!==previous)
      throw Error('Protezione del file illeggibile. Salva una copia del progetto.')
    store.setItem(key,text)
    seen.set(key,text)
    invalid.delete(key)
    if(!previous||broken)return true
    try{
      const rows=[{key,time:Date.now(),text:previous},...entries().filter(row=>row.key!==key||row.text!==previous)]
      const kept=[]
      for(const kind of kinds)kept.push(...rows.filter(row=>row.key===kind).slice(0,8))
      kept.sort((a,b)=>b.time-a.time)
      while(kept.length){
        const content=JSON.stringify({version:2,entries:kept})
        if(content.length<=maxHistory){
          try{store.setItem(historyKey,content);return true}catch{}
        }
        kept.pop()
      }
      throw Error()
    }catch{warn('Progetto salvato. Spazio insufficiente per la cronologia.')}
    return true
  }
  /** @param {{time:number,file:object}} row */
  const download=row=>JSON.stringify({format:'incastro-archivio',version:2,savedAt:new Date(row.time).toISOString(),document:row.file})
  return {open,save,list,export:download}
}
