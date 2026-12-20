'use strict'
const {mkdir,lstat,rename,open,unlink}=require('node:fs/promises')
const {constants}=require('node:fs')
const {join,dirname}=require('node:path')
const {randomUUID}=require('node:crypto')

// Le componenti arrivano unicamente dalle tabelle del processo principale.
async function folder(base,...parts){
  let path=base
  for(const part of parts){
    path=join(path,part)
    try{await mkdir(path,{mode:0o700})}catch(e){if(e.code!=='EEXIST')throw e}
    const info=await lstat(path)
    if(!info.isDirectory()||info.isSymbolicLink())throw Error('Cartella locale non valida.')
  }
  return path
}
async function readBounded(path,limit){
  const info=await lstat(path)
  if(!info.isFile()||info.isSymbolicLink()||info.size>limit)throw Error('File locale non valido.')
  const file=await open(path,constants.O_RDONLY|(constants.O_NOFOLLOW||0))
  try{
    const s=await file.stat()
    if(!s.isFile()||s.size>limit)throw Error('File locale troppo grande.')
    const bytes=Buffer.alloc(s.size)
    let i=0
    while(i<s.size){
      const {bytesRead}=await file.read(bytes,i,s.size-i,i)
      if(!bytesRead)throw Error('File locale incompleto.')
      i+=bytesRead
    }
    return bytes
  }finally{await file.close()}
}
async function atomic(path,data){
  const temp=join(dirname(path),'.incastro-'+randomUUID()+'.tmp')
  const file=await open(temp,'wx',0o600)
  try{
    try{
      await file.writeFile(data)
      await file.sync()
    }finally{await file.close()}
    await rename(temp,path)
  }catch(e){await unlink(temp).catch(()=>{});throw e}
}

module.exports={folder,atomic,readBounded}
