import {toolDialog,button,pick,num,grid,bar,notice,patch,applyButton,table} from './strumenti-ui.js'
import {gripSketch} from './tavola-prese.js'
import {blind,recessDefaults,recessTypes,setRecess,gripNote,toolsOf} from './prese.js'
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
  function draw(){
    const slot=s.type==='round',lip=s.type==='lip'
    const html=grid(pick('type','Forma',s.type,Object.entries(recessTypes))+
      pick('scope','Frontali',s.scope,[['all','Ante e cassetti'],['door','Solo ante'],['drawerFace','Solo cassetti']])+
      (slot?'':lip?pick('orient','Costa',s.orient,[['auto','Libera sulle ante, alta sui cassetti'],['horizontal','Superiore'],['bottom','Inferiore']]):pick('orient','Direzione',s.orient,[['auto','Secondo il frontale'],['horizontal','Orizzontale'],['vertical','Verticale']])),slot?2:3)+
      (lip?grid(num('width','Estensione dalla costa · 8–11',s.width),2)+
        notice('Gola su tutta la costa. Raggi 2,5 e 6 mm, profondità dal fronte 16 mm. Misura la fuga a frontali chiusi e verifica il profilo reale sul campione.'):
      grid((slot?'':num('length','Lunghezza utile',s.length))+num('width',slot?'Diametro utile':'Luce utile',s.width)+
      (blind(s)?num('depth','Profondità',s.depth):'')+num('edge','Centro dal bordo',s.edge)+num('shift','Scostamento',s.shift),3)+
      notice('Nelle ante il centro si misura dal bordo libero, nei cassetti dall’alto. Lo scostamento è positivo verso l’alto sulle ante e verso destra sui cassetti.'))+
      (fleet?pick('all','Applica a',all?'all':'one',[['one','Modulo attivo'],['all','Tutti i moduli con frontali compatibili']]):'')+
      '<div data-live aria-live="polite"></div>'+
      notice('La presa sostituisce le maniglie applicate nei moduli selezionati. Prova il profilo su uno scarto del pannello e verifica cuscinetto, utensile, pinza e profondità prima di fresare.')+
      bar((q.recess||fleet?button('clear','Elimina presa','link'):'')+button('cancel','Annulla')+applyButton('Applica presa'))
    const form=toolDialog(api,'Presa fresata','ixGrip',html,(cmd,el)=>{
      if(cmd==='cancel'){api.close();return}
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
        if(el.name==='type'){s={...recessDefaults(el.value),scope:s.scope};draw();return}
        if(el.name==='all')all=el.value==='all'
        else if(el.name==='preview')preview=el.value
        else patch(s,el)
        render()
      }
    })
    function render(){
      const target=form.querySelector('[data-live]')
      try{
        const {pieces,issues}=calculate(),o=pieces.find(v=>v.id===preview)||pieces[0]
        const valid=pieces.filter(v=>!v.recess.inner)
        let html=issues.slice(0,4).map(e=>notice(e,true)).join('')
        if(o){
          const r=o.recess
          html+=pick('preview','Anteprima · '+valid.length+(valid.length===1?' presa':' prese'),o.id,pieces.map(a=>[a.id,a.id+' · '+a.name]))+
            gripSketch(o)+notice(gripNote(r)+(r.through?'':' · fondo residuo '+fmt(o.t-r.depth)+' mm'))+
            (blind(r)?notice('Controlla che cuscinetto e vite restino liberi dal raccordo e dal fondo cieco. Se interferiscono, occorre un diverso sistema di guida per R3.'): '')+
            pieces.filter(a=>a.recessNote).map(a=>notice(a.id+' · '+a.recessNote.replace(/^.*? · /,''),true)).join('')+
            '<div class="im-cutters">'+toolsOf(r).map(f=>'<a href="'+esc(f.url)+'" target="_blank" rel="noopener noreferrer">'+esc(f.title)+'</a> · '+esc(f.size)).join('<br>')+'</div>'+
            '<details><summary>Quote dei pezzi interessati</summary>'+table(['Pezzo',lip?'Costa':'Centro X / Y',lip?'Lunghezza':'Luce','Profondità'],pieces.map(a=>[a.id,lip?a.recess.side:[a.recess.x,a.recess.y].map(fmt).join(' / '),lip?fmt(a.recess.axis?a.recess.w:a.recess.h):[a.recess.w,a.recess.h].map(fmt).join(' × '),a.recess.through?'Passante':fmt(a.recess.depth)]))+'</details>'
        }
        target.innerHTML=html
      }catch(err){target.innerHTML=notice(err.message,true)}
    }
    render()
  }
  draw()
}
