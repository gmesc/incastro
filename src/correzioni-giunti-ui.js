import {canDefer,deferJoints} from './giunti-locali.js'
import {proposeBottomJoints,similarJoints,selectBottomKind} from './correzioni-giunti.js'
import {evidenceText} from './avvisi-giunti.js'
import {button,join,pick,row} from './strumenti-ui.js'
import {fmt} from './misure.js'
import {esc} from './shop-dati.js'

const code=q=>q.edge+' ↔ '+q.face
const title=s=>'<h3>'+esc(s)+'</h3>'
const line=s=>'<p>'+esc(s)+'</p>'
const cancel=()=>button('cancel-repair','Annulla')
const actions=label=>row(cancel()+button('apply-repair',label,'primary'))
const details=list=>'<details><summary>Elenco dei giunti</summary>'+join(list,q=>line(code(q)))+'</details>'

// Sezione quotata sul primo innesto della proposta, non una dima da stampare.
function section(trial){
  const q=trial.rails[0],j=trial.model.joints[q.domino.joint],kit=q.kit
  const {edgeDepth,faceDepth,d}=kit?{edgeDepth:kit.holes[0].depth,faceDepth:kit.holes.at(-1).depth,d:kit.holes[0].d}:j.profile
  const h=trial.model.parts.find(o=>o.id===q.edge).size[1],s=102/(h+q.faceT)
  const y=10+q.faceT*s,end=y+edgeDepth*s,top=y-faceDepth*s
  return '<svg viewBox="0 0 276 126" role="img" aria-label="'+esc(code(q)+' · '+fmt(faceDepth)+' mm nel fondo, '+fmt(edgeDepth)+' mm nella traversa')+'">'+
    '<g fill="#e1c096" stroke="#835d35"><rect x="14" y="'+y+'" width="'+q.edgeT*s+'" height="'+h*s+'"/><rect x="14" y="10" width="115" height="'+q.faceT*s+'" fill="#f3dfc5"/></g>'+
    '<rect x="'+(14+(q.edgeT-d)*s/2)+'" y="'+top+'" width="'+d*s+'" height="'+(end-top)+'" rx="3" fill="#087db9" stroke="#024f7c"/>'+
    '<path d="M'+(14+q.edgeT*s/2)+' '+top+'H141M'+(14+q.edgeT*s/2)+' '+end+'H141" stroke="#075882" stroke-dasharray="3 2"/>'+
    '<g fill="#113448" font-size="12" font-weight="600"><text x="146" y="19">Fondo · '+fmt(q.faceT)+' mm</text><text x="146" y="36" fill="#006691">Sede '+fmt(faceDepth)+' mm</text>'+
    '<text x="146" y="90">Traversa · '+fmt(h)+' mm</text><text x="146" y="107" fill="#006691">Sede '+fmt(edgeDepth)+' mm</text></g></svg>'
}

const systems=[['glued','Tasselli in legno · incollati'],['kv','KV D8 · smontabili'],['cam34','Eccentrico e tirante'],['m6','M6 e barilotto']]
const chooseType=value=>pick('bottomKind','Tipo di giunto',value,systems)
function previewText(t){
  const sizes=[...new Set(t.rails.map(o=>o.domino.label))].join(' / ')
  return title(t.count+' contatti laterali → '+t.rails.length+' giunti sotto i fondi')+
    chooseType(t.kind)+section(t)+
    (t.kind==='glued'?line(t.pegs+' tasselli in legno da '+sizes+' mm. Prova a secco prima di incollare. Le traverse resteranno solidali ai fondi.'):
      line(t.rails.length+' connettori oltre a '+t.pegs+' tasselli in legno da '+sizes+' mm a secco. '+(t.kind==='kv'?
        'Legno residuo minimo sulla traversa dopo la fresata da '+fmt(t.rails[0].kit.holes[0].depth)+' mm · '+fmt(Math.min(...t.rails.map(o=>t.model.parts.find(v=>v.id===o.edge).size[1]-o.kit.holes[0].depth)))+' mm. Verifica battuta, accesso e tenuta su provino.':
        'Verifica l’accesso per serrare prima di lavorare.')))+
    join(t.changes,o=>line(o.id+' · rientro dal retro da '+fmt(o.from)+' a '+fmt(o.to)+' mm per liberare la cava della schiena.'))+
    line('Altezze, vani e coprizoccolo invariati.')+details(t.rails)+actions('Applica al modello')
}

export function repairPanel(form,preview,showTrial,commit){
  const panel=form.querySelector('[data-repair]'),side=panel.parentElement
  let ctx,items,active,trial,error,mode,similar
  function render(content='',state=''){
    mode=state
    panel.hidden=!content
    panel.innerHTML=content
    panel.dataset.repair=state
    form.classList.toggle('repair-preview',!!state)
    if(state){side.scrollTop=0;form.querySelector('.ix-stage').scrollIntoView({block:'nearest'})}
  }
  function select(context,list,q,changed){
    if(ctx!==context){ctx=context;trial=error=undefined}
    items=list
    active=q
    if(!q)return render()
    if(!q.problem){
      if(q.custom?.mode==='assembly')return render(title('Da fare in montaggio')+line(code(q))+
        line(q.custom.note||'Decidi e verifica il serraggio prima della chiusura.')+
        row(button('choose','Torna alla regola generale','outline','data-kind="auto"')+(changed?button('undo-repair','Annulla','link'):'')))
      if((q.dominoOnly||q.kit)&&q.domino&&ctx.model.parts.some(o=>o.id===q.edge&&o.bottomRail))
        return render(title(q.glued?'Traversa incollata al fondo':q.kit?'Traversa con connettore':'Traversa con tasselli in legno a secco')+line(code(q)+' · '+q.domino.count+(q.domino.count===1?' tassello':' tasselli')+' in legno da '+q.domino.label+' mm.'+(q.glued?' Prova a secco prima di incollare.':q.kit?' Verifica il serraggio del connettore '+q.kit.id+'.':' Definisci il serraggio.'))+
          row((changed?button('undo-repair','Annulla modifica'):'')+button('done','Fine','primary')))
      return render()
    }
    const rail=ctx.model.parts.some(o=>o.id===q.edge&&o.role==='base')
    if(rail&&trial===undefined){
      try{trial=proposeBottomJoints(ctx,preview)||null}catch(e){trial=null;error=e.message}
    }
    const bottom=trial?.refs.includes(q.ref)
    const reason=evidenceText(q.problem.diagnosis)||q.problem.detail||q.problem.reason
    const fix=bottom?line('Sposta i giunti delle traverse sotto i fondi senza cambiare l’altezza dello zoccolo.')+
      button('preview-base','Prova sui '+trial.count+' contatti','primary'):rail&&error?line(error):''
    render(title(bottom?'Traverse dello zoccolo':code(q))+
      (bottom?line((q.problem.system||'Contatto')+' · '+(q.problem.detail||reason)):line(reason))+fix+button('positions','Risolvi con quote e proposte',bottom?'':'primary')+(canDefer(q)?button('manual-repair','Gestisci in montaggio…'):'')+
      button('local','Vedi altre soluzioni per questo giunto','link'))
  }
  function handle(cmd,el){
    if(cmd==='preview-base'){
      render(previewText(trial),'bottom')
      showTrial(trial)
    }else if(cmd==='change'&&el.name==='bottomKind'&&mode==='bottom'){
      try{
        trial=selectBottomKind(ctx,preview,trial.base,el.value)
        render(previewText(trial),'bottom')
        showTrial(trial)
      }catch(e){
        render(title('Giunto incompatibile')+chooseType(el.value)+line(e.message)+line('Scegli un altro tipo di giunto. Il modello è invariato.')+cancel(),'bottom')
        showTrial()
      }
      form.elements.bottomKind.focus({preventScroll:true})
    }else if(cmd==='manual-repair'){
      similar=similarJoints(ctx.model,items,active)
      render(title('Serraggio da fare in montaggio')+
        (similar.length>1?pick('repairScope','Applica a','one',[['one','Solo '+code(active)],['all','Tutti i '+similar.length+' giunti simili']]):line(code(active)))+
        '<label>Nota per il montaggio (facoltativa)<input maxlength="160" name="repairNote" placeholder="Indica come fissare i pezzi" value="'+esc(active.custom?.note||'')+'"></label>'+
        line('Nessun connettore automatico su questi giunti. Le lavorazioni del legno previste restano. Troverai il promemoria nella guida e in distinta.')+
        (active.custom?line('Sostituisce la scelta già fatta su questo giunto.'):'')+
        (similar.length>1?details(similar):'')+actions('Conferma rinvio'),'manual')
      showTrial(null,[active])
    }else if(cmd==='change'&&mode==='manual'&&el.name==='repairScope'){
      showTrial(null,form.elements.repairScope.value==='all'?similar:[active])
    }else if(cmd==='cancel-repair'){
      render()
      showTrial()
      return false
    }else if(cmd==='apply-repair'&&mode){
      const chosen=form.elements.repairScope?.value==='all'?similar:[active]
      const file=mode==='bottom'?trial.file:deferJoints(ctx.file,chosen,form.elements.repairNote.value)
      if(mode==='manual'){
        const plan=preview(file).model.connectors
        if(!chosen.every(q=>plan.assembly?.some(o=>o.ref===q.ref))||
          plan.missing.some(q=>!ctx.model.connectors.missing.some(o=>o.ref===q.ref&&o.key===q.key&&o.n>=q.n)))
          throw Error('Il rinvio modifica altri connettori. Controlla prima lo schema dei giunti.')
      }
      const ref=mode==='bottom'?trial.rails[0].ref:active.ref
      commit(file,ref)
      side.scrollTop=0
    }else return !!mode&&!['iso','front','rear','more','less'].includes(cmd)
    return true
  }
  return {select,handle,get open(){return !!mode}}
}
