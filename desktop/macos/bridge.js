// Caricato nella sola finestra principale da WKWebView prima dell'avvio.
// Le immagini viaggiano nella memoria del processo locale. Nessun file
// temporaneo del modello e nessun permesso di lettura per la pagina.
(()=>{
  const send=(method,args={})=>window.webkit.messageHandlers.incastro.postMessage({method,...args})
  let active=null,serial=0,openProject
  function base64(data){
    let text=''
    for(let i=0;i<data.length;i+=32768)text+=String.fromCharCode(...data.subarray(i,i+32768))
    return btoa(text)
  }
  const bytes=raw=>{
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(raw)
    const text=atob(raw),data=new Uint8Array(text.length)
    for(let i=0;i<text.length;i++)data[i]=text.charCodeAt(i)
    return data
  }
  const api={
    onProject(callback){
      openProject=callback
      return send('projectsReady')
    },
    importProject:text=>openProject(text),
    read:()=>send('read'),
    save:(key,text)=>send('save',{key,text}),
    cancel:()=>send('cancel'),
    async render(packet,update){
      if(active)throw Error('Un render è già in corso.')
      const id=++serial
      active={update,id}
      try{
        await send('render',{id,packet:packet.toBase64?.()??base64(packet)})
      }finally{active=null}
    },
    frame(id,pass,total,image){
      if(active?.id===id)active.update({pass,progress:pass/total,done:pass===total,image:image?bytes(image):null})
    }
  }
  Object.defineProperty(window,'incastroDesktop',{value:Object.freeze(api)})
})()

window.print=()=>window.webkit.messageHandlers.incastro.postMessage({method:'print'})
