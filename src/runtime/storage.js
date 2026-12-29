/** @typedef {Pick<Storage,'getItem'|'setItem'|'removeItem'>} Local */
/** @typedef {{read:()=>Promise<Record<string,string>>,save:(key:string,value:string)=>Promise<void>}} Bridge */

const keys=['incastro.progetto.v1','incastro.cucina.v1','incastro.cronologia.v2','incastro.ferramenta.v1','incastro.schemi.v1',
  'incastro.shop.v1','incastro.shop.v1.cucina-officina-1','incastro.shop.v1.fissaggi-2','incastro.shop.v1.tavoli-1']
/**
 * La cache del profilo è un diario di emergenza se l'app viene terminata
 * tra una modifica e la conferma della scrittura atomica del JSON.
 * @param {Local} cache
 * @param {(message:string)=>void} warn
 */
export function createStorage(cache,warn=()=>{}){
  /** @type {Bridge|undefined} */
  let bridge
  /** @type {Map<string,Promise<void>>} */
  const pending=new Map()
  /** @type {Set<string>} */
  const failures=new Set()
  /** @type {Map<string,string>} */
  const values=new Map()
  /** @param {string} key */
  const mark=key=>key+'.in-attesa'
  /** @param {string} key @param {string} value */
  function write(key,value){
    if(!bridge)return
    const task=bridge.save(key,value).then(()=>{
      if(pending.get(key)!==task)return
      failures.delete(key)
      try{cache.removeItem(mark(key))}catch{}
    },()=>{
      if(pending.get(key)!==task)return
      failures.add(key)
      warn('Scrittura su disco non riuscita. Salva una copia prima di chiudere.')
    }).finally(()=>{if(pending.get(key)===task)pending.delete(key)})
    pending.set(key,task)
  }
  /** @param {Bridge|undefined} desktop */
  async function connect(desktop){
    if(!desktop)return
    const files=await desktop.read()
    bridge=desktop
    for(const key of keys){
      let dirty=false,local=null
      try{dirty=cache.getItem(mark(key))==='1';local=cache.getItem(key)}catch{}
      const text=dirty&&local!==null?local:files[key]??local
      if(typeof text!=='string')continue
      values.set(key,text)
      if(text!==files[key])write(key,text)
      else try{
        if(text!==local)cache.setItem(key,text)
        cache.removeItem(mark(key))
      }catch{}
    }
  }
  /** @param {string} key */
  function getItem(key){
    if(bridge&&keys.includes(key))return values.get(key)??null
    return cache.getItem(key)
  }
  /** @param {string} key @param {string} value */
  function setItem(key,value){
    if(!bridge||!keys.includes(key)){cache.setItem(key,value);return}
    if(values.get(key)===value&&!failures.has(key))return
    // Si tenta la replica d'emergenza anche con quota molto ridotta.
    try{cache.setItem(key,value);cache.setItem(mark(key),'1')}catch{
      try{cache.removeItem(mark(key))}catch{}
    }
    values.set(key,value)
    write(key,value)
  }
  return {connect,getItem,setItem,atRisk:()=>failures.size>0,
    settled:async()=>{while(pending.size)await Promise.all([...pending.values()])}}
}

// L'accesso a localStorage può generare SecurityError già al primo getter.
let draftSpace=''
/** @param {string} id */
export function selectDraft(id){
  if(draftSpace||!/^[-_A-Za-z0-9]{32}$/.test(id))throw Error('Identificatore bozza non valido.')
  draftSpace='incastro.bozza.'+id+'.'
}
/** @param {string} key */
function scoped(key){
  return draftSpace&&/^incastro\.(progetto|cucina|cronologia)\./.test(key)?draftSpace+key:key
}
export const storage=createStorage({
  getItem:key=>localStorage.getItem(scoped(key)),
  setItem:(key,value)=>localStorage.setItem(scoped(key),value),
  removeItem:key=>localStorage.removeItem(scoped(key))
},message=>window.dispatchEvent(new CustomEvent('incastro-storage',{detail:message})))
