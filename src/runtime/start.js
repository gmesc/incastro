import Manifold from 'manifold-3d'
import {setSolidKernel} from '../engine/detail-solids.js'
import {storage} from './storage.js'
import {resource} from './resources.js'
import {installEngine} from '../engine/kernel.js'

async function start(){
  const html=document.documentElement
  if(window.incastroDesktop){
    html.dataset.edition='desktop'
    await storage.connect(window.incastroDesktop)
  }
  const [shop,kernel,details]=await Promise.allSettled([
    resource('shop-seed'),resource('kernel').then(installEngine),
    resource('detail-engine').then(wasmBinary=>Manifold({wasmBinary})).then(setSolidKernel)
  ])
  if(details.status==='rejected')console.error('Motore dei dettagli non disponibile',details.reason)
  html.dataset.engine=kernel.status==='fulfilled'?'cpp':'js'
  if(shop.status==='rejected')throw Error('Catalogo mancante o modificato. Ripristina i file di questa versione e riprova.')
  document.getElementById('shop-seed').textContent=JSON.stringify(shop.value)
  await import('../app.js')
  html.dataset.ready='true'
  if(kernel.status==='rejected'){
    const message=document.getElementById('toast')
    message.textContent='Motore C++ non disponibile. Calcoli JavaScript attivi.'
    message.hidden=false
    setTimeout(()=>{message.hidden=true},6500)
  }
}
start().catch(error=>{
  const notice=document.createElement('p')
  notice.setAttribute('role','alert')
  notice.textContent='Impossibile aprire Incastro. '+error.message
  document.body.replaceChildren(notice)
  console.error(error)
})
