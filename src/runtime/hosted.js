// Questa estensione è inclusa solo nell'edizione servita tramite sessione HTTPS.
import {prepareDraft} from './draft.js'

const fragment=location.hash
const isDraft=s=>s.startsWith('#bozza=')
addEventListener('hashchange',()=>{
  if(fragment!==location.hash&&(isDraft(fragment)||isDraft(location.hash)))location.reload()
})
async function openWorkspace(){
  if(isDraft(fragment))await prepareDraft(fragment)
  await import('./start.js')
}
openWorkspace().catch(error=>{
  const notice=document.createElement('p'),link=document.createElement('a')
  notice.setAttribute('role','alert')
  notice.textContent='Impossibile aprire la bozza. '+error.message+' '
  link.href='/app'
  link.textContent='Torna a Incastro'
  notice.append(link)
  document.body.replaceChildren(notice)
})

const control=document.createElement('button')
control.type='button'
control.id='incastroSignOut'
control.className='iconButton'
control.title='Esci da Incastro'
control.setAttribute('aria-label',control.title)
control.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7"><path d="M10 3H4v18h6m-1-9h12m-4-4 4 4-4 4"/></svg>'
document.querySelector('header .actions').append(control)
let channel,leaving=false,checking=false
try{channel=new BroadcastChannel('incastro-accesso')}catch{}
function leave(){
  if(leaving)return
  leaving=true
  location.replace('/app')
}
if(channel)channel.onmessage=event=>{if(event.data==='uscita')leave()}

control.addEventListener('click',async()=>{
  if(!confirm('Uscire da Incastro su questo browser? I progetti salvati restano sul dispositivo.'))return
  control.disabled=true
  try{
    const response=await fetch('/esci',{method:'POST',credentials:'same-origin',mode:'same-origin',
      redirect:'error',cache:'no-store',headers:{'X-Incastro-Azione':'esci'}})
    if(response.status!==204&&response.status!==401)throw Error()
    channel?.postMessage('uscita')
    leave()
  }catch{
    alert('Uscita non confermata. Controlla la connessione e riprova.')
  }finally{control.disabled=false}
})

async function check(){
  if(checking||leaving||document.hidden)return
  checking=true
  try{
    const status=await fetch('/sessione',{credentials:'same-origin',mode:'same-origin',
      redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)})
    if(status.status===401)leave()
  }catch{
    // Un'interruzione della rete non deve scartare le modifiche in corso.
  }finally{checking=false}
}
addEventListener('pageshow',e=>{if(e.persisted){leaving=false;check()}})
document.addEventListener('visibilitychange',check)
setInterval(check,90000)
