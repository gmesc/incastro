import {newProject,hardwareExample,design} from './mobile.js'
import {storico} from './finiture.js'
import {assemble,kitchenExample} from './cucina.js'
import {groupKeys,planHandles} from './gruppi-prese.js'
import {anchors} from './posizione-prese.js'
import {setWheel} from './ruote.js'
import {drawingBook,standaloneDrawings} from './tavole.js'
import {initialDetail as detail} from './dettagli.js'

export function detailExamples(){
  const madia=hardwareExample(),library=newProject(0,{},storico)
  madia.name='Madia con presa condivisa'
  madia.details=[
    {...detail('circle','A2.1|A2.2'),diam:92,shift:6,y:260},
    {...detail('corner','CF1.3'),angle:'tr'},
    detail('finger','C1|F1'),detail('finger','C1|F2'),
    detail('dividers','CF1.1'),detail('onDrawer','CF1.2')]
  library.name='Libreria su ruote con piano estraibile'
  library.base=85
  library.details=[
    detail('groove','R2.1|D1'),detail('groove','R2.1|D2'),
    detail('casters','B1'),{...detail('vent','S1'),y:690,cols:2},detail('cable','R3.1'),
    detail('hidden','V1.1'),detail('desk','V1.2')]
  return [madia,library]
}

export async function writeGroups(write){
  const kitchen=kitchenExample(),units=assemble(kitchen).units
  kitchen.name='Maniglie su basi e pensili'
  const grip=detail('rod','')
  grip.orient='v'
  for(const u of planHandles(units,groupKeys(units,'doors',1050),grip,{...anchors(),dx:55,dy:105})){
    kitchen.modules[u.index].q=u.q
  }
  const kitchenCheck=assemble(kitchen)
  if(kitchenCheck.issues.length)throw Error(kitchenCheck.issues.join(' · '))
  await write(kitchen.name+'.cucina.incastro.json',JSON.stringify(kitchen,null,2)+'\n')

  const cabinet=hardwareExample(),casters=detail('casters','B1')
  setWheel(casters,'alth125')
  casters.mount='mixed';casters.keep='body'
  cabinet.name='Madia industriale su ruote'
  cabinet.h+=casters.total-cabinet.base;cabinet.base=casters.total
  cabinet.details=[casters]
  const single=[{q:cabinet,model:design(cabinet),id:'',index:0,y:0}]
  const [u]=planHandles(single,groupKeys(single,'doors',1050),detail('corner',''),anchors())
  const [v]=planHandles([u],groupKeys([u],'drawers',1050),detail('bridge',''),{...anchors(),vertical:'center',batch:2})
  if(v.model.issues.length)throw Error(v.model.issues.join(' · '))
  await write(v.q.name+'.incastro.json',JSON.stringify(v.q,null,2)+'\n')
  await write('Dettagli - '+v.q.name+'.html',standaloneDrawings(v.q,drawingBook(v.q,v.model).filter(a=>a.detail)))
}
export async function writeDetails(write){
  await writeGroups(write)
  for(const p of detailExamples()){
    const m=design(p)
    if(m.issues.length)throw Error(m.issues.join(' · '))
    await write(p.name+'.incastro.json',JSON.stringify(p,null,2)+'\n')
    const pages=drawingBook(p,m).filter(a=>a.detail)
    pages.sort((a,b)=>a.detail.op.group-b.detail.op.group)
    await write('Dettagli - '+p.name+'.html',standaloneDrawings(p,pages))
  }
}
