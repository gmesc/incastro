// Traduzione della specifica MCP v1. Le lavorazioni e i pannelli condivisi
// restano responsabilità del motore nativo della composizione.
import {newProject,design,readProject} from './mobile.js'
import {readKitchen} from './cucina.js'
import {frontDefaults} from './posa.js'
import {openers,trialGap} from './aperture.js'
import {initialDetail} from './dettagli.js'
import {setSmart} from './schiene-smart.js'

function cabinet(spec,m,index){
  const t=spec.thickness,lip=spec.grip==='lip',vertical=lip&&m.y===0
  const push=[]
  const bays=[...m.fronts].map((code,i)=>{
    const bay={n:0,levels:[],doors:0}
    const sku=m.openers?.[i]
    const hasOpener=sku&&sku!=='-'
    if(hasOpener){
      const product=Object.keys(openers).find(k=>openers[k].code===sku)
      if(!product||code==='-')throw Error('Verifica l’apertura del vano '+(i+1)+'.')
      push.push({...initialDetail('opener','A'+(i+1)+'.1'),product,play:trialGap(openers[product])})
    }
    if(code==='-')return bay
    const fronts=m.doorFit==='overlay'?frontDefaults():
      {...frontDefaults(),door:'inset',hingeGap:3,sideGap:!hasOpener&&vertical?18:2,
        topGap:hasOpener?2:lip&&!vertical?18:spec.grip==='round'&&!m.y?0:2,bottomGap:2}
    return {...bay,doors:1,hand:code==='L'?'sx':'dx',fronts}
  })
  const q={...newProject(4),name:'Modulo '+(index+1)+' · quota '+m.y+' mm',
    w:m.w,h:m.h,d:spec.depth,t,mat:'betulla',grain:true,fixed:true,base:0,back:0,
    topFit:'cover',bottomFit:'cover',gap:2,widths:m.clear,bays,count:2,margin:50,method:'domino'}
  Object.assign(q.domino,{mode:'manual',size:'5x30'})
  if(m.clear.length)q.dividerT=m.clear.map(()=>t)
  if(bays.some(b=>b.doors)){
    q.frontT=20
    q.handle='none'
    if(push.length)q.details=push
    const grips=bays.filter(b=>b.doors).length>push.length
    if(grips&&lip)q.recess={type:'lip',width:10,orient:vertical?'auto':'horizontal',scope:'door'}
    if(grips&&spec.grip==='round')q.recess={type:'round',orient:'auto',scope:'door',width:42,length:42,depth:12,edge:68,shift:0}
  }
  if(m.backs.length)setSmart(q,[{layout:'cells',kind:'domino',t:15,inset:0,cells:m.backs.map(i=>i+'.1')}])
  const black=spec.finish==='black'
  const model=design(readProject(q))
  if(push.length&&model.detailIssue)throw Error('Modulo '+(index+1)+' · '+model.detailIssue)
  q.finishes=Object.fromEntries(model.parts.map(o=>[o.id,
    {mat:'betulla',grain:true,tint:black?'#434b58':'#f8fbff',layers:black?13:0}]))
  return q
}

export function photoDraft(spec){
  const ends=new Map()
  const modules=spec.modules.map((m,i)=>{
    const space=m.x-(ends.get(m.y)??0)
    if(space<0&&space!==-spec.thickness||ends.has(m.y)&&space===0)throw Error('Controlla i fianchi condivisi.')
    ends.set(m.y,m.x+m.w)
    return {type:'custom',rise:m.y,space:Math.max(0,space),q:cabinet(spec,m,i)}
  })
  return readKitchen({format:'incastro-cucina',version:2,sharedPanels:{fullTop:spec.fullTop},
    name:'Bozza · '+(spec.finish==='black'?'Nero':'Betulla')+' · '+spec.width+' × '+spec.height+' × '+spec.depth,
    modules,level:1440,fastening:spec.fastening,
    ...(spec.pattern?{jointPattern:{name:'Da foto',layout:spec.pattern}}:{}),
    ...(spec.finish==='birch'?{matching:{axis:'x',scope:'all',ids:[]}}:{})})
}
