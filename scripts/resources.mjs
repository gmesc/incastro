import {createHash} from 'node:crypto'
import {hash} from './cpp.mjs'
export const sri=data=>'sha256-'+createHash('sha256').update(data).digest('base64')
export function assetStore(external){
  const files=new Map(),nodes=[]
  function add(name,ext,data){
    const bytes=Buffer.from(data)
    const src='assets/'+name+'.'+hash(bytes).slice(0,16)+'.'+ext
    files.set(src,bytes)
    return src
  }
  function resource(id,value){
    const binary=Buffer.isBuffer(value)
    const bytes=binary?value:Buffer.from(JSON.stringify(value))
    const type=binary?'application/octet-stream':'application/json'
    const text=external?'':binary?bytes.toString('base64'):bytes.toString().replaceAll('<','\\u003c')
    let attrs=''
    if(external){
      const ext=id==='kernel'?'wasm':binary?'bin':'json'
      attrs=' data-src="'+add(id,ext,bytes)+'" data-integrity="'+sri(bytes)+'"'
    }
    nodes.push('<script type="'+type+'" id="'+id+'"'+attrs+'>'+text+'</script>')
  }
  function image(key,bytes){
    return external?add(key,'webp',bytes):'data:image/webp;base64,'+bytes.toString('base64')
  }
  function script(source){
    if(external)return '<script defer src="'+add('incastro','js',source)+'" integrity="'+sri(source)+'"></script>'
    return '<script>'+source+'</script>'
  }
  function stylesheet(css){
    if(external)return '<link rel="stylesheet" href="'+add('stile','css',css)+'" integrity="'+sri(css)+'">'
    return '<style>'+css+'</style>'
  }
  return {files,nodes,resource,image,script,stylesheet}
}
