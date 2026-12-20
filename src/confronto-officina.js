import {locations,sawModes} from './parco.js'
import {modulesOf,applyBench} from './dotazioni.js'
import {switchDomino} from './domino.js'
import {production,machineNames} from './processo.js'
import {materialBalance} from './assistente.js'
import {fmt,round} from './misure.js'
import {chf} from './shop-dati.js'

export const headers=['Dotazione','Fogli','Lordo m²','Scarto m²','Recupero m²','Cambi','Regolazioni','Minuti','Manodopera','Verifiche']
export const incompletePlan=(ctx,plan)=>Boolean(ctx.layout.unplaced.length||plan.ops.some(o=>o.tool==='pending')||ctx.model.issues.length||ctx.model.hardwareIssues.length)
export function benchResult(ctx,report,name){
  const plan=report.current
  const balance=materialBalance(ctx.layout,ctx.stock,ctx.units[0].q.estimate.offcut)
  const issues=new Set(report.warn)
  const groups=new Map()
  for(const op of plan.ops)for(const note of op.notes)groups.set(note,(groups.get(note)||0)+1)
  for(const [note,n] of groups)issues.add(n+' × '+note)
  if(ctx.file.process?.mitre&&(!report.mitreReport.assigned||report.mitreReport.candidates>report.mitreReport.assigned))issues.add(report.mitreReport.message)
  if(ctx.stock.saw==='mixed'&&!plan.ops.some(o=>['csc','dewalt'].includes(o.tool)))issues.add('Nessun passaggio al banco. Controlla corsa trasversale, sezione, guida, solco e precedenza della troncatrice.')
  const impossible=incompletePlan(ctx,plan)
  const label=impossible?'Incompleto':issues.size?String(issues.size):'—'
  const load=plan.machines.map(m=>machineNames[m.tool]+' × '+m.items).join(' · ')
  return {name,load,issues:[...issues],row:[name,ctx.layout.sheets.length,...[balance.gross,balance.waste,balance.recoverable].map(n=>fmt(round(n))),
    plan.changes,plan.settings,impossible?'—':fmt(plan.minutes),impossible?'—':chf(plan.cost),label]}
}
// Ricalcolo del piano su copie indipendenti. Nessuna scelta viene applicata
// durante il confronto, nemmeno quando varia il solco o la famiglia DOMINO.
export function compareFleet(file,preview,ctx,report){
  const current=modulesOf(file)[0]
  const rows=[benchResult(ctx,report,'In uso · '+sawModes[current.stock.saw])]
  const add=(name,mutate)=>{
    try{
      const copy=structuredClone(file)
      mutate(copy)
      const trial=preview(copy)
      rows.push(benchResult(trial,production(trial),name))
    }catch(error){
      rows.push({name,load:'',issues:[error.message],row:[name,...Array(8).fill('—'),'Incompatibile']})
    }
  }
  for(const [id,name] of Object.entries(locations))if(file.benches?.[id])add(name,copy=>applyBench(copy,file.benches[id]))
  for(const [mode,name] of Object.entries(sawModes)){
    if(mode===current.stock.saw)continue
    add(name,copy=>{for(const p of modulesOf(copy))p.stock.saw=mode})
  }
  for(const [key,name] of [['mitre','KS 120'],['ks60','KS 60']]){
    if(file.process.mitre&&file.fleet.ks===key&&file.fleet[key])continue
    add('Con '+name,copy=>{copy.fleet.ks=key;copy.fleet[key]=true;copy.process.mitre=true})
  }
  if(file.process.mitre)add('Senza troncatrice',copy=>{copy.process.mitre=false})
  if(ctx.model.joints.length||current.method==='domino'){
    const xl=current.domino.machine!=='xl'
    add(xl?'Con DF 700 XL':'Con DF 500',copy=>{
      copy.fleet[xl?'xl':'domino']=true
      for(const p of modulesOf(copy))switchDomino(p.domino,xl?'xl':'domino')
    })
  }
  return rows
}

