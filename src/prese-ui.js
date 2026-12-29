import {toolDialog,button,pick,num,grid,bar,notice,patch,applyButton,table} from './strumenti-ui.js'
import {gripInspector,gripPanel} from './prova-presa.js'
import {colors} from './profilo-presa.js'
import {shaped,recessDefaults,recessTypes,setRecess,gripNote,toolsOf} from './prese.js'
import {design} from './mobile.js'
import {fmt} from './misure.js'
import {hasFront} from './posa.js'
import {esc} from './shop-dati.js'
export const eligible=p=>!p.family&&hasFront(p)&&!['dishwasher','fridge'].includes(p.builtin?.kind)
export const gripButton=(p,act,key='grip')=>eligible(p)?act(key,p.recess?recessTypes[p.recess.type]+' · Regola':'Presa fresata…','edit','outline hw-launch'):''
export function gripDialog(api,q,save,fleet){
  let s=structuredClone(q.recess||recessDefaults()),all=false,preview=''
  const current=()=>all?fleet.filter(a=>eligible(a.q)):[{id:'',q}]
  function calculate(){
    const updated=[],pieces=[],issues=[]
    for(const unit of current()){
      const p=structuredClone(unit.q)
      setRecess(p,s)
      const m=design(p),id=unit.id?unit.id+'-':''
      if(!m.parts.some(o=>o.recess||o.recessIssue))continue
      updated.push({index:unit.index,q:p})
      for(const o of m.parts.filter(v=>v.recess))pieces.push({...o,id:id+o.id})
      for(const err of m.recessIssues||[])issues.push(id+err)
    }
    if(!pieces.length&&!issues.length)issues.push('Nessun frontale corrisponde alla selezione.')
    return {updated,pieces,issues}
  }
  function draw(focus=''){
    if(shaped(s))s.finish??='none'
    const slot=s.type==='round',lip=s.type==='lip'
    const html='<div class="ig-columns" data-live>'+gripPanel()+'<div class="ig-fields">'+
      grid(pick('type','Forma',s.type,Object.entries(recessTypes))+
      pick('scope','Frontali',s.scope,[['all','Ante e cassetti'],['door','Solo ante'],['drawerFace','Solo cassetti']])+
      (slot?'':lip?pick('orient','Costa',s.orient,[['auto','Libera sulle ante, alta sui cassetti'],['horizontal','Superiore'],['bottom','Inferiore']]):pick('orient','Direzione',s.orient,[['auto','Secondo il frontale'],['horizontal','Orizzontale'],['vertical','Verticale']])),2)+
      (lip?grid(num('width','Estensione dalla costa · 8–11',s.width),2)+
        notice('Gola su tutta la costa. Raggi 2,5 e 6 mm, profondità dal fronte 16 mm. Misura la fuga a frontali chiusi e verifica il profilo reale sul campione.'):
      grid((slot?'':num('length','Lunghezza utile',s.length))+num('width',slot?'Diametro utile':'Luce utile',s.width)+
      (shaped(s)?num('depth','Profondità del fondo',s.depth):'')+num('edge','Centro dal bordo',s.edge)+num('shift','Scostamento',s.shift),2)+
      (shaped(s)?pick('finish','Finitura integrata sul fondo',s.finish||'none',
        Object.entries(colors).map(([k,[v]])=>[k,k==='none'?'Naturale':v]))+
        button('through','Rendi passante con le stesse misure','link'):'')+
      notice('Nelle ante il centro si misura dal bordo libero, nei cassetti dall’alto. Lo scostamento è positivo verso l’alto sulle ante e verso destra sui cassetti.'))+
      (fleet?pick('all','Applica a',all?'all':'one',[['one','Modulo attivo'],['all','Tutti i moduli con frontali compatibili']]):'')+
      '</div><div data-ig-spec></div></div>'+
      notice('La presa sostituisce le maniglie applicate nei moduli selezionati. Prova il profilo su uno scarto del pannello e verifica cuscinetto, utensile, pinza e profondità prima di fresare.')+
      bar((q.recess||fleet?button('clear','Elimina presa','link'):'')+button('cancel','Annulla')+applyButton('Applica presa'))
    const form=toolDialog(api,'Presa fresata','ixGrip',html,(cmd,el)=>{
      if(cmd==='cut'||cmd==='face'){inspector.select(cmd);return render()}
      if(cmd==='cancel'){api.close();return}
      if(cmd==='through'){
        const {length,width,scope,orient,edge,shift}=s
        s={...recessDefaults('slot'),length,width,scope,orient,edge,shift}
        draw('type');return
      }
      if(cmd==='clear'){
        const updated=current().map(u=>{const p=structuredClone(u.q);delete p.recess;return {index:u.index,q:p}})
        save(updated);api.close();return
      }
      if(cmd==='save'){
        const {updated,issues}=calculate()
        if(issues.length)throw Error(issues[0])
        save(updated);api.close();return
      }
      if(cmd==='change'){
        if(el.name==='type'){s={...recessDefaults(el.value),scope:s.scope};draw('type');return}
        if(el.name==='all')all=el.value==='all'
        else if(el.name==='preview')preview=el.value
        else patch(s,el)
        render()
      }
    },{liveNumbers:true,cls:'ix-wide'})
    const inspector=gripInspector(form,s,render)
    const part=form.querySelector('[data-ig-part]')
    let lastPicker=''
    if(focus)form.elements.namedItem(focus)?.focus({preventScroll:true})
    function render(){
      const spec=form.querySelector('[data-ig-spec]'),submit=form.querySelector('[type=submit]')
      const expanded=spec.querySelector('details')?.open,wasPreview=document.activeElement?.name==='preview'
      try{
        const {pieces,issues}=calculate(),o=pieces.find(v=>v.id===preview)||pieces[0]
        const valid=pieces.filter(v=>!v.recess.inner)
        let html=''
        if(o){
          const r=o.recess
          const next=pick('preview','Anteprima · '+valid.length+(valid.length===1?' presa':' prese'),o.id,pieces.map(a=>[a.id,a.id+' · '+a.name]))
          if(lastPicker!==next){
            part.innerHTML=next;lastPicker=next
            if(wasPreview)part.querySelector('select')?.focus({preventScroll:true})
          }
          html+=notice(gripNote(r)+(r.through?'':' · fondo residuo '+fmt(o.t-r.depth)+' mm'))+
            (r.under?notice('Sotto il bordo la luce si allarga di '+fmt(r.under)+' mm per lato. Il fondo lascia libero l’appiglio a 45°. Verifica il profilo e la presa sul campione.'): '')+
            pieces.filter(a=>a.recessNote).map(a=>notice(a.id+' · '+a.recessNote.replace(/^.*? · /,''),true)).join('')+
            '<div class="im-cutters">'+toolsOf(r).map(f=>(f.url?'<a href="'+esc(f.url)+'" target="_blank" rel="noopener noreferrer">'+esc(f.title)+'</a>':esc(f.title))+' · '+esc(f.size)).join('<br>')+'</div>'+
            '<details'+(expanded?' open':'')+'><summary>Quote dei pezzi interessati</summary>'+table(['Pezzo',lip?'Costa':'Centro X / Y',lip?'Lunghezza':'Luce','Profondità'],pieces.map(a=>[a.id,lip?a.recess.side:[a.recess.x,a.recess.y].map(fmt).join(' / '),lip?fmt(a.recess.axis?a.recess.w:a.recess.h):[a.recess.w,a.recess.h].map(fmt).join(' × '),a.recess.through?'Passante':fmt(a.recess.depth)]))+'</details>'
        }else{part.replaceChildren();lastPicker=''}
        inspector.show(o,issues)
        submit.disabled=!!issues.length
        spec.innerHTML=html
        return !issues.length
      }catch(err){
        inspector.show(null,[err.message])
        spec.replaceChildren();submit.disabled=true
        return false
      }
    }
    render()
  }
  draw()
}
