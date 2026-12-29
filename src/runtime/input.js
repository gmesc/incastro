// I comandi della finestra richiedono un'azione esplicita (clic, tocco o
// Spazio sul pulsante). Un Invio in un campo non invia l'intero modulo.
export function fieldEnter(doc){
  doc.addEventListener('keydown',event=>{
    if(event.key!=='Enter'||event.isComposing||event.keyCode===229)return
    if(event.target.closest?.('[data-direct-edit],#findText'))return
    event.preventDefault()
    event.stopImmediatePropagation()
    const field=event.target
    if(event.repeat||!field.matches?.('textarea,input:is(:not([type]),[type=text],[type=number],[type=search],[type=email],[type=url],[type=password],[type=tel])'))return
    if(field.reportValidity())field.blur()
  },true)
}
