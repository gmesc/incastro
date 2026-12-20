'use strict'
const {app,protocol,session,BrowserWindow,Menu,ipcMain,dialog,shell}=require('electron')
const {join}=require('node:path')
const {installAssets}=require('./assets.cjs')
const {documents}=require('./documents.cjs')

app.setName('Incastro')
app.commandLine.appendSwitch('disable-background-networking')
app.commandLine.appendSwitch('disable-component-update')
protocol.registerSchemesAsPrivileged([{scheme:'incastro',
  privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}])

const entry='incastro://app/index.html'
let win=null,job=null,docs=null
function offline(ses,assets){
  ses.setPermissionCheckHandler(()=>false)
  ses.setPermissionRequestHandler((contents,permission,callback)=>callback(false))
  ses.webRequest.onBeforeRequest(({url},answer)=>{
    answer({cancel:!url.startsWith('incastro://app/')&&!/^(blob|data|about):/.test(url)})
  })
  ses.protocol.handle('incastro',request=>request.method==='GET'?assets.respond(request.url):new Response(null,{status:405}))
  ses.on('will-download',(event,item,contents)=>{
    if(!win||contents!==win.webContents||!item.getURL().startsWith('blob:incastro://app/')){
      event.preventDefault();return
    }
    const name=item.getFilename().replace(/[^\wÀ-ÿ .-]/g,'_').replace(/^\.+/,'')
    item.setSaveDialogOptions({title:'Esporta da Incastro',defaultPath:join(app.getPath('downloads'),name||'Incastro')})
  })
}

function register(executable){
  function handle(name,fn){
    ipcMain.handle(name,(event,...args)=>{
      const wc=win?.webContents
      if(!wc||event.sender!==wc||event.senderFrame!==wc.mainFrame||wc.getURL()!==entry)throw Error('Comando non autorizzato.')
      return fn(...args)
    })
  }
  handle('documents:read',async()=>{
    try{return await docs.load()}catch{throw Error('Controlla la cartella dei progetti locali.')}
  })
  handle('documents:save',async(key,text)=>{
    try{await docs.save(key,text)}catch{throw Error('Scrittura sul disco non riuscita. Esporta una copia del lavoro.')}
  })
  handle('render:cancel',()=>job?.cancel())
  handle('render:start',async(packet,id)=>{
    if(job)throw Error('Un render è già in corso.')
    if(!Number.isSafeInteger(id))throw Error('Identificativo non valido.')
    const {startJob}=require('./render.cjs')
    const sender=win.webContents
    job=startJob(executable,packet,frame=>{
      if(!sender.isDestroyed()&&sender.getURL()===entry)sender.send('render:preview',id,frame)
    })
    try{return await job.result}finally{job=null}
  })
}
function menu(home){
  const appMenu={label:'Incastro',submenu:[
    {label:'Informazioni su Incastro',role:'about'},
    {label:'Mostra risorse e progetti',click:()=>shell.openPath(home)},
    {type:'separator'},{label:'Esci da Incastro',role:'quit'}
  ]}
  Menu.setApplicationMenu(Menu.buildFromTemplate([appMenu,{label:'Modifica',submenu:[
    {label:'Annulla',role:'undo'},{label:'Ripeti',role:'redo'},{type:'separator'},
    {label:'Taglia',role:'cut'},{label:'Copia',role:'copy'},{label:'Incolla',role:'paste'},
    {label:'Seleziona tutto',role:'selectAll'}]},
    {label:'Vista',submenu:[{label:'Dimensione reale',role:'resetZoom'},{label:'Ingrandisci',role:'zoomIn'},
      {label:'Riduci',role:'zoomOut'},{label:'Schermo intero',role:'togglefullscreen'}]}]))
}

async function createWindow(){
  const w=new BrowserWindow({width:1440,height:940,minWidth:650,minHeight:510,show:false,
    title:'Incastro',backgroundColor:'#f5f8fa',webPreferences:{preload:join(__dirname,'preload.cjs'),
      nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,webviewTag:false,
      devTools:!app.isPackaged,spellcheck:false,allowRunningInsecureContent:false}})
  win=w
  const wc=w.webContents
  wc.setWindowOpenHandler(()=>({action:'deny'}))
  wc.on('will-navigate',event=>event.preventDefault())
  wc.on('will-attach-webview',event=>event.preventDefault())
  wc.on('will-prevent-unload',event=>{
    const choice=dialog.showMessageBoxSync(w,{type:'warning',title:'Modifiche non salvate',
      message:'Alcune modifiche non sono sul disco. Chiudere comunque?',buttons:['Resta nel progetto','Chiudi'],defaultId:0,cancelId:0})
    if(choice===1)event.preventDefault()
  })
  wc.on('render-process-gone',()=>job?.cancel())
  w.once('ready-to-show',()=>w.show())
  w.on('closed',()=>{job?.cancel();win=null})
  let closing=false
  w.on('close',event=>{
    if(!docs.busy())return
    event.preventDefault()
    if(closing)return
    closing=true
    docs.flush().then(()=>{closing=false;w.close()}).catch(()=>{closing=false})
  })
  await w.loadURL(entry)
}

async function start(){
  const home=app.getPath('userData')
  const files=app.isPackaged?process.resourcesPath:join(__dirname,'..')
  const assets=await installAssets(home,app.isPackaged?join(files,'web'):join(files,'dist/web'))
  const exe='incastro-render'+(process.platform==='win32'?'.exe':'')
  docs=documents(home)
  register(app.isPackaged?join(files,exe):join(files,'.build',exe))
  offline(session.defaultSession,assets)
  menu(home)
  await createWindow()
}

if(!app.requestSingleInstanceLock())app.quit()
else{
  app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.show();win.focus()}})
  app.on('window-all-closed',()=>app.quit())
  app.whenReady().then(start).catch(err=>{
    if(!app.isPackaged)console.error(err.message)
    dialog.showErrorBox('Incastro','Avvio non riuscito. Verifica i permessi della cartella dati e l’integrità dell’app.')
    app.quit()
  })
}
