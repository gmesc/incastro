'use strict'
const {contextBridge,ipcRenderer}=require('electron')
if(process.isMainFrame){
  let id=0,active=false
  contextBridge.exposeInMainWorld('incastroDesktop',{
    read:()=>ipcRenderer.invoke('documents:read'),
    save:(key,text)=>ipcRenderer.invoke('documents:save',key,text),
    cancel:()=>ipcRenderer.invoke('render:cancel'),
    async render(packet,onFrame){
      if(active||typeof onFrame!=='function')throw Error('Render non disponibile.')
      active=true
      const ticket=++id
      const show=(_event,serial,frame)=>{if(serial===ticket)onFrame(frame)}
      ipcRenderer.on('render:preview',show)
      try{onFrame(await ipcRenderer.invoke('render:start',packet,ticket))}
      finally{active=false;ipcRenderer.removeListener('render:preview',show)}
    }
  })
}
