// Esempio sintetico per le prove dei vani sul retro, costruito in memoria:
// bancone su ruote in betulla 18 mm, schiena interna con DOMINO a metà
// profondità, due file di vani sul fronte (2 sotto, 3 sopra) e cassetti in
// quattro vani su cinque. Lo spazio dietro la schiena nasce vuoto.
import {newProject,readProject} from '../src/mobile.js'
import {drawerDefaults} from '../src/ferramenta.js'
import {initialDetail} from '../src/dettagli.js'
import {decide} from '../src/decisioni.js'

const json=v=>JSON.parse(JSON.stringify(v))
export function bancone(){
  const p=newProject(0)
  Object.assign(p,{name:'Bancone su ruote',w:1160,h:980,d:850,base:140,back:18,backMode:'dominoInner',backInset:425,fastening:'domino'})
  p.rows={levels:[],bands:[{count:2,widths:[]},{count:3,widths:[]}]}
  p.bays=Array.from({length:5},(_,i)=>({n:0,doors:0,levels:[],...(i<4?{drawers:drawerDefaults()}:{})}))
  p.details=[{...initialDetail('casters','B1'),diam:100,total:140}]
  return readProject(json(p))
}
// Due vani sul retro: il primo con un ripiano, il secondo con due.
export function conRetro(p=bancone()){
  const q=structuredClone(p)
  decide(q,'rear.on',true)
  decide(q,'rear.bays',2)
  decide(q,'rear.shelves.0',1)
  decide(q,'rear.shelves.1',2)
  return readProject(json(q))
}
