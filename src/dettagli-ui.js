import {toolDialog,button,pick,num,grid,bar,notice,read,applyButton} from './strumenti-ui.js'
import {design,validate} from './mobile.js'
import {groups,bounds,colors,targets,catalogueDetails as types,initialDetail,editableParams} from './dettagli.js'
import {detailSVG,detailPages} from './tavola-dettagli.js'
import {fmt} from './misure.js'
import {localGrip} from './maniglie-ui.js'
import {wheelFields} from './ruote-ui.js'
import {setWheel} from './ruote.js'
import {effectiveHandle} from './posizione-prese.js'
import {gripGuide} from './sezione-maniglia.js'
import {gripNote} from './prese.js'

const accessory=(d,p)=>!localGrip(d)&&(d.id!=='casters'||p.family)
export const detailButton=(act,p,key='details')=>{
  const n=p.details?.filter(d=>accessory(d,p)).length
  return act(key,'Giunti e accessori'+(n?' · '+n:''),'edit','outline hw-launch')
}
function joinedView(pieces,s){
  const [a,b]=s.target.split('|').map(id=>pieces.find(o=>o.id===id))
  const gap=b.xyz[0]-a.xyz[0]-a.size[0]
  const starts=[-gap/2-a.size[0],gap/2]
  const loops=[a,b].map((o,i)=>o.operations.find(op=>op.group===0).solids[0].loop.map(([x,y])=>[x+starts[i],y]))
  const [l,h,r,H]=bounds(loops.flat()),k=Math.min(355/(r-l),112/(H-h))
  const depths=loops.map(path=>{const [l,,r]=bounds(path);return fmt(r-l)})
  const svg='<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Ante chiuse, dettaglio sulla fuga" viewBox="0 0 560 154" style="display:block;width:100%;max-height:182px;background:#203544">'+
    '<g transform="translate('+(280-(r+l)*k/2)+' '+(77+(H+h)*k/2)+') scale('+k+' '+(-k)+')">'+
    [a,b].map((o,i)=>'<rect x="'+starts[i]+'" width="'+o.size[0]+'" height="'+o.size[1]+'" fill="#ead6b8"/>'+
      '<polygon points="'+loops[i].map(p=>p.join(',')).join(' ')+'" fill="'+(colors[s.finish][1]||'#203544')+'" stroke="#203544" stroke-width="'+.7/k+'"/>').join('')+'</g></svg>'
  return notice('Ante chiuse · '+a.id+'  '+depths[0]+' mm  /  fuga '+fmt(gap)+' mm  /  '+b.id+'  '+depths[1]+' mm')+svg
}

export function detailDialog(api,p,save,selected='',actions={}){
  const list=p.details||[],base=design({...p,details:undefined})
  const records=list.map((d,i)=>[i,d]).filter(([,d])=>actions.handles?localGrip(d):accessory(d,p))
  const variants=k=>Object.values(types).filter(t=>t.group===k&&(actions.wheels||p.family||t.id!=='casters'))
  let edit=-1,s,group=0,page=0
  const label=d=>types[d.id].name+' · '+d.target.replace('|',' + ')
  function choose(id){
    const last=s?.target
    s=initialDetail(id,'')
    if(id==='corner'&&targets(base,{...s,angle:'both'}).length)s.angle='both'
    const choices=targets(base,s)
    s.target=(choices.find(([id])=>id===last)||choices.find(([id])=>id.split('|').includes(selected))||choices[0])?.[0]||''
    page=0
  }
  function changeGroup(k){
    group=k
    const entries=variants(k)
    choose((entries.find(v=>targets(base,initialDetail(v.id,'')).length)||entries[0]).id)
  }
  changeGroup(actions.handles?0:2)
  if(actions.wheels){
    edit=list.findIndex(d=>d.id==='casters')
    if(edit>=0)s={...list[edit]}
    else {choose('casters');setWheel(s,'alth100')}
  }
  function project(remove=false){
    const q=structuredClone(p),saved=q.details?.find(d=>d.id==='casters')
    q.details=list.filter((_,i)=>i!==edit)
    if(!remove)q.details.splice(edit<0?q.details.length:edit,0,s)
    const wheels=q.details.find(d=>d.id==='casters')
    if(saved&&!wheels){q.base=0;q.h-=saved.total}
    if(wheels&&(!saved||s.id==='casters')){
      if(wheels.keep==='body')q.h=q.h-q.base+wheels.total
      q.base=wheels.total
      q.floorSides=false
      q.baseToBottom=false
    }
    if(!q.details.length)delete q.details
    return validate(q)
  }
  function calculate(){
    const q=project(),m=design(q)
    if(m.detailIssue)throw Error(m.detailIssue)
    const pieces=m.parts.filter(o=>o.operations?.some(op=>op.variant===s.id&&op.target===s.target)||(s.id==='lip'||s.original)&&o.id===s.target&&o.recess)
    if(!pieces.length)throw Error('Scegli un pezzo compatibile con il dettaglio.')
    return {q,m,pieces}
  }
  function draw(){
    // La posa può modificare anche la profondità di un modulo condiviso.
    // Unico percorso per scelta, sostituzione, prova e rimozione dell'inserto.
    if(s.id==='opener'&&actions.opening)return actions.opening({target:s.target})
    const type=types[s.id],options=targets(base,s)
    const available=options.some(([id])=>id===s.target)
    const info=type.group===0&&s.target.includes('|')?'Scegli due battenti affiancati alla stessa quota. La fuga viene letta dal modello.':
      type.target==='bay'?'La numerazione degli spazi parte dal basso. Verifica ingombri, corsa e ferramenta.':
      s.id==='casters'?'Le ruote sostituiscono lo zoccolo. Il gruppo determina la quota del fondo. La rimozione lascia il mobile senza zoccolo.':
      type.group===1?'Il giunto selezionato sostituisce la coppia DOMINO nel contatto. Verifica giochi, bloccaggio e tenuta.':
      type.group===2?'Parametri in millimetri. Controlla la dima e la ferramenta scelte prima della lavorazione.':
      'Parametri in millimetri. Le prese locali prevalgono sulla scelta generale. Verifica quote e ferramenta su un provino.'
    const part=base.parts.find(o=>o.id===s.target)
    const fieldLabel=(k,name)=>{
      if(!['vent','pegs'].includes(s.id))return name
      if(k==='x'&&['V','T'].includes(part?.kind)||k==='y'&&part?.kind==='H')return 'Centro dal retro · 0 al centro'
      return name
    }
    const controls=s.id==='casters'?wheelFields(s):grid(editableParams(s).map(([k,[name,,values,max]])=>max===undefined?pick(k,name,s[k],Object.entries(values)):num(k,fieldLabel(k,name),s[k],['teeth','level','count','cols'].includes(k)?'':'mm')).join(''),3)
    const html=(actions.wheels?'':(records.length?grid(pick('edit',actions.handles?'Prese salvate':'Dettagli salvati',edit,[[-1,actions.handles?'Aggiungi presa':'Aggiungi dettaglio'],...records.map(([i,d])=>[i,label(d)])]),1):'')+
      grid((actions.handles?'':pick('group','Categoria',group,groups.map((g,i)=>[i,g]).slice(1)))+
      pick('id','Variante',s.id,variants(group).map(t=>[t.id,t.name])),actions.handles?1:2)+
      grid(pick('target','Dove applicarlo',s.target,[...available?[]:[['','Seleziona un elemento']],...options]),1))+
      (group===0&&actions.group?button('batch',s.anchor?'Modifica il gruppo '+s.anchor.batch+'…':'Posiziona su un gruppo di ante…','outline'):'')+
      notice(s.anchor?'Le quote qui valgono per il solo elemento. Se le modifichi, lo separi dal gruppo.':info)+controls+(s.slots?notice('Posizioni conservate dopo la rimozione. Cambiando il numero, i ripiani tornano a passo uniforme.'):'')+'<div data-preview aria-live="polite"></div>'+
      bar((edit<0?'':button('remove','Rimuovi dettaglio','link'))+button('cancel','Annulla')+applyButton(edit<0?'Aggiungi':'Salva modifiche'))
    const form=toolDialog(api,actions.wheels?'Ruote per mobili':actions.handles?'Maniglie e prese · singolo o coppia':'Giunti e accessori','ixDetails',html,(cmd,el)=>{
      if(cmd==='pickWheel'){setWheel(s,el.dataset.key);page=0;draw();return}
      if(cmd==='batch')return actions.group(s)
      if(cmd==='cancel')return api.close()
      if(cmd==='remove'){save(project(true));api.close();return}
      if(cmd==='save'){const {q}=calculate();save(q);api.close();return}
      if(cmd==='change'){
        const k=el.name,value=read(el)
        if(k==='product'&&s.id==='opener'&&s.product!==value)delete s.price
        if(k!=='page'&&k!=='edit'&&s.anchor)delete s.anchor
        if(k==='edit'){
          edit=+value
          if(edit<0)changeGroup(group)
          else{s={...list[edit]};group=types[s.id].group
            const o=base.parts.find(o=>o.id===s.target.split('|')[0]);if(s.anchor&&o)s=effectiveHandle(s,o)
          }
        }else if(k==='model')setWheel(s,value)
        else if(k==='mount'||k==='drill'||k==='brakes'){
          s[k]=value
          if(s.mount==='fixed'||s.mount==='mixed'&&s.brakes==='all')s.brakes='none'
          if(k==='drill')s.bore=value==='pilot'?4:s.diam>125?11:9
        }else if(k==='group')changeGroup(+value)
        else if(k==='id')choose(value)
        else if(k==='target'&&['vent','pegs'].includes(s.id))s.target=value
        else if(k==='angle'){
          s.angle=value
          const a=targets(base,s)
          if(!a.some(([id])=>id===s.target))s.target=a[0]?.[0]||''
        }else{
          if(k==='page')page=+value
          else {
            if(k==='count'&&s.slots&&s.count!==value)delete s.slots
            s[k]=value;page=0
          }
          render();return
        }
        page=0;draw()
      }
    },{liveNumbers:true})
    function render(){
      const el=form.querySelector('[data-preview]')
      try{
        if(!options.length)throw Error('Nessun elemento compatibile. Controlla frontali, vani e contatti disponibili.')
        const {pieces,m}=calculate()
        const pages=pieces.flatMap(o=>detailPages(o).filter(d=>d.op.variant===s.id&&d.op.target===s.target).map(d=>({d,o})))
        const show=pages[page]||pages[0]
        const collapsed=type.group===0&&s.target.includes('|')||!!s.model
        const expanded=el.querySelector('.dt-sheets')?.open
        el.innerHTML=(s.model?(m.fitNotes||[]).filter(v=>v.includes('rotazione delle ruote')).map(v=>notice(v,true)).join(''):'')+
          (type.group===0&&s.target.includes('|')?joinedView(pieces,s):'')+
          (type.group===0?gripGuide(pieces.find(o=>['door','drawerFace'].includes(o.role))):'')+
          (show?'<details class="dt-sheets"'+(collapsed?'':' open')+'><summary>Tavole di officina · '+pages.length+'</summary>':'')+
          (pages.length>1?pick('page','Tavole',page,pages.map(({o,d},i)=>[i,(i+1)+' · '+o.id+' · '+d.op.title])):'')+
          (show?detailSVG(show.o,show.d)+'</details>':notice(gripNote(pieces[0].recess)))+
          (m.issues.length?notice(m.issues[0],true):'')
        if(expanded!==undefined&&show)el.querySelector('.dt-sheets').open=expanded
      }catch(e){el.innerHTML=notice(e.message,true)}
    }
    render()
  }
  draw()
}
