import {newProject} from '../src/mobile.js'
import {newKitchen,readKitchen} from '../src/cucina.js'
import {setFastening} from '../src/serraggio.js'
export function stackWithCams(){
  const q={...newProject(4),w:1000,h:725,d:500,t:18,base:50,floorSides:true,
    supports:{mode:'uniform',count:2,centers:[]}}
  q.domino.mode='manual'
  q.domino.size='5x30'
  const file={...newKitchen(),name:'Giunti misti',modules:[
    {type:'custom',q,space:0},
    {type:'custom',space:0,rise:q.h,q:{...q,base:0,h:1275,supports:undefined,floorSides:false}}
  ]}
  return readKitchen(setFastening(file,'cam34'))
}
export const small={housing:'262.17.020',bolt:'262.28.188'}
export const large={housing:'262.26.033',bolt:'262.28.928'}
