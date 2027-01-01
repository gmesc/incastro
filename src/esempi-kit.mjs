import {newProject as create,tableProject,readProject,design} from './mobile.js'
import {storico} from './finiture.js'
import {readOrder,readFleet} from './parco.js'
import {exportOBJ} from './scambio.js'

// Esempi documentati da file: materiale storico dichiarato, così i file non cambiano.
const newProject=k=>create(k,{},storico)

// Gli OBJ delle sedi vuote, dell'assemblato e dell'esploso provengono
// dallo stesso progetto. I fondi D8 sono volutamente non calibrati.
export async function kitExamples(write){
  const save=async p=>{
    const json=JSON.stringify(p,null,2)+'\n'
    const m=design(readProject(JSON.parse(json)))
    if(m.connectors.missing.length||!m.connectors.groups.length)throw Error('Esempio incompleto · '+p.name)
    await write(p.name+'.incastro.json',json)
    return m
  }
  for(const small of [true,false]){
    const name='DOMINO '+(small?'D8':'D14')
    const p=Object.assign(newProject(),{method:'none',name:'Sedi '+name,t:small?20:36,margin:85,
      fleet:readFleet({lr32:small}),order:readOrder(small?{kv:4,msv:2,kv32:2,msv32:2}:{ev:8,wide14:2})})
    p.bays[1].n=p.bays[0].n
    const m=await save(p)
    await write(p.name+'.obj',exportOBJ(m,'mortises'))
    await write(name+' assemblato.obj',exportOBJ(m,'assembly'))
    await write(name+' esploso.obj',exportOBJ(m,'exploded',p))
  }
  const table=tableProject(newProject(),'elle',storico)
  Object.assign(table.table,{top:'solid',boards:3,topT:36})
  await save(Object.assign(table,{method:'none',name:'Tavolo DOMINO D14',
    order:readOrder({fv:4,wide14:4}),fleet:readFleet({cap14:'brn2'})}))
  await save({...table,name:'Tavolo DOMINO D8 e D14',
    order:readOrder({kv:4,fv:4,wide14:3}),fleet:readFleet({cap8:'wht',cap14:'brn2'})})
}
