import {jointChoices,canDefer,chooseFastener} from './giunti-locali.js'
import {plinthDefaults,plinthDimensions} from './rinforzi.js'

// Raggruppa solo richieste automatiche con la stessa causa e geometria.
// Sponde esterne e montanti comuni svolgono lo stesso ruolo per le traverse.
export function similarJoints(model,items,active){
  if(!canDefer(active)||active.custom||active.inherited||!active.problem.diagnosis)return [active]
  const role=new Map(model.parts.map(o=>[o.id,o.role]))
  function signature(q){
    const d=q.problem.diagnosis,a=role.get(q.edge),b=role.get(q.face)
    return [a,a==='base'&&b==='divider'?'side':b,q.c.axis,q.c.run,q.c.length,q.edgeT,q.faceT,
      q.problem.key,q.problem.system,d.label,d.actual,d.required,q.domino?.label].join('|')
  }
  const key=signature(active)
  return items.filter(q=>canDefer(q)&&!q.custom&&!q.inherited&&q.problem.diagnosis&&signature(q)===key)
}

// Una proposta riguarda le traverse di basi intere. Non sostituire scelte
// esplicite, quote locali o un fissaggio di testa già collocato.
export function proposeBottomJoints(ctx,preview,kind='glued'){
  const {file,model,units}=ctx,items=jointChoices(file,model)
  const rows=[]
  for(const [index,u] of units.entries()){
    const {q}=u
    if(!q.floorSides||!q.base||q.method!=='domino'||q.baseDomino===false||q.plinth?.floorJoint==='bottom'||q.builtin)continue
    const prefix=u.id?u.id+'-':'',ids=(q.plinth?.rails===1?['Z1']:['Z1','Z2']).map(id=>prefix+id)
    const points=items.filter(o=>ids.includes(o.edge))
    if(points.length!==2*ids.length||points.some(o=>o.custom||o.inherited||o.kits.length||
        !['Lunghezza del contatto','Distanza fra le sedi'].includes(o.problem?.diagnosis?.label)))continue
    rows.push({index,prefix,ids,points})
  }
  if(!rows.length)return
  const next=structuredClone(file),changes=[]
  const project=i=>next.modules?next.modules[i].q:next
  for(const row of rows){
    const q=project(row.index)
    ;(q.plinth??=plinthDefaults()).floorJoint='bottom'
  }
  let trial=preview(next)
  for(const row of rows){
    const m=trial.units[row.index].model
    if(!m.rearSuggestion||!m.groove)continue
    const q=project(row.index),z=q.plinth,from=plinthDimensions(q).rear
    // Lascia libera l'intera bocca della cava, inclusa la luce impostata.
    const to=Math.max(m.rearSuggestion,Math.ceil(m.groove.offset+m.groove.width+m.groove.relief))
    if(!Number.isFinite(to)||to<=from)continue
    z[z.mode==='flush'?'flushRear':'rear']=to
    changes.push({id:row.prefix+'Z2',from,to})
  }
  if(changes.length)trial=preview(next)
  const points=rows.flatMap(r=>r.points),ids=rows.flatMap(r=>r.ids)
  // La geometria determina il nuovo contatto. Il tipo resta una scelta
  // esplicita per quel giunto, con gli stessi controlli del selettore 3D.
  const targets=jointChoices(trial.file,trial.model).filter(o=>ids.includes(o.edge)&&o.face.endsWith('B1'))
  if(targets.length!==ids.length||targets.some(q=>q.custom||q.inherited))
    throw Error('Verifica i fissaggi e gli schemi locali sotto i fondi.')
  const base={changes,targets,count:points.length,refs:points.map(o=>o.ref),next}
  return selectBottomKind(ctx,preview,base,kind)
}
export function selectBottomKind(ctx,preview,base,kind){
  const {model}=ctx,{targets,next,refs}=base
  let file=next
  for(const q of targets)file=chooseFastener(file,q,kind)
  const trial=preview(file)
  const problem=trial.conflicts?.[0]||trial.layout?.unplaced?.[0]||trial.model.issues[0]||
    trial.model.hardwareIssues[0]||trial.model.fitIssues?.[0]||trial.model.detailIssue
  if(problem)throw Error('Fissaggio al fondo da verificare. '+problem)
  const remaining=trial.model.connectors?.missing||[]
  const newIssue=remaining.find(o=>!model.connectors.missing.some(v=>v.ref===o.ref&&v.key===o.key&&v.reason===o.reason))
  if(newIssue)throw Error(newIssue.reason)
  const rails=jointChoices(trial.file,trial.model).filter(o=>targets.some(q=>q.ref===o.ref)&&o.domino?.count&&
    (kind==='glued'?o.glued:o.kit?.key===kind))
  if(rails.length!==targets.length||remaining.some(o=>refs.includes(o.ref)))
    throw Error('Non tutte le traverse hanno sedi valide sotto il fondo.')
  return {...trial,base,kind,changes:base.changes,rails,count:base.count,refs,pegs:rails.reduce((n,q)=>n+q.domino.count,0)}
}
