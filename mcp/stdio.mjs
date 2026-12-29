import {createInterface} from 'node:readline'
import {localServer} from './local.mjs'

const run=localServer()
for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
  let rpc,answer
  try{
    if(Buffer.byteLength(line)>65536)throw Error()
    rpc=JSON.parse(line)
  }catch{answer={error:{code:-32700,message:'JSON non valido o troppo grande'}}}
  answer??=await run(rpc)
  if(answer){
    const id=typeof rpc?.id==='string'||Number.isSafeInteger(rpc?.id)?rpc.id:null
    process.stdout.write(JSON.stringify({jsonrpc:'2.0',id,...answer})+'\n')
  }
}
