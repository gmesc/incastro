import {toolDialog,button,pick,num,grid,bar,notice,read,applyButton} from './strumenti-ui.js'
import {fmt} from './misure.js'
import {esc} from './shop-dati.js'
import {catalogueDetails as types,initialDetail,editableParams} from './dettagli.js'
import {groupKeys,batches,planHandles,frontFaces,faceKey,byCenter} from './gruppi-prese.js'
import {across,isCorner,atEdge,anchors,spansLevel} from './posizione-prese.js'
import {gripSketchFront,hingeEdge} from './scelta-maniglie.js'
import {gripGuide} from './sezione-maniglia.js'
import {handleParts} from './maniglie.js'
import {scene3D} from './scena.js'

export const handleButton=(act,key='handleGroups')=>act(key,'Posiziona maniglie e prese…','edit','outline hw-launch')
const variants=Object.values(types).filter(t=>t.group===0).map(t=>[t.id,t.name])
function moduleView(u,keys,scale){
  const faces=frontFaces(u)
  if(!faces.length&&!scale)return ''
  const {w,h}=u.q,k=scale||Math.min(375/w,264/h),x=v=>v*k,y=v=>(h-v)*k
  const W=x(w),H=x(h)
  const buttons=faces.map(o=>{
    const key=faceKey(u,o),selected=keys.has(key)
    const [a,b]=o.xyz,[l,t]=o.size
    const name=esc((u.id?u.id+' · ':'')+o.id)
    const shape=gripSketchFront(o,x,y,k)+handleParts(o).map(z=>'<rect x="'+x(z.xyz[0])+'" y="'+y(z.xyz[1]+z.size[1])+'" width="'+x(z.size[0])+'" height="'+x(z.size[1])+'" rx="'+(z.axis===2?x(z.size[0])/2:1)+'" fill="'+z.tint+'"/>').join('')
    return '<g tabindex="0" role="button" aria-label="'+name+'" aria-pressed="'+selected+'" data-ix="face" data-face="'+key+'">'+
      '<title>'+name+' · '+fmt(l)+' × '+fmt(t)+' mm</title><rect x="'+x(a)+'" y="'+y(b+t)+'" width="'+x(l)+'" height="'+x(t)+'" fill="'+(selected?'#cae9f8':'#eee7db')+'" stroke="'+(selected?'#027ca9':'#978f82')+'" stroke-width="1.25"/>'+
      hingeEdge(o,x,y)+shape+(x(l)>42&&x(t)>24?'<text x="'+x(a+l/2)+'" y="'+y(b+t*.36)+'" text-anchor="middle" font-size="11" fill="#223f50">'+esc(o.id)+'</text>':'')+'</g>'
  }).join('')
  if(scale)return '<rect width="'+W+'" height="'+H+'" fill="#d2cbc0" stroke="#958978"/>'+buttons
  return '<section>'+button('module',(u.id?u.id+' · ':'')+u.q.name+' · da '+fmt(u.y)+' mm','link','data-module="'+u.index+'"')+
    '<svg viewBox="-4 -4 '+(W+8)+' '+(H+8)+'" style="max-width:'+(W+8)+'px" aria-label="Selezione dei frontali"><rect width="'+W+'" height="'+H+'" fill="#d2cbc0"/>'+buttons+'</svg></section>'
}
function frontView(units,keys,split){
  if(units.length===1)return moduleView(units[0],keys)
  // In proiezione i moduli su piani diversi possono coprire altre ante.
  const stacked=units.some((u,i)=>units.slice(0,i).some(b=>u.x<b.x+b.q.w&&b.x<u.x+u.q.w&&u.y<b.y+b.q.h&&b.y<u.y+u.q.h))
  if(stacked)return units.map(u=>moduleView(u,keys)).join('')
  const w=Math.max(...units.map(u=>u.x+u.q.w)),h=Math.max(...units.map(u=>u.y+u.q.h))
  const k=Math.min(485/w,290/h),W=w*k,H=h*k
  const parts=units.map(u=>{
    const x=u.x*k,y=(h-u.y-u.q.h)*k
    return '<g transform="translate('+x+' '+y+')">'+moduleView(u,keys,k)+
      '<text font-size="10" x="'+(u.q.w*k/2)+'" y="'+Math.min(26,u.q.h*k*.23)+'" text-anchor="middle" fill="#184359" pointer-events="none" font-weight="700">'+esc(u.id)+'</text></g>'
  }).join('')
  const line=split<h?'<g transform="translate(0 '+((h-split)*k)+')" pointer-events="none"><path d="M-5 0H'+(W+7)+'" stroke="#b65d26" stroke-dasharray="4 4"/><text x="'+(W+10)+'" y="3" font-size="11" fill="#7e411e">'+fmt(split)+'</text></g>':''
  const controls=units.filter(u=>frontFaces(u).length).map(u=>button('module',u.id,'outline','data-module="'+u.index+'" aria-pressed="'+frontFaces(u).every(o=>keys.has(faceKey(u,o)))+'" title="'+esc(u.q.name)+'"')).join('')
  return '<div class="hp-assembly"><svg viewBox="-8 -9 '+(W+66)+' '+(H+19)+'" aria-label="Frontali in opera">'+parts+line+'</svg><div class="ix-row">Moduli '+controls+'</div></div>'
}
function options(s,a){
  const edge=atEdge(s),pair=across(s),corner=isCorner(s),lateral=edge&&['left','right'].includes(s.side)
  const usesX=!pair&&(!edge||lateral||s.start!==undefined)
  const usesY=!lateral||s.start!==undefined
  const distanceX=usesX&&!corner&&!lateral&&['left','right','free','hinge'].includes(a.horizontal)
  const distanceY=usesY&&!corner&&(!edge||lateral)&&a.vertical!=='center'
  const horizontal=[['free','Lato libero'],['hinge','Lato cerniere'],['left','Sinistra'],['right','Destra']]
  if(!corner&&!lateral)horizontal.push(['center','Centro'])
  const vertical=[['auto','Automatico'],['top','Alto'],['bottom','Basso']]
  if(!corner&&(!edge||lateral))vertical.push(['center','Centro'],['level','Quota dal pavimento'])
  return grid((edge?pick('edge','Bordo',lateral?'side':'end',[['end','Superiore o inferiore'],['side','Laterale']]):'')+
    (usesX?pick('horizontal','Orizzontale',a.horizontal,horizontal):'')+
    (usesY?pick('vertical','Verticale',a.vertical,vertical):'')+
    (distanceX?num('dx','Centro dal lato',a.dx):'')+
    (distanceY?num('dy',a.vertical==='level'?'Centro da terra':'Centro dal bordo',a.dy):''),2)+
    (a.vertical==='auto'&&usesY?notice('Ante basse → presa in alto. Ante alte → presa in basso. Conta la quota del centro del frontale.'): '')+
    (usesX&&['free','hinge'].includes(a.horizontal)?notice('Posizione speculare sulle ante con cerniere opposte. Sui cassetti la presa è centrata.'): '')
}

export function groupDialog(api,units,active,bay,save,seed,placement){
  const all=batches(units),multi=units.length>1,current=units.find(u=>u.index===active)||units[0]
  const yValues=frontFaces(current).filter(o=>o.role==='door').map(o=>o.xyz[1]+o.size[1]/2)
  let positionOnly=false
  let a=anchors(),s=initialDetail(seed?.id||'knob',''),edit=0,scope=multi?'module':'doors'
  if(!multi&&current.wall)a.vertical='bottom'
  if(!multi&&yValues.length>1&&Math.max(...yValues)-Math.min(...yValues)>100)a.split=Math.round((Math.min(...yValues)+Math.max(...yValues))/2)+current.y
  let keys=groupKeys(units,scope,a.split,active,bay)
  if(!keys.size){scope=multi?'doors':'drawers';keys=groupKeys(units,scope,a.split,active,bay)}
  if(!units.some(u=>frontFaces(u).length))throw Error('Aggiungi ante o frontali cassetto prima di posizionare le maniglie.')
  function loadBatch(id){
    edit=id
    positionOnly=!!all.get(id)?.mixed
    if(!edit)return
    const saved=all.get(id)
    keys=new Set(saved.keys);a={...saved.s.anchor};s={...saved.s};scope='custom'
    delete s.anchor
  }
  if(seed?.selection){
    keys=new Set(seed.selection);scope='custom'
  }else if(seed){
    s={...seed}
    if(seed.anchor)loadBatch(seed.anchor.batch)
    else if(seed.target){keys=new Set(seed.target.split('|').map(id=>active+'/'+id));scope='custom'}
  }
  let viewer,stage,previewUnits,show3D=!!seed?.selection
  if(placement){
    a={...placement.a};s={...placement.s};keys=new Set(placement.keys);scope='source'
    positionOnly=byCenter(s)&&!!all.get(placement.batch)?.mixed
  }
  const fresh=Math.max(0,...all.keys())+1
  const savedId=()=>scope.startsWith('group-')?Number(scope.slice(6)):0
  function selectScope(){
    if(scope==='source')return new Set(placement.keys)
    const selected=savedId()?all.get(savedId()).keys:groupKeys(units,scope,a.split,active,bay)
    return placement?new Set([...placement.keys,...selected]):selected
  }
  function calculate(removing){
    const original=all.get(placement?.batch)?.keys
    const same=original?.size===keys.size&&[...keys].every(k=>original.has(k))
    const batch=edit||savedId()||(same?placement.batch:fresh)
    return planHandles(units,keys,removing?null:s,{...a,batch},edit,positionOnly)
  }
  // Una sola scena per tutta la durata del dialogo, anche modificando campi e gruppi.
  function render3D(area,updated){
    const u=updated[0]||current
    const next=api.previewHandles?api.previewHandles(updated):{view:u.q,model:u.model,units:[u]}
    previewUnits=next.units
    const world=(u,o)=>u.id?u.id+'-'+o.id:o.id
    const selected=(u,o)=>keys.has(faceKey(u,o))
    if(!stage){
      stage=document.createElement('div')
      stage.className='hp-stage'
      stage.innerHTML='<svg data-dims aria-hidden="true"></svg><svg data-axes aria-hidden="true"></svg>'
    }
    if(stage.parentNode!==area)area.replaceChildren(stage)
    if(!viewer){
      const onPick=id=>{
        for(const u of previewUnits){
          const o=frontFaces(u).find(o=>world(u,o)===id)
          if(!o)continue
          const key=faceKey(u,o)
          if(keys.has(key))keys.delete(key);else keys.add(key)
          scope='custom';draw();return
        }
      }
      viewer=scene3D(stage,onPick,()=>{},undefined,{
        units:()=>previewUnits,accept:selected,keys:()=>keys,
        drop:v=>{a={...v.a};if(!positionOnly)s={...v.s};draw()},
        error:msg=>{stage.closest('form').querySelector('[data-result]').innerHTML=notice(msg,true)}
      })
      stage.closest('dialog').addEventListener('close',()=>viewer.dispose(),{once:true})
    }
    viewer.resize()
    viewer.update(next.view,next.model,{preview:true,dims:false,open:false,aperture:0})
    viewer.select(new Set(previewUnits.flatMap(u=>frontFaces(u).filter(o=>selected(u,o)).map(o=>world(u,o)))))
  }
  function draw(){
    const visible=editableParams(s).filter(([key])=>!['x','y','start','angle','side'].includes(key))
    const fields=positionOnly?'':visible.map(([key,[label,,v,max]])=>max===undefined?pick(key,label,s[key],Object.entries(v)):num(key,label,s[key])).join('')
    const sets=[['doors','Tutte le ante'],['lower','Ante basse'],['upper','Ante alte'],['tall','Ante a tutta altezza'],['drawers','Cassetti'],['all','Tutti i frontali']]
    if(multi)sets.unshift(['module','Modulo '+current.id])
    if(current.q.bays.length>1)sets.unshift(['bay','Vano '+(bay+1)+(multi?' · '+current.id:'')])
    if(placement){
      const groups=[...all].map(([id,e])=>['group-'+id,(id===placement.batch?'Gruppo attuale ':'Gruppo ')+id+' · '+new Set([...placement.keys,...e.keys]).size+' frontali'])
      sets.unshift(['source',placement.keys.length>1?'Solo questa coppia':'Solo '+[current.id,placement.source].filter(Boolean).join(' · ')],...groups)
    }
    const copy=byCenter(s)&&(placement||edit)?pick('copy','Copia',positionOnly?'position':'full',[
      ['full','Maniglia e posizione'],['position','Solo posizione']]):''
    const variant=positionOnly?
      notice('Le maniglie con centro X/Y mantengono forma, dimensioni e fissaggi. Sui frontali senza presa verrà aggiunta la variante “'+types[s.id].name+'”.'):
      pick('variant','Maniglia o presa',s.original?'original':s.id,s.original?[['original',types[s.id].name+' · profilo di base'],...variants]:variants)
    const html='<div class="hp-grid"><div class="hp-fields">'+
      (!placement&&all.size?pick('batch','Gruppi salvati',edit,[[0,'Nuovo gruppo'],...[...all].map(([id,e])=>[id,'Gruppo '+id+' · '+(e.mixed?'Maniglie diverse':types[e.s.id].name)+' · '+e.keys.size])]):'')+
      grid(pick('scope','Applica a',scope,[...sets,['custom','Selezione manuale']])+num('split','Quota di separazione',a.split),2)+
      (copy&&!positionOnly?grid(copy+variant,2):copy+variant)+
      (s.original&&['bar','knob','edge'].includes(s.original)?notice('Ingombro indicativo. Fissaggi da verificare sulla dima della maniglia.'): '')+options(s,a)+(a.vertical==='auto'&&units.some(u=>frontFaces(u).some(o=>keys.has(faceKey(u,o))&&spansLevel(o,u.y,a.split)))?notice(('y' in s||'start' in s&&['left','right'].includes(s.side))?'Sulle ante a tutta altezza il centro segue la quota di separazione da terra.':'Sulle ante a tutta altezza scegli il bordo più comodo per la presa.'): '')+grid(fields,2)+'</div>'+
      '<div class="hp-preview"><div class="ix-row"><b data-total></b>'+button('clear','Deseleziona','link')+'</div>'+
      '<div class="ix-row hp-views">'+button('plan','Prospetto','outline','aria-pressed="'+!show3D+'"')+button('space','3D','outline','aria-pressed="'+show3D+'"')+
      (show3D?button('front','Vista frontale','link'):'')+'</div>'+
      (show3D?'<p>Trascina la presa su un frontale selezionato. Clicca su un’anta per aggiungerla o toglierla. Esc annulla il trascinamento.</p>':
        '<p>'+(placement?'Per estendere la posizione usa “Applica a” o seleziona altre ante. ':'In 3D puoi trascinare la presa. ')+'Il colore azzurro indica i frontali selezionati, la linea blu le cerniere.</p>')+
      '<div class="hp-doors"></div><div data-result aria-live="polite"></div></div></div>'+
      bar(button('remove','Ripristina presa generale','link')+button('cancel','Annulla')+applyButton('Applica al gruppo'))
    const form=toolDialog(api,'Posiziona maniglie e prese','ixHandleGroups',html,(cmd,el)=>{
      if(cmd==='cancel')return api.close()
      if(cmd==='space'||cmd==='plan'){show3D=cmd==='space';draw();return}
      if(cmd==='front')return viewer?.fit('front')
      if(cmd==='save'||cmd==='remove'){
        if(!Number.isFinite(a.split)||a.split<0||a.split>12000)throw Error('Verifica la quota di separazione.')
        const updated=calculate(cmd==='remove')
        if(cmd==='remove'&&!updated.some(u=>u.before))throw Error('I frontali selezionati usano già la presa generale.')
        save(updated);api.close();return
      }
      if(cmd==='face'||cmd==='clear'||cmd==='module'){
        if(cmd==='clear')keys.clear()
        if(cmd==='face'){
          const key=el.dataset.face
          if(keys.has(key))keys.delete(key);else keys.add(key)
        }
        if(cmd==='module'){
          const u=units.find(u=>u.index===+el.dataset.module)
          const ids=frontFaces(u).map(o=>faceKey(u,o)),remove=ids.every(id=>keys.has(id))
          for(const id of ids)if(remove)keys.delete(id);else keys.add(id)
        }
        scope='custom';form.elements.scope.value=scope;render()
        if(el.dataset.face)form.querySelector('[data-face="'+el.dataset.face+'"]')?.focus({preventScroll:true})
        return
      }
      if(cmd!=='change')return
      const k=el.name,v=read(el)
      if(k==='batch'){
        loadBatch(+v)
        if(!edit){
          scope=multi?'module':'doors';keys=groupKeys(units,scope,a.split,active,bay)
          if(!keys.size){scope=multi?'doors':'drawers';keys=groupKeys(units,scope,a.split,active,bay)}
        }
        draw();return
      }
      if(k==='copy'){positionOnly=v==='position';draw();return}
      if(k==='scope')scope=v
      else if(k==='variant'){
        if(v==='original')return
        s=initialDetail(v,'')
        if(!a.dx)a.dx=anchors().dx
        if(!a.dy)a.dy=anchors().dy
        if(['rod','bridge','hook'].includes(v))a.dy=Math.max(a.dy,90)
        if((isCorner(s)||atEdge(s))&&['level','center'].includes(a.vertical))a.vertical='auto'
        if(isCorner(s)&&a.horizontal==='center')a.horizontal='free'
        draw();return
      }else if(k==='edge'){
        s.side=v==='side'?'right':'top'
        if(a.horizontal==='center')a.horizontal='free'
        if(['level','center'].includes(a.vertical))a.vertical='auto'
        if(!a.dx)a.dx=anchors().dx
        if(!a.dy)a.dy=Math.max(anchors().dy,(s.length||0)/2)
        draw();return
      }else if(k in a){
        a[k]=v
        if(k==='vertical'||k==='horizontal'){draw();return}
      }else s[k]=v
      if((k==='scope'||k==='split')&&scope!=='custom')keys=selectScope()
      render()
    },{cls:'ix-wide',liveNumbers:true})
    const area=form.querySelector('.hp-doors')
    area.onkeydown=e=>{
      if(!['Enter',' '].includes(e.key)||!e.target.dataset.face)return
      e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))
    }
    function render(){
      const message=form.querySelector('[data-result]')
      let updated=[]
      try{
        updated=calculate(false)
        const n=updated.reduce((x,v)=>x+v.before,0)
        const lines=updated.flatMap(u=>u.added.map(d=>{
          const coords=d.angle?({tl:'alto sx',tr:'alto dx',bl:'basso sx',br:'basso dx'})[d.angle]:
            d.side?({top:'sopra',bottom:'sotto',left:'sinistra',right:'destra'})[d.side]+(d.start?' · '+fmt(d.start):''):
            ('shift' in d?'ΔX '+fmt(d.shift):'X '+fmt(d.x))+' · Y '+fmt(d.y)
          return (u.id?u.id+' · ':'')+d.target.replace('|',' + ')+'   '+coords
        }))
        const near=updated.flatMap(u=>u.model.parts.filter(o=>keys.has(faceKey(u,o))&&(o.recessNote||o.operations?.some(op=>op.group===0&&op.note.includes('entro 35 mm')))).map(o=>[u.id,o.id].filter(Boolean).join(' · ')))
        const sample=updated.flatMap(u=>frontFaces(u).filter(o=>keys.has(faceKey(u,o))))[0]
        message.innerHTML=(positionOnly?'':gripGuide(sample))+(n?notice((positionOnly?'Prese locali da spostare · ':'Prese locali da sostituire · ')+n):'')+
          (near.length?notice('Controlla lo spazio per le dita entro 35 mm dietro la presa · '+near.join(', '),true):'')+
          '<details class="hp-coords"><summary>Quote sul pezzo · mm da sinistra e dal basso</summary>'+lines.map(v=>'<p>'+esc(v)+'</p>').join('')+'</details>'
      }catch(e){message.innerHTML=notice(e.message,true)}
      if(show3D){
        try{render3D(area,updated)}
        catch(e){message.innerHTML=notice(e.message,true);area.replaceChildren()}
      }else{
        const scroll=area.scrollTop
        area.innerHTML=frontView(units.map(u=>updated.find(v=>v.index===u.index)||u),keys,a.split)
        area.scrollTop=scroll
      }
      form.querySelector('button[type=submit]').textContent=keys.size>1?'Applica a '+keys.size+' frontali':'Applica'
      form.querySelector('[data-total]').textContent='Frontali selezionati · '+keys.size
    }
    render()
  }
  draw()
}
