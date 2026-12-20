// L'evento close arriva in un task successivo. Se il <dialog> è stato
// riaperto nel frattempo, appartiene al contenuto precedente.
/** @param {Element} panel @param {()=>void} release */
export function whenClosed(panel,release){
  const dialog=panel.closest('dialog')
  if(!dialog)throw Error('Finestra non disponibile.')
  let done=false
  const check=()=>{
    if(done||dialog.open&&dialog.contains(panel))return
    done=true
    watch.disconnect()
    dialog.removeEventListener('close',check)
    release()
  }
  const watch=new MutationObserver(check)
  dialog.addEventListener('close',check)
  watch.observe(dialog,{childList:true,subtree:true,attributes:true,attributeFilter:['open']})
}
