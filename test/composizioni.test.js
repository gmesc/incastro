import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {makePattern,patterns} from '../src/modelli-modulari.js'
import {readKitchen,assemble,newKitchen,kitchenExample,isWall,batchDrawings,kitchenRows,configure} from '../src/cucina.js'
import {defaultCover,resizeLinked,seatExtension} from '../src/composizione.js'
import {plinthDefaults} from '../src/rinforzi.js'
import {design,readProject,widthsOf} from '../src/mobile.js'
import {sectionFrame,sectionMarks,sliceModel,onCap} from '../src/viste.js'
import {recessCenter} from '../src/sezione-prese.js'
import {simulate} from '../src/collisioni.js'
import {motions} from '../src/ferramenta3d.js'
import {assemblyGuide} from '../src/percorso.js'
import {fuseModules,neighbours} from '../src/fusione.js'
import {setRecess,recessDefaults,recessTypes,toolsOf,cutProfile,gripCells} from '../src/prese.js'
import {slidingGaps} from '../src/scorrevoli.js'
import {pageSVG} from '../src/tavole.js'
import {gripStrips,stripSVG,standaloneStrips} from '../src/riscontri.js'
import {previewContext} from '../src/strumenti.js'
import {evaluate} from '../src/assistente.js'
import {production,processRows} from '../src/processo.js'
import {incompletePlan} from '../src/confronto-officina.js'
import {lipSpace} from '../src/gola.js'
import {allPockets} from '../src/ferramenta.js'
import {machinedGeometry} from '../src/incastri.js'
import {exportOBJ} from '../src/scambio.js'
import {planView,axon} from '../src/viste-composizione.js'

const load=file=>readKitchen(JSON.parse(JSON.stringify(file)))
const get=(m,id)=>m.parts.find(o=>o.id===id)
const end=(o,j)=>o.xyz[j]+o.size[j]
const sorted=arr=>[...arr].sort()
const close=(a,b,eps=.0011)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)
function verify(file){
  const r=assemble(file),m=r.model
  assert.deepEqual([...r.conflicts,...m.issues,...m.fitIssues,...m.hardwareIssues,...r.layout.unplaced],[])
  for(const part of m.parts){
    assert.ok(part.xyz.every(Number.isFinite)&&part.size.every(v=>Number.isFinite(v)&&v>0),part.id)
    assert.deepEqual(sorted([part.a,part.b,part.t]),sorted(part.size),part.id)
  }
  return r
}

test('Composizioni · i progetti precedenti restano senza rivestimenti e piani impliciti',()=>{
  for(const f of [newKitchen(),kitchenExample()]){
    const a=load(f)
    const r=assemble(a)
    assert.equal(a.island,undefined)
    assert.equal(a.cover,undefined)
    assert.equal(r.levels.length+r.covers.length,0)
    assert.equal(r.seats,undefined)
    assert.deepEqual(a,load(a))
  }
})
for(const {name,id} of patterns)test('Composizioni · '+name+' · salvataggio, posa, apertura, taglio e tavole',()=>{
  const file=makePattern(id),copy=load(file)
  assert.deepEqual(file,copy)
  const r=verify(copy),m=r.model,ids=sorted(m.parts.map(o=>o.id))
  assert.equal(new Set(ids).size,ids.length)
  assert.deepEqual(sorted(r.layout.sheets.flatMap(s=>s.items.map(o=>o.id))),ids)
  const pages=batchDrawings(r),steps=assemblyGuide({...r,file:copy,combined:true}),[header,...rows]=kitchenRows(r)
  assert.deepEqual(sorted(new Set(pages.map(a=>a.piece.id))),ids)
  assert.deepEqual(sorted(pages.filter(a=>a.grip).map(a=>a.piece.id)),sorted(m.parts.filter(o=>o.recess).map(o=>o.id)))
  assert.deepEqual(sorted(steps.flatMap(s=>s.ids)),ids)
  assert.deepEqual(sorted(rows.map(a=>a[0])),ids)
  assert.ok(rows.every(row=>row.length===header.length))
  for(const individual of [true,false])assert.deepEqual(simulate(m,{individual,steps:120}).hits,[])
  assert.doesNotMatch(planView(r)+planView(r,true)+axon(r)+axon(r,true),/NaN|undefined|Infinity/)
  assert.deepEqual(load(copy),file)
})

test('Fusione · interi, luci, posizione divisori, venatura e fianchi nel modulo risultante',()=>{
  const f=makePattern('madia'),initial=load(f)
  assert.deepEqual(neighbours(f,1),[0,2])
  const pair=fuseModules(f,1,0),full=fuseModules(pair.file,0,1)
  assert.deepEqual(initial,f)
  assert.equal(full.file.modules.length,1)
  assert.equal(full.unit.q.w,1600)
  assert.deepEqual(widthsOf(full.unit.q),[543,442,543])
  assert.equal(full.unit.q.supports.mode,'dividers')
  const m=full.unit.model
  assert.equal(m.parts.filter(o=>o.role==='side').length,2)
  assert.deepEqual([get(m,'D1').xyz[0],get(m,'D2').xyz[0]],[561,1021])
  for(const k of ['A1.1','A3.1'])assert.equal(get(m,k).tint,'#35675f')
  assert.equal(full.result.covers[0].a,assemble(f).covers[0].a)
  assert.ok(full.result.model.parts.length<assemble(f).model.parts.length)
  verify(load(full.file))
})
test('Fusione · ordine dei vani invertito sul retro e contiguità effettiva',()=>{
  const f=makePattern('bifronte')
  f.modules[3].q.finishes['CF1.1'].tint='#123456'
  const a=fuseModules(f,3,4)
  assert.equal(a.unit.q.finishes['CF2.1'].tint,'#123456')
  assert.equal(a.result.worktops[0].a,1840)
  assert.deepEqual(a.result.conflicts,[])
  assert.throws(()=>fuseModules(f,2,3),/stessa fila/)
  f.modules[4].space=1
  assert.throws(()=>fuseModules(f,3,4),/contatto/)
  assert.throws(()=>fuseModules(makePattern('scorrevole'),0,1),/piste/)
  assert.throws(()=>fuseModules(makePattern('atlante'),2,3),/incassi/)
})
test('Isola · due file, due dime, quattro lati di rivestimento e verifica piede dichiarato',()=>{
  const f=makePattern('atlante'),r=verify(f)
  assert.deepEqual([r.view.w,r.view.h,r.view.d],[2200,876,1000])
  assert.deepEqual(r.worktops[0].size,[2200,36,1000])
  assert.deepEqual(r.worktops[0].cutouts.map(o=>[o.x,o.y,o.checked]),[[850,310,false],[850,555,false]])
  assert.equal(r.units[0].z-r.units[4].z-r.units[4].q.d,60)
  const [front,left,right,back]=r.covers
  assert.deepEqual(r.covers.map(o=>o.id),['CZ1','CZ2','CZ3','CZ4'])
  assert.ok(r.covers.every(o=>o.xyz[1]===4&&o.size[1]===116&&o.tint===front.tint))
  assert.equal(left.xyz[0],front.xyz[0]);assert.equal(end(right,0),end(front,0))
  assert.equal(back.size[0],front.size[0]);assert.equal(end(back,2),left.xyz[2]);assert.equal(end(left,2),front.xyz[2])
  assert.ok(r.model.parts.some(o=>o.id==='M04-Z1'))
  f.cover.toe=0
  assert.ok(assemble(load(f)).conflicts.some(s=>s.includes('CZ1')&&s.includes('M03-EL1')))
})
test('Coprizoccolo · segue il telaio più sporgente con rientri diversi e segnala gli ingombri a filo',()=>{
  const f=makePattern('tavola')
  for(const [i,u] of f.modules.entries())u.q.plinth={...plinthDefaults(),front:50+i*10}
  const a=verify(load(f))
  assert.equal(-end(a.covers[0],2),25+50-f.cover.t)
  assert.equal(a.model.parts.filter(o=>o.id==='CZ1').length,1)
  assert.ok(a.model.fitNotes.some(s=>s.includes('distanziali')))
  for(const u of f.modules)u.q.plinth.mode='flush'
  Object.assign(f.island,{left:0,right:0,front:0,back:0})
  const b=verify(load(f))
  assert.equal(b.model.coverExcess.w,1824)
  assert.equal(b.model.coverExcess.d,602)
  assert.match(planView(b,true),/1824 mm/)
  f.cover=defaultCover('front')
  assert.equal(assemble(load(f)).covers.length,1)
  f.cover.clear=117
  assert.throws(()=>load(f),/luce da terra/i)
})


test('Piano collegato · quattro sbalzi, intercapedine, dime e controllo delle quote al cambio di base',()=>{
  const f=makePattern('atlante')
  f.tops[0].cuts[0].checked=true
  const adjusted=(change,gap=f.jointGap)=>resizeLinked({...f,jointGap:gap},{...f.island,...change},f.tops[0].t,f.tops[0].mat,isWall)
  assert.equal(adjusted({}).tops[0].cuts[0].checked,true)
  for(const draft of [adjusted({right:52}),adjusted({back:80}),adjusted({},100)]){
    const cut=draft.tops[0].cuts[0]
    assert.deepEqual([cut.x,cut.y,cut.checked],[850,310,false])
  }
  for(const back of [false,true])assert.equal(axon(assemble(f),back).match(/transform="matrix/g)?.length,2)
  const s={...f.island,left:60,right:32,front:75,back:155}
  const a=resizeLinked(f,s,36,f.tops[0].mat,isWall)
  assert.equal(f.tops[0].cuts[0].checked,true)
  assert.deepEqual(a.tops[0].cuts.map(c=>[c.x,c.y,c.checked]),[[910,343,false],[910,588,false]])
  assert.equal(a.tops[0].w,2292)
  assert.equal(a.tops[0].d,1168)
  verify(load(a))
  a.tops[0].cuts[0].checked=true
  a.modules[3]=configure(a.modules[3],{w:402})
  const b=load(a)
  assert.equal(b.tops[0].w,2362)
  assert.equal(b.tops[0].cuts[0].checked,false)
  verify(b)
  assert.throws(()=>load({...f,island:{...s,right:-5}}),/Sporgenza/)
  assert.throws(()=>load({...f,island:{...s,edge:'x'}}),/lato/)
  assert.throws(()=>load({...f,island:{...s,level:'bar',height:900}}),/quota finita/)
  assert.throws(()=>load({...f,island:{...s,level:'bar',depth:310,extension:300}}),/appoggio/)
  assert.throws(()=>load({...f,island:{...s,level:'rim',length:2400}}),/lunghezza/)
})
for(const edge of ['front','back','left','right'])test('Isola · rialzi, appoggi e sedute sul lato '+edge,()=>{
  const f=makePattern('bar'),side=['left','right'].includes(edge),j=side?0:2,k=2-j
  const s=f.island
  Object.assign(s,{edge,length:600,offset:12,extension:300})
  const a=verify(load(f)),[bar,l,r,t]=a.levels,top=a.worktops[0]
  assert.deepEqual([bar.size[k],bar.size[j],bar.size[1]],[600,500,s.thick])
  assert.equal(end(bar,1),s.height)
  assert.equal(bar.xyz[k],top.xyz[k]+12)
  assert.equal(a.seats.count,1)
  assert.equal(a.seats.clearance,300)
  assert.equal(a.seats.gap,300)
  for(const o of [l,r,t]){
    assert.equal(o.xyz[1],end(top,1))
    assert.equal(end(o,1),bar.xyz[1])
    assert.ok(o.xyz[j]>=top.xyz[j]&&end(o,j)<=end(top,j))
  }
  assert.equal(['left','back'].includes(edge)?top.xyz[j]-bar.xyz[j]:end(bar,j)-end(top,j),300)
  s.level='rim'
  const b=verify(load(f))
  assert.equal(b.levels.length,1)
  assert.equal(end(b.levels[0],1),s.height)
  assert.equal(b.levels[0].size[j],s.wallT)
  s.level='none';s[edge]=300;s.seat=650
  const c=verify(load(f))
  assert.equal(c.seats.clearance,300)
  assert.equal(c.seats.count,side?1:3)
})
test('Sedute · controlla ogni zona libera e le sporgenze delle maniglie',()=>{
  const desk=verify(makePattern('banco'))
  assert.equal(desk.seats.count,1)
  assert.equal(desk.seats.clearance,620)
  assert.equal(desk.seats.zones[0].length,880)
  const f=makePattern('tavola')
  Object.assign(f.island,{front:300,back:25,edge:'front'})
  assert.equal(verify(load(f)).seats.count,3)
  const q=f.modules[1].q
  delete q.recess;q.handle='bar'
  const seats=verify(load(f)).seats
  assert.equal(seats.count,2)
  assert.equal(seats.extra,30)
  f.island.front+=seats.extra
  const improved=verify(load(f)).seats
  assert.deepEqual([improved.count,improved.extra,improved.clearance],[3,0,300])
  f.island.seat=840
  const r=assemble(load(f))
  assert.equal(r.seats.count,0)
  assert.ok(r.model.fitIssues.some(m=>m.includes('seduta')))
})
test('File · apertura in direzioni opposte, tenoni e quote di posa',()=>{
  const f=makePattern('bifronte'),r=verify(f),m=r.model
  const forward=get(m,'M02-CF1.1'),rear=get(m,'M04-CF1.1')
  assert.ok(rear.turned&&!forward.turned)
  const move=motions(m,1)
  assert.ok(move.get(forward.id).elements[14]>0&&move.get(rear.id).elements[14]<0)
  for(const o of m.parts.filter(o=>o.turned)){
    for(const h of [...allPockets(m,o.id)])for(let k=0;k<3;k++){
      assert.ok(h.point[k]>=o.xyz[k]-.001&&h.point[k]<=end(o,k)+.001,o.id+' '+h.id)
    }
  }
  f.modules[3].rise=30
  assert.throws(()=>load(f),/zoccolo/)
  const g=makePattern('gradini')
  g.modules.at(-1).rise=800
  assert.ok(assemble(load(g)).conflicts.length)
  g.modules.at(-1).rise=875
  assert.ok(assemble(load(g)).model.fitIssues.some(s=>s.includes('appoggio')))
})
test('Scorrevoli · piste, fermi, luce utile e verso dell’anta selezionata',()=>{
  const f=makePattern('scorrevole'),q=f.modules[0].q
  const m=design(q),doors=m.parts.filter(o=>o.slide)
  assert.equal(m.hinges.length,0)
  assert.equal(m.parts.filter(o=>o.track).length,6)
  assert.equal(doors[1].slide.travel,565)
  assert.deepEqual(slidingGaps(m.openings,doors,0),[3,3])
  assert.deepEqual(slidingGaps(m.openings,doors,1),[3,568])
  for(const o of m.parts.filter(o=>o.role==='shelf'||o.id==='D1'))assert.equal(end(o,2),-m.sliding.reserved)
  for(const count of [1,2,3])for(let active=0;active<count;active++)for(const way of [-1,1]){
    Object.assign(q.sliding,{count,active,way})
    for(const side of ['front','rear']){
      f.modules[0].side=side
      const r=verify(load(f)),v=r.model,o=get(v,'M01-A1.'+(active+1))
      const moves=motions(v,1)
      assert.equal(v.parts.filter(o=>o.slide).length,count)
      assert.equal(o.slide.active,true)
      assert.equal(o.slide.direction,count===1||count===3&&active===1?way:active===0?1:-1)
      close(moves.get(o.id).elements[12],o.slide.direction*o.slide.travel*(side==='rear'?-1:1))
      assert.deepEqual(simulate(v,{steps:45}).hits,[])
    }
  }
})
test('Scorrevoli · la sagoma della maniglia limita entrambe le corse e viene verificata alla lettura',()=>{
  const q=makePattern('scorrevole').modules[0].q
  delete q.recess
  for(const [handle,limit] of [['bar',513],['knob',505],['edge',552]]){
    q.handle=handle
    const m=design(q)
    assert.deepEqual(m.sliding.set.map(o=>o.travel),[limit,limit])
    assert.deepEqual(simulate(m,{steps:60,individual:true}).hits,[])
  }
  q.handle='knob';q.w=240;q.sliding.overlap=148;q.bays=[q.bays[0]]
  assert.throws(()=>readProject(q),/sormonto|presa/i)
})


// Due occorrenze di ogni spigolo in versi opposti e volume positivo.
// I vertici sono duplicati fra le facce per conservare le normali.
function solidVolume(o,m){
  const g=machinedGeometry(o,o.channel||m.groove,allPockets(m,o.id)),idx=g.index.array
  const coords=i=>new Vector3().fromBufferAttribute(g.attributes.position,idx[i])
  const key=v=>v.toArray().map(c=>Math.round(c*10000)).join(',')
  const pairs=new Set()
  let volume=0
  for(let i=0;i<idx.length;i+=3){
    const a=coords(i),b=coords(i+1),c=coords(i+2),abc=[key(a),key(b),key(c)]
    volume+=a.dot(new Vector3().crossVectors(b,c))/6
    for(const [j,start] of abc.entries()){
      const stop=abc[(j+1)%3]
      assert.notEqual(start,stop,o.id+' triangolo degenere')
      assert.ok(!pairs.has(start+'|'+stop),o.id+' spigolo duplicato '+start)
      pairs.add(start+'|'+stop)
    }
  }
  for(const edge of pairs)assert.ok(pairs.has(edge.split('|').reverse().join('|')),o.id+' spigolo aperto '+edge)
  g.dispose()
  assert.ok(volume>0&&volume<o.a*o.b*o.t,o.id+' volume '+volume)
  return volume
}
for(const type of Object.keys(recessTypes).filter(k=>k!=='lip'))test('Fresature · '+type+' · sezioni, centri, solidi chiusi e tabella utensili',()=>{
  const f=makePattern('bifronte')
  for(const u of f.modules)setRecess(u.q,recessDefaults(type))
  const r=verify(load(f)),m=r.model
  const [header,...rows]=kitchenRows(r)
  const through=['slot','round'].includes(type)
  for(const id of ['M01-A1.1','M02-CF1.2','M04-CF1.1']){
    const o=get(m,id),c=o.recess
    assert.equal(c.through,through)
    assert.equal(c.ease,3)
    const profile=cutProfile(c)
    close(profile[0][0],3);close(profile.at(-1)[1],c.depth)
    close(profile.at(-1)[0],through?c.exit:6)
    if(!through){
      const throat=profile.findIndex(([v,z])=>v===0&&z===4)
      assert.ok(throat>0,'un labbro continuo alla bocca')
      const [overhang,deep]=profile[throat+1]
      close(overhang,deep-profile[throat][1])
      assert.ok(overhang>0,'il ritorno deve allargarsi dietro il fronte')
      assert.equal(c.bottom,0)
    }
    assert.ok(profile.every(([,z],i)=>i===0||z>profile[i-1][1]))
    assert.ok(toolsOf(c).some(t=>t.title==='Festool 491010'))
    const row=rows.find(row=>row[0]===o.id)
    const pos=header.indexOf('Presa fresata')
    assert.deepEqual(row.slice(pos,pos+gripCells(c).length),gripCells(c))
    solidVolume(o,m)
    if(!o.drawer)continue
    const inner=m.parts.find(u=>u.drawer===o.drawer&&u.role==='drawerInner')
    if(!through){assert.equal(inner.recess,undefined);continue}
    assert.equal(inner.recess.exit,3)
    assert.equal(inner.recess.ease,0)
    for(const [i,key] of ['x','y'].entries())close(o.xyz[i]+c[key],inner.xyz[i]+inner.recess[key])
    solidVolume(inner,m)
  }
})
test('Prese · fondo residuo, bordo, interferenze e incompatibilità con presa applicata',()=>{
  const q=makePattern('tavola').modules[0].q
  q.recess.depth=15
  assert.match(design(q).recessIssues[0],/4 mm/)
  q.recess.depth=12
  q.recess.edge=15
  const m=design(q)
  assert.equal(get(m,'A1.1').recess,undefined)
  assert.match(m.recessIssues[0],/bordo/)
  q.recess.edge=48;q.handle='knob'
  assert.throws(()=>readProject(q),/applicata/)
  assert.throws(()=>setRecess(q,{...recessDefaults(),type:'arc'}),/forma/)
  const drawers=makePattern('griglia').modules[0].q
  drawers.recess.edge=34
  const d=design(drawers)
  assert.ok(d.recessIssues.length>0&&!d.parts.some(o=>o.recess))
})
test('OBJ · il piano, i rinforzi, lo zoccolo e le fresature reali restano nel file',()=>{
  const f=makePattern('bar'),r=verify(f)
  const obj=exportOBJ(r.model,'mortises',r.view)
  for(const o of r.common)assert.ok(obj.includes('o '+o.id+'\n'))
  assert.doesNotMatch(obj,/NaN|Infinity|undefined/)
  const a=obj.split('o M01-A1.1\n')[1].split('\no ')[0]
  assert.ok(a.split('\nf ').length>650)
})


test('Accesso · con la presa passante centrata compare l’ostacolo dietro il fronte',()=>{
  const q=makePattern('tavola').modules[0].q
  setRecess(q,recessDefaults('round'))
  const m=design(q)
  assert.match(get(m,'A1.1').recessNote,/R1.1/)
  q.recess.shift=85
  assert.equal(get(design(q),'A1.1').recessNote,undefined)
  assert.ok(!assemble(makePattern('parete')).model.parts.some(o=>o.recessNote))
})


function sectionThrough(m,p,part,view,point){
  const f=sectionFrame(p,m,view)
  const d=(point[f.axis]-f.start)*f.sign
  const cap=sliceModel(m,f,d).pieces.find(piece=>piece.part===part)
  assert.ok(cap,view+' · '+part.id)
  return (...coords)=>onCap(cap,coords[f.u],coords[f.v])
}
test('Sezione · ritorno a 45° a destra e a sinistra, su ante a filo o sovrapposte',()=>{
  for(const hand of ['sx','dx'])for(const pose of ['inset','overlay']){
    const q=makePattern('tavola').modules[0].q,b=q.bays[0]
    b.hinge.hand=hand;b.fronts.door=pose;b.hinge.spec.mount=pose
    q.recess=recessDefaults('tray')
    const m=design(q),o=get(m,'A1.1'),[x,y,z]=recessCenter(o),face=end(o,2)
    close(x,hand==='dx'?o.xyz[0]+48:end(o,0)-48)
    close(z,face-6)
    for(const view of ['front','rear','side','right','top','bottom']){
      const f=sectionFrame(q,m,view)
      const marks=sectionMarks(m,f).filter(s=>s.name.includes('Presa A1.1'))
      if(view==='front'&&pose==='overlay'){
        assert.deepEqual(marks,[])
        continue
      }
      close(marks[0].at,([x,y,z][f.axis]-f.start)*f.sign)
      const hit=sectionThrough(m,q,o,view,[x,y,z])
      assert.ok(!hit(x,y,z),view+' · centro vuoto')
      if(f.axis===2){
        assert.ok(hit(x+26.5,y,z))
        assert.ok(!hit(x+25.5,y,z))
      }else{
        assert.ok(hit(x,y,face-12.1))
        assert.ok(!hit(x,y,face-11.9))
        const u=f.axis?x+23:x,v=f.axis?y:y+83
        assert.ok(!hit(u,v,face-5))
        // A 3 mm dal fronte la punta delle dita incontra il labbro.
        // Alla stessa coordinata, sotto il bordo, ci sono altri 6 mm.
        const [U,V]=f.axis?[u+5,v]:[u,v+5]
        assert.ok(hit(U,V,face-3))
        assert.ok(!hit(U,V,face-11))
        assert.ok(!hit(u,v,face-11))
        assert.ok(!hit(f.axis?u+2:u,f.axis?v:v+2,face-.2))
      }
    }
  }
})
test('Sezione · l’asola del cassetto attraversa CF e CI alla stessa altezza, anche dal retro',()=>{
  const f=makePattern('griglia')
  for(const rear of [false,true]){
    if(rear)f.modules[0].side='rear'
    const {view,model:m}=assemble(f)
    const a=get(m,'M01-CF1.1'),b=get(m,'M01-CI1.1')
    const [x,y]=recessCenter(a)
    close(x,rear?end(a,0)-a.recess.x:a.xyz[0]+a.recess.x)
    close(x,recessCenter(b)[0]);close(y,recessCenter(b)[1])
    for(const o of [a,b]){
      const z=recessCenter(o)[2]
      for(const viewName of ['front','side','top']){
        const hit=sectionThrough(m,view,o,viewName,[x,y,z])
        assert.ok(!hit(x,y,z))
        if(viewName==='top')assert.ok(hit(x+o.recess.w/2+2,y,z))
        else assert.ok(hit(x,y-o.recess.h/2-2,z))
      }
    }
  }
})
test('Sezione · sul retro dell’isola il fondo è verso la cassa e le cave girano con il modulo',()=>{
  const {model:m,view:p}=assemble(makePattern('bifronte'))
  const o=get(m,'M04-CF1.1'),[x,y,z]=recessCenter(o)
  const hit=sectionThrough(m,p,o,'side',[x,y,z])
  assert.ok(!hit(x,y,o.xyz[2]+10))
  assert.ok(hit(x,y,o.xyz[2]+13))
  const side=get(m,'M04-F1'),g=side.channel
  const centerZ=end(side,2)-g.offset-g.width/2,Y=side.xyz[1]+side.size[1]*.42
  const face=side.xyz[0]+1
  for(const view of ['front','top']){
    const hasMaterial=sectionThrough(m,p,side,view,[face,Y,centerZ])
    assert.ok(!hasMaterial(face,Y,centerZ))
    assert.ok(hasMaterial(end(side,0)-1,Y,centerZ))
  }
})

test('Gola continua · cinque bordi allineati, fughe e sottosquadro con due raggi tangenti',()=>{
  const f=makePattern('linea'),r=verify(load(f)),m=r.model
  const pieces=m.parts.filter(o=>o.recess?.type==='lip')
  assert.equal(pieces.length,5)
  assert.equal(new Set(pieces.filter(o=>o.role==='door'||o.id.endsWith('.3')).map(o=>end(o,1))).size,1)
  for(const o of pieces){
    const c=o.recess,profile=cutProfile(c),removed=profile.slice(1).reduce((s,[x,z],i)=>s+(z-profile[i][1])*(x+profile[i][0])/2,0)
    assert.ok(profile.every(([,z],i)=>!i||z>profile[i-1][1]))
    close(Math.max(...profile.map(v=>v[0])),10)
    close(profile[0][0],8);close(profile.at(-1)[1],16)
    assert.equal(c.side,'superiore')
    close(lipSpace(o,m.parts).gap,22)
    assert.equal(toolsOf(c)[0].title,'Festool 491140')
    const uncut=allPockets(m,o.id).length?solidVolume({...o,recess:undefined},m):o.a*o.b*o.t
    close((uncut-solidVolume(o,m))/o.size[0],removed,.01)
    const hit=sectionThrough(m,r.view,o,'side',recessCenter(o))
    const X=recessCenter(o)[0],Y=end(o,1),Z=end(o,2)
    assert.ok(hit(X,Y-7,Z-2.5))
    assert.ok(!hit(X,Y-7,Z-10))
    assert.ok(hit(X,Y-2,Z-17))
    assert.ok(!hit(X,Y-2,Z-15))
    const page=batchDrawings(r).find(p=>p.grip&&p.piece.id===o.id)
    const drawing=pageSVG(page)
    assert.match(drawing,/Sottosquadro R6/)
    assert.doesNotMatch(drawing,/NaN|undefined/)
  }
})
test('Gola continua · lato libero, rotazione, tagli paralleli alla costa, spessore e listelli',()=>{
  const f=makePattern('tavola')
  for(const u of f.modules){u.q.frontT=20;setRecess(u.q,recessDefaults('lip'))}
  for(const direction of ['front','rear'])for(const orient of ['auto','bottom','horizontal']){
    for(const u of f.modules){u.side=direction;u.q.recess.orient=orient}
    const r=verify(load(f)),m=r.model
    const a=get(m,'M01-A1.1'),b=get(m,'M03-A1.1')
    if(orient==='auto')assert.deepEqual([a.recess.side,b.recess.side],['destra','sinistra'])
    else assert.ok([a,b].every(o=>o.recess.side===(orient==='bottom'?'inferiore':'superiore')))
    for(const o of [a,b]){
      solidVolume(o,m)
      const c=o.recess,front=o.turned?o.xyz[2]:end(o,2)
      const mid=recessCenter(o),k=c.axis,sign=o.turned&&!k?-c.sign:c.sign
      mid[k]=sign>0?end(o,k)-7:o.xyz[k]+7
      for(const [depth,wood] of [[2.5,true],[10,false],[17,true]]){
        mid[2]=front+depth*(o.turned?1:-1)
        for(const view of ['front','side','top']){
          const hit=sectionThrough(m,r.view,o,view,mid)
          assert.equal(hit(...mid),wood,view+' '+direction+' '+o.id+' '+depth)
        }
      }
    }
  }
  const q=makePattern('scorrevole').modules[0].q
  setRecess(q,recessDefaults('lip'))
  assert.ok(design(q).fitNotes.some(s=>s.includes('Residuo di 2')))
  q.recess.orient='horizontal'
  assert.match(design(q).recessIssues[0],/listelli/)
  q.frontT=17
  assert.match(design(q).recessIssues[0],/18 mm/)
  q.recess.width=15
  assert.throws(()=>readProject(q),/costa/)
})

test('Prese · piano per singola fresa e pezzo, dipendenze, tempi e attrezzatura',()=>{
  const f=makePattern('linea')
  f.process={gripTime:3.25}
  const ctx=previewContext(f),{best}=production(ctx)
  const tasks=best.ops.filter(o=>o.setup.startsWith('Presa ·'))
  assert.equal(tasks.length,5+4*2)
  assert.ok(tasks.every(o=>o.tool==='router'&&o.time===3.25))
  assert.equal(tasks.filter(o=>o.setup.includes('491140')).length,5)
  assert.equal(tasks.filter(o=>o.setup.includes('491010')).length,4)
  for(const o of tasks.filter(o=>o.setup.includes('491010'))){
    const prev=tasks.find(v=>v.part===o.part&&v.setup.includes('491087'))
    assert.deepEqual(o.deps,[prev.id])
    assert.ok(best.ops.indexOf(prev)<best.ops.indexOf(o))
  }
  const csv=processRows(best)
  assert.equal(csv.filter(row=>row[3].includes('491140')&&row[5].includes('R2,5 / R6')).length,5)
  const q=structuredClone(f.modules[1].q)
  q.process=f.process
  const tools=evaluate({q}).tools.filter(v=>v.name.startsWith('Presa ·'))
  assert.equal(tools.length,1)
  close(tools[0].minutes,3*3.25)
  f.fleet={router:false}
  const blocked=previewContext(f),plan=production(blocked).current
  assert.equal(plan.ops.filter(o=>o.tool==='pending'&&o.setup.startsWith('Presa ·')).length,tasks.length)
  assert.equal(incompletePlan(blocked,plan),true)
  q.frontT=16
  const invalid=previewContext(q),suspended=production(invalid).current
  assert.ok(suspended.ops.some(o=>o.tool==='pending'&&o.setup==='Presa sospesa'))
  assert.equal(incompletePlan(invalid,suspended),true)
})


test('Area tavolo · minimo sbalzo per n posti senza perdere spazio già libero',()=>{
  const change=(f,n)=>{
    const r=verify(load(f))
    return seatExtension(f.island,r.worktops[0],r.model,n)
  }
  const desk=makePattern('banco')
  assert.equal(change(desk,1),0)
  assert.equal(change(desk,2),385)
  assert.throws(()=>change(desk,4),/più lungo/)
  const a=makePattern('tavola')
  Object.assign(a.island,{edge:'front',front:285})
  for(const [i,h] of ['knob','bar','none'].entries()){
    const q=a.modules[i].q
    delete q.recess;q.handle=h
  }
  const one=change(a,1),two=change(a,2),three=change(a,3)
  assert.ok(one<two&&two<three)
  for(const [i,n] of [one,two,three].entries()){
    a.island.front=285+n
    assert.equal(verify(load(a)).seats.count,i+1)
    a.island.front-=.1
    assert.ok(verify(load(a)).seats.count<i+1)
  }
  for(const edge of ['front','back','left','right']){
    const f=makePattern('bar')
    Object.assign(f.island,{edge,knee:365,offset:12,length:600})
    assert.equal(change(f,1),55)
    f.island.depth+=55;f.island.extension+=55
    assert.equal(verify(load(f)).seats.count,1)
    assert.equal(change(f,1),0)
  }
})


test('Riscontri per le prese · entrambi gli assi, scala e continuità dei fogli per la sagoma lunga',()=>{
  for(const type of Object.keys(recessTypes)){
    const q=makePattern('linea').modules[0].q
    setRecess(q,recessDefaults(type))
    const m=design(q),part=m.parts.find(o=>o.recess),r=part.recess
    const pages=gripStrips(q,m,part)
    assert.equal(pages.length,type==='lip'?1:2)
    assert.equal(pages.at(-1).section,true)
    const html=standaloneStrips(q,pages)
    assert.doesNotMatch(html,/undefined|NaN|Infinity/)
    assert.equal((html.match(/width="276mm" height="189mm"/g)||[]).length,pages.length)
    assert.equal((html.match(/>100 mm<\/text>/g)||[]).length,2*pages.length)
    if(type!=='lip'){
      const face=stripSVG(pages[0])
      assert.ok(face.includes('width="'+Math.max(r.w,r.h)+'" height="'+Math.min(r.w,r.h)+'" rx="'+r.r+'"'))
      if(type!=='round')assert.match(face,/90°/)
    }
    assert.deepEqual(gripStrips(q,m,{...part,recessIssue:'Avviso'}),[])
  }
  const q=makePattern('guardaroba').modules[0].q
  setRecess(q,{...recessDefaults('tray'),length:1200,width:150,edge:140})
  const m=design(q)
  const part=m.parts.find(o=>o.recess)
  assert.ok(part,JSON.stringify(m.recessIssues))
  const pages=gripStrips(q,m,part),{u,v}=pages[0]
  assert.equal(pages.length,13)
  assert.deepEqual(u,[0,212,424,636,848,1060])
  assert.deepEqual(v,[0,84])
  const html=standaloneStrips(q,pages)
  assert.equal(new Set([...html.matchAll(/clipPath id="([^"]+)"/g)].map(m=>m[1])).size,12)
  assert.equal((html.match(/width="1200" height="150" rx="12"/g)||[]).length,12)
})
