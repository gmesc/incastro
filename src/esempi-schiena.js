import {hardwareExample,readProject,newProject} from './mobile.js'
import {storico} from './finiture.js'
import {generateModule,configure,newKitchen,readKitchen,isWall} from './cucina.js'
import {defaultIsland,defaultCover,resizeLinked} from './composizione.js'
import {hingeDefaults} from './ferramenta.js'

// Esempi autonomi. Nessuna quota di qui si trasferisce alla creazione
// di una nuova schiena su misura.
export function sideboardExample(){
  const q=hardwareExample()
  Object.assign(q,{name:'Madia con S1 interna',w:1680,d:550,backMode:'dominoInner',back:18,backInset:15,widths:[510,480]})
  q.bays.splice(1,0,{n:2,doors:0,levels:[215,459],loads:[12,18]})
  // Limite di apertura di esempio da verificare con la cerniera reale.
  q.bays[2].hinge.angle=84
  return readProject(q)
}

export function backComparison(){
  const k=newKitchen()
  k.name='Quattro schiene DOMINO'
  k.cover=defaultCover()
  const variants=[
    {name:'Esterna · rifilo a filo',backMode:'dominoOuter',back:6,backEnd:'flush'},
    {name:'Esterna · tasselli sporgenti',backMode:'dominoOuter',back:6,backEnd:'proud'},
    {name:'Interna · a filo',backMode:'dominoInner',back:18,backInset:0},
    {name:'Interna · rientro 15 mm',backMode:'dominoInner',back:18,backInset:15}
  ]
  k.modules=variants.map(({name,...back},i)=>{
    const e=configure(generateModule(i===1||i===2?'drawers':'base',newProject(0,{},storico)),{base:100,h:760,t:20,...back})
    e.q.name=name
    if(e.q.bays[0].doors)e.q.bays[0].hinge={...hingeDefaults(),hand:i===0?'sx':'dx',angle:90}
    return e
  })
  return readKitchen(resizeLinked(k,{...defaultIsland(),finishedHeight:900,back:20},40,'rovere',isWall))
}

// Ante alle estremità con apertura verso l'esterno. A parità di ripiani
// si vedono sia il pannello continuo sia le tre ante indipendenti.
export function frontExample(){
  const q=sideboardExample()
  Object.assign(q,{name:'Madia con frontale alto',h:1040,widths:[522,560],backInset:0,handle:'bar'})
  const door=hand=>({n:2,levels:[],doors:1,hinge:{...hingeDefaults(),hand,angle:90}})
  const stack=q.bays[0]
  Object.assign(stack.drawers,{count:4,covers:[[0,2]],heights:[]})
  q.bays=[door('sx'),stack,{...door('dx'),zones:[0,1,2].map(i=>({first:i,last:i,doors:1}))}]
  return readProject(q)
}
