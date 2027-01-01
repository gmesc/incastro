import {newProject as create,readProject} from './mobile.js'
import {storico} from './finiture.js'
import {changePartition,localDepth} from './interni.js'
import {assignSpace} from './scelta-spazi.js'
import {initialDetail} from './dettagli.js'
import {drawerDefaults,hingeDefaults} from './ferramenta.js'
import {configure,generateModule as unit,newKitchen,readKitchen} from './cucina.js'

// Esempi documentati da file: materiale storico dichiarato, così i file non cambiano.
const newProject=k=>create(k,{},storico)
const generateModule=type=>unit(type,newProject())

export function interiorExample(){
  const q={...newProject(),name:'Madia con interni su misura',w:1660,h:960,d:420,base:80,widths:[480,600],bays:[
    {n:2,doors:0,levels:[]},
    {n:0,doors:0,levels:[]},
    {n:0,doors:0,levels:[],drawers:drawerDefaults(),sideHeights:[{space:0,index:0,height:160}]}
  ]}
  const file=assignSpace(q,1,0,'double')
  changePartition(file,1,0,{depth:310})
  localDepth(file,'R1.1',300)
  localDepth(file,'R1.2',350)
  return readProject(file)
}

export function stackedExample(){
  const base=configure(generateModule('base80'),{w:700,h:700,base:80,doors:0,n:1})
  const side=configure(generateModule('custom'),{w:700,h:700,base:80,n:0,doors:2})
  const upper=configure(generateModule('custom'),{w:700,h:700,base:0,n:1,doors:2})
  return readKitchen({...newKitchen(),name:'Moduli in appoggio',modules:[base,side,{...upper,rise:base.q.h}]})
}

// Esempio autonomo per l’elenco, la rimozione e il ripristino degli interni.
export function contentsExample(){
  const q=assignSpace({...newProject(),name:'Guardaroba con mensole',w:1120,h:1740,d:570,base:70,t:19,
    widths:[],bays:[{n:0,levels:[],doors:0}]},0,0,'double')
  q.details=[
    {id:'ceilingRail',target:'C1',length:490,x:278,diam:24,offset:270,drop:85},
    {id:'sideShelves',target:'V1.1',edge:'right',length:480,depth:335,thick:19,start:355,step:335,count:3,setback:40}
  ]
  const entry={...generateModule('custom'),q}
  return readKitchen({...newKitchen(),name:'Guardaroba componibile',modules:[entry]})
}

export function openerExample(){
  const q={...newProject(),name:'Ante a pressione',w:1000,h:1010,t:18,d:490,handle:'none',
    bays:[{n:1,doors:2,levels:[],hinge:hingeDefaults()}],
    details:['A1.1','A1.2'].map(target=>initialDetail('opener',target))}
  return readProject(q)
}
