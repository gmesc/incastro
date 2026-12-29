'use strict'
const get=id=>document.getElementById(id)
const field=get('password'),toggle=get('reveal'),submit=get('login')
// Un reindirizzamento dopo il login mantiene il frammento, anche al secondo tentativo.
if(/^#bozza=1\.[A-Za-z0-9_-]{54,8190}$/.test(location.hash))field.form.action='/accedi'+location.hash
const error=get('message')
if(error.textContent)field.setAttribute('aria-invalid','true')
function reveal(visible){
  field.type=visible?'text':'password'
  toggle.title=visible?'Nascondi password':'Mostra password'
  toggle.setAttribute('aria-label',toggle.title)
  toggle.classList.toggle('visible',visible)
}
toggle.hidden=false
toggle.addEventListener('click',()=>{
  const cursor=field.selectionStart
  reveal(field.type==='password')
  field.focus({preventScroll:true})
  if(cursor!==null)field.setSelectionRange(cursor,cursor)
})
function caps(event){get('caps').hidden=!event.getModifierState('CapsLock')}
field.addEventListener('keydown',caps)
field.addEventListener('keyup',caps)
field.addEventListener('blur',()=>{get('caps').hidden=true})
field.addEventListener('input',()=>{
  if(error.textContent){
    error.textContent=''
    field.removeAttribute('aria-invalid')
  }
})
field.form.addEventListener('submit',()=>{
  reveal(false)
  submit.disabled=true
  submit.textContent='Accesso in corso…'
})
window.addEventListener('pageshow',event=>{
  reveal(false)
  submit.disabled=false
  submit.textContent='Accedi'
  if(event.persisted)location.replace('/')
})
