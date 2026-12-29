import {faceKey} from './gruppi-prese.js'

// La selezione vive nella vista. Nel progetto entrano solo le quote confermate.
export function frontSelection({host,api,redraw,dragging,cancel}){
  let active=false,model,saving=false,faces=[]
  const keys=new Set()
  const bar=document.createElement('div')
  bar.className='hp-select-bar';bar.hidden=true
  bar.setAttribute('role','group')
  bar.setAttribute('aria-label','Selezione dei frontali per le maniglie')
  bar.innerHTML='<div><strong role="status"></strong><small></small></div>'+
    '<button type="button" data-hp="all"></button>'+
    '<button type="button" data-hp="add">Aggiungi maniglia</button>'+
    '<button type="button" data-hp="done" class="primary">Fine</button>'
  host.append(bar)
  const count=bar.querySelector('strong'),hint=bar.querySelector('small')
  const add=bar.querySelector('[data-hp=add]'),all=bar.querySelector('[data-hp=all]')
  const selected=()=>faces.filter(f=>keys.has(f.key))
  function sync(){
    const b=api.command()
    b?.setAttribute('aria-pressed',String(active))
    bar.hidden=!active
    host.toggleAttribute('data-hp-selecting',active)
    if(!active)return
    const list=selected(),n=list.length,doors=list.every(f=>f.o.role==='door')
    const pair=list.some(f=>f.ids.length>1),ready=list.some(f=>f.source)
    count.textContent=!n?'Seleziona le ante':doors?(n===1?'1 anta selezionata':n+' ante selezionate'):
      n===1?'1 frontale selezionato':n+' frontali selezionati'
    hint.textContent=!n?'Tocca i frontali da selezionare':!ready?'Scegli una maniglia per il gruppo':
      list.some(f=>!f.source)?'La presa sarà aggiunta sui frontali vuoti':
      (pair?'Coppia indivisibile · ':'')+'Trascina una presa selezionata'
    add.hidden=!n||ready
    all.textContent=n?'Deseleziona':faces.some(f=>f.o.role==='door')?'Tutte le ante':'Tutti'
  }
  function change(yes){
    if(yes===active)return
    cancel()
    if(yes){
      api.suspend()
      window.addEventListener('keydown',escape,true)
    }else{
      keys.clear()
      window.removeEventListener('keydown',escape,true)
    }
    active=yes
    sync()
    api.hint?.()
    redraw()
  }
  function escape(e){
    if(e.key!=='Escape'||dragging()||!host.isConnected||!host.getClientRects().length||
      document.querySelector('dialog[open]')||e.target.matches('input,textarea,select'))return
    e.preventDefault();e.stopImmediatePropagation()
    change(false)
  }
  function toggle(face){
    if(!active)change(true)
    const remove=keys.has(face.key)
    for(const id of face.ids){
      const key=faceKey(face.u,{id})
      if(remove)keys.delete(key);else keys.add(key)
    }
    sync();redraw()
  }
  bar.addEventListener('click',e=>{
    const action=e.target.closest('[data-hp]')?.dataset.hp
    if(!action)return
    cancel()
    if(action==='done')return change(false)
    if(action==='add')return api.edit([...keys])
    if(keys.size)keys.clear()
    else{
      const doors=faces.filter(f=>f.o.role==='door')
      for(const f of doors.length?doors:faces)keys.add(f.key)
    }
    sync();redraw()
  })
  return {
    active:()=>active,change,toggle,keys,
    selection:()=>active?new Set(selected().map(f=>f.world.id)):null,
    refresh(next,items,enabled){
      faces=items
      if(active&&(!enabled||!faces.length||!saving&&model!==next))change(false)
      model=next
      sync()
    },
    commit(updated){
      saving=true
      try{api.commit(updated)}
      finally{saving=false}
    },
    dispose(){
      window.removeEventListener('keydown',escape,true)
      bar.remove();host.removeAttribute('data-hp-selecting')
    }
  }
}
