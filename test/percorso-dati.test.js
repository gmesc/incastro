// Scritture del percorso sulle composizioni: dati, riferimenti e appoggi.
import test from 'node:test'
import assert from 'node:assert/strict'
import {assemble,readKitchen,kitchenExample,shellOf} from '../src/cucina.js'
import {setHanging} from '../src/sospensioni.js'
import {patterns,makePattern} from '../src/modelli-modulari.js'
import {joinStructure} from '../src/struttura-comune.js'
import {editFile,arrangeModules,placeUnit,hangUnit} from '../src/percorso-composizione.js'
import {phases,aimOf,aimModes,hasBays} from '../src/percorso-unico.js'
import {newProject,design,tableProject,volumeProject} from '../src/mobile.js'
import {convertLayout} from '../src/scelta-mobile.js'
import {frontTargets,bayTarget} from '../src/frontali-composizione.js'
const open=file=>{const clean=readKitchen(structuredClone(file));return {file:clean,ctx:{...assemble(clean),file:clean}}}
const write=({file,ctx},i,key,value,extra={})=>readKitchen(editFile(structuredClone(file),i,key,value,{ctx,mode:'shell',...extra}))

test('Percorso · lo spessore cambia l’ingombro e non la cassa, se le misure sono della cassa',()=>{
  const s=open(kitchenExample()),d=shellOf(s.file.modules[0].q).d
  assert.equal(shellOf(write(s,0,'t',22).modules[0].q).d,d)
  assert.equal(write(s,0,'t',22,{mode:'outer'}).modules[0].q.d,s.file.modules[0].q.d)
})
test('Percorso · i moduli in appoggio seguono l’altezza nella stessa scrittura',()=>{
  const s=open(makePattern('gradini')),before=s.ctx.units
  const k=write(s,0,'shell.h',shellOf(s.file.modules[0].q).h+50),after=assemble(k)
  assert.deepEqual(after.conflicts,s.ctx.conflicts)
  assert.ok(after.units.some((u,i)=>u.y===before[i].y+50))
})
test('Percorso · con i pannelli in comune spessore e profondità valgono per tutte le casse',()=>{
  const joined=joinStructure(makePattern('madia')),s=open(joined.file||joined)
  const k=write(s,0,'shell.d',shellOf(s.file.modules[0].q).d+50)
  assert.equal(new Set(k.modules.map(a=>shellOf(a.q).d)).size,1)
  assert.doesNotThrow(()=>assemble(k))
})
test('Percorso · riordino e rimozione aggiornano vena e serraggi locali',()=>{
  const file=kitchenExample();for(const [i,a] of file.modules.entries())a.joinId=i+1
  file.matching={ids:['M01-A1.1','M02-A1.1']};file.fastenerOverrides={'U1-F1|U1-B1':'x','U2-F1|U2-B1':'y'}
  const moved=structuredClone(file);arrangeModules(moved,0,'moveModule',1)
  assert.deepEqual(moved.matching.ids,['M02-A1.1','M01-A1.1'])
  const cut=structuredClone(file);arrangeModules(cut,0,'removeModule',0)
  assert.deepEqual(cut.matching.ids,['M01-A1.1']);assert.deepEqual(Object.keys(cut.fastenerOverrides),['U2-F1|U2-B1'])
})
test('Percorso · una base spostata sotto il piano annulla la verifica della dima',()=>{
  const file=makePattern('atlante');for(const t of file.tops)for(const c of t.cuts)c.checked=true
  const s=open(file);for(const t of s.file.tops)for(const c of t.cuts)c.checked=true
  assert.ok(write(s,0,'shell.w',s.file.modules[0].q.w+50).tops[0].cuts.every(c=>!c.checked))
})

const xs=(k,skip)=>assemble(k).units.filter(u=>u.index!==skip).map(u=>[u.index,u.x])
const joinedOf=id=>{const r=joinStructure(makePattern(id));return open(r.file||r)}
const ids=patterns.map(p=>p.id)
test('Percorso · un modulo che cambia fila non sposta gli altri, in nessun modello',()=>{
  let done=0
  for(const k of [kitchenExample(),...ids.map(id=>makePattern(id))]){
    const s=open(k)
    if(s.file.sharedPanels||s.file.island)continue
    for(const [i,a] of s.file.modules.entries()){
      const tries=[]
      if(!a.q.builtin&&!a.q.family&&!a.q.base&&!s.ctx.units[i].wall){
        if(i)tries.push(()=>placeUnit(s.file,i,'stack',s.ctx))
        tries.push(()=>readKitchen(hangUnit(structuredClone(s.file),i,e=>setHanging(e.q,'mode','cleat'))))
      }
      if(!s.ctx.units[i].wall)tries.push(()=>write(s,i,'module.type','wall'))
      for(const run of tries){
        let next
        try{next=run()}catch(e){assert.match(e.message,/M\d\d|modul|cassa|schiena|scanalatura|Serve|coprizoccolo/i);continue}
        if(next.island)continue
        assert.deepEqual(xs(next,i),xs(s.file,i));done++
      }
    }
  }
  assert.ok(done>10,'prove riuscite '+done)
})
test('Percorso · nicchia unita: altezza, spessore, larghezza e materiale si cambiano da ogni modulo',()=>{
  const s=joinedOf('nicchia'),n=s.file.modules.length
  for(let i=0;i<n;i++){
    for(const t of [19,20,22])assert.equal(new Set(write(s,i,'t',t).modules.map(a=>a.q.t)).size,1)
    for(const w of [10,-10]){const k=write(s,i,'shell.w',s.file.modules[i].q.w+w);assert.equal(k.modules[i].q.w,s.file.modules[i].q.w+w);assert.deepEqual(assemble(k).conflicts,[])}
    for(const mat of ['rovere','noce','bianco','mdf'])assert.doesNotThrow(()=>assemble(write(s,i,'mat',mat)))
    assert.doesNotThrow(()=>assemble(write(s,i,'grain',false)))
    if(s.file.modules[i].q.base)for(const b of [70,90])assert.doesNotThrow(()=>assemble(write(s,i,'base',b)))
  }
})
test('Percorso · il piano si scollega anche con i pannelli in comune',()=>{
  for(const id of ['tavola','bar']){const s=joinedOf(id),k=write(s,0,'linkTop',false);assert.ok(!k.island);assert.doesNotThrow(()=>assemble(k))}
})

// Modo di puntamento: che cosa risponde al clic sul modello, per fase e sezione.
const single=q=>({q,m:design(q),combined:false})
const combinedState=(file,index=0)=>{const ctx={...assemble(readKitchen(structuredClone(file)))};return {q:ctx.units[index].q,m:ctx.units[index].model,combined:true,ctx}}
const modeOf=(...a)=>aimOf(...a).mode
const makeRows=()=>convertLayout(newProject(),true)
test('Puntamento · ogni fase e sezione del mobile singolo ha il modo della tabella',()=>{
  const s=single(newProject())
  const table={tipo:['misure',''],ingombro:['misure',''],scocca:['misure',''],interni:['vani','interni'],frontali:['vani',''],giunti:['giunti',''],verifica:['vista','']}
  const own={handles:['vani','maniglie'],accessori:['giunti','accessori'],colore:['colore',''],colori:['colore','']}
  for(const p of phases){
    assert.deepEqual(aimOf(p.id,[],'',s),{mode:table[p.id][0],keep:table[p.id][1]},p.id)
    for(const o of p.steps){
      const [mode,keep]=own[o.id]||table[p.id]
      assert.deepEqual(aimOf(p.id,[o.id],o.id,s),{mode,keep},p.id+'/'+o.id)
    }
  }
})
test('Puntamento · in composizione la Tipologia sceglie il modulo, il resto segue la tabella',()=>{
  const s=combinedState(kitchenExample())
  assert.deepEqual(Object.fromEntries(phases.map(p=>[p.id,modeOf(p.id,[],'',s)])),
    {tipo:'vista',ingombro:'misure',scocca:'misure',interni:'vani',frontali:'vani',giunti:'giunti',verifica:'vista'})
  for(const id of ['moduli','unione','tipoModulo'])assert.equal(modeOf('tipo',[id],id,s),'vista',id)
  for(const id of ['tops','cutouts','cover'])assert.equal(modeOf('scocca',[id],id,s),'misure',id)
  assert.deepEqual(aimOf('frontali',['fronte','handles'],'handles',s),{mode:'vani',keep:'maniglie'})
})
test('Puntamento · con più sezioni aperte vale l’ultima usata; senza, il modo della fase',()=>{
  const s=single(newProject())
  assert.equal(aimOf('frontali',['faces','handles'],'handles',s).keep,'maniglie')
  assert.equal(aimOf('frontali',['faces','handles'],'faces',s).keep,'')
  // Una sezione ripiegata non decide più, anche se è stata l’ultima.
  assert.equal(aimOf('frontali',['faces'],'handles',s).keep,'')
  assert.equal(aimOf('giunti',new Set(['joints','accessori']),'accessori',s).keep,'accessori')
  assert.equal(aimOf('giunti',new Set(['joints','accessori']),'joints',s).keep,'')
  assert.deepEqual(aimOf('nessuna',[],'',s),{mode:'misure',keep:''})
})
test('Puntamento · i modi dichiarati sono fra i cinque ammessi',()=>{
  assert.deepEqual(aimModes,['misure','vani','giunti','colore','vista'])
  const s=single(newProject()),k=combinedState(kitchenExample())
  for(const p of phases){
    for(const state of [s,k])assert.ok(aimModes.includes(typeof p.aim==='function'?p.aim(state):p.aim),p.id)
    for(const o of p.steps)if('aim' in o){
      assert.ok(aimModes.includes(o.aim),o.id)
      assert.ok(['','interni','maniglie','accessori'].includes(o.keep),o.id)
    }
  }
  // Il colore lo chiede solo «Colore e finitura», sul mobile singolo e nella composizione.
  assert.deepEqual(phases.flatMap(p=>[...(p.aim==='colore'?[p.id]:[]),...p.steps.filter(o=>o.aim==='colore').map(o=>p.id+'/'+o.id)]),['scocca/colore','scocca/colori'])
})
test('Puntamento · senza vani il clic torna alle misure: famiglie, incassi, sole scorrevoli',()=>{
  for(const q of [tableProject(newProject()),volumeProject(newProject())]){
    const s=single(q)
    assert.equal(hasBays(s),false,q.family)
    for(const id of ['interni','frontali'])assert.deepEqual(aimOf(id,[],'',s),{mode:'misure',keep:''},q.family+' '+id)
  }
  const oven={q:{...newProject(),builtin:{kind:'oven'}},m:design(newProject()),combined:false}
  assert.deepEqual(aimOf('frontali',['handles'],'handles',oven),{mode:'misure',keep:''})
  // Mobile a ripiani passanti: i vani ci sono, fila per fila.
  const rows=single(makeRows())
  assert.ok(rows.q.rows&&hasBays(rows));assert.equal(modeOf('interni',['bands'],'bands',rows),'vani')
  // In composizione basta un modulo con frontali per spazio, anche se quello attivo è un incasso.
  const k=combinedState(kitchenExample()),units=k.ctx.units
  const mixed={...k,q:{...units[0].q,builtin:{kind:'oven'}},ctx:{units:[{...units[0],q:{...units[0].q,builtin:{kind:'oven'}}},units[1]]}}
  assert.equal(modeOf('frontali',[],'',mixed),'vani')
  const sliding={...k,ctx:{units:units.map(u=>({...u,q:{...u.q,sliding:{count:2}}}))}}
  assert.equal(modeOf('frontali',[],'',sliding),'misure')
  const rear={...k,ctx:{units:units.map(u=>({...u,side:'rear'}))}}
  assert.equal(modeOf('interni',[],'',rear),'misure')
})
test('Puntamento · il vano intero unisce i suoi spazi, per gli Interni',()=>{
  const {ctx}=combinedState(kitchenExample()),targets=frontTargets(ctx)
  const {module,bay}=targets.find(t=>targets.filter(o=>o.module===t.module&&o.bay===t.bay).length>1)||targets[0]
  const spaces=targets.filter(t=>t.module===module&&t.bay===bay),whole=bayTarget(targets,module,bay)
  assert.equal(whole.y,Math.min(...spaces.map(t=>t.y)))
  assert.equal(whole.y+whole.h,Math.max(...spaces.map(t=>t.y+t.h)))
  assert.deepEqual([whole.x,whole.w,whole.z,whole.module,whole.bay],[spaces[0].x,spaces[0].w,spaces[0].z,module,bay])
  assert.equal(bayTarget(targets,99,0),undefined)
})
