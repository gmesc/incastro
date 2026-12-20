'use strict'
const {join}=require('node:path')
const {folder,readBounded,atomic}=require('./disk.cjs')

// Il renderer indica uno slot logico. Nessun nome di file in ingresso.
const slots=new Map(Object.entries(require('./slots.json')))

function documents(home){
  const pending=new Map()
  function check(text,type,max){
    if(typeof text!=='string'||Buffer.byteLength(text)>max*1024*1024)throw Error('Dimensione documento non valida.')
    const value=JSON.parse(text)
    const kind=Array.isArray(value)?'array':value===1?'marker':value===null?'invalid':typeof value
    if(type!==kind)throw Error('Formato documento non valido.')
    return text
  }
  async function read(path,type,max,saveInvalid=false){
    let bytes
    try{bytes=await readBounded(path,max*1024*1024)}
    catch(e){if(e.code==='ENOENT')return null;throw e}
    try{return check(new TextDecoder('utf-8',{fatal:true}).decode(bytes),type,max)}
    catch{
      if(saveInvalid)await atomic(path+'.danneggiato',bytes)
      return null
    }
  }
  async function load(){
    const values={}
    for(const [key,[dir,name,max,type]] of slots){
      const path=join(await folder(home,dir),name)
      const data=await read(path,type,max)??await read(path+'.precedente',type,max)
      if(data!==null)values[key]=data
    }
    return values
  }
  async function save(key,text){
    const spec=slots.get(key)
    if(!spec)throw Error('Documento non valido.')
    const [dir,name,max,type]=spec
    check(text,type,max)
    const prev=pending.get(key)||Promise.resolve()
    const task=prev.catch(()=>{}).then(async()=>{
      const path=join(await folder(home,dir),name)
      const previous=await read(path,type,max,true)
      if(previous===text)return
      if(previous!==null)await atomic(path+'.precedente',previous)
      await atomic(path,text)
    })
    pending.set(key,task)
    try{await task}finally{if(pending.get(key)===task)pending.delete(key)}
  }
  return {load,save,flush:()=>Promise.all([...pending.values()]),busy:()=>pending.size>0}
}

module.exports={documents}
