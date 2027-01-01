import {fmt} from './misure.js'
import {plinthSummary} from './rinforzi.js'
import {insetOf,passNote} from './schiena.js'
import {rearSteps} from './retro.js'

// La numerazione dei divisori corti segue il vano a sinistra. L'ordine
// di prova alterna ogni fila di montanti al ripiano che li chiude.
export function rowSteps(p,m){
  const steps=[]
  for(const [i,band] of p.rows.bands.entries()){
    const cells=m.openings.filter(o=>o.row===i)
    const walls=cells.slice(0,-1).map(o=>m.parts.find(a=>a.id===o.right))
    if(band.count>1)steps.push({ids:walls.map(o=>o.id),title:'Divisori della fila '+(i+1),dir:[0,1,0],
      text:'Posa i divisori corti sul '+(i?'ripiano passante '+i:'fondo B1')+'. Altezza '+fmt(cells[0].height)+
        ' mm. Dal lato esterno sinistro alla faccia sinistra di ogni divisorio in mm · '+walls.map(o=>o.id+' a '+fmt(o.xyz[0])).join(' · ')+'.'})
    if(i+1<p.rows.bands.length){
      const id='R1.'+(i+1),o=m.parts.find(a=>a.id===id)
      steps.push({ids:[id],title:'Ripiano passante '+(i+1),dir:[0,1,0],
        text:'Accosta il ripiano passante '+id+' da fianco a fianco. Quota inferiore '+fmt(o.xyz[1]-p.base-p.t)+
          ' mm sopra B1. Spessore '+fmt(o.t)+' mm. Prova gli innesti prima di aggiungere la fila successiva.'})
    }
  }
  return steps
}

// Gli innesti di S1 interna sono ortogonali. Con la schiena in posizione
// di prova si possono ancora presentare i piani interni dall'alto/basso,
// i fianchi lateralmente e infine i piani a copertura. Le stesse fasi e
// le stesse coppie di giunti alimentano il laboratorio e la guida 3D.
export function caseSteps(p,m){
  const steps=[],seen=new Set()
  const bottom=p.base&&p.floorSides?'between':p.bottomFit
  const role=k=>m.parts.filter(o=>o.role===k).map(o=>o.id)
  const back=[0,0,-1],up=[0,1,0],down=[0,-1,0],right=[1,0,0]
  const S=m.parts.find(o=>o.id==='S1')
  const dim=S.size.map(fmt).join(' × ')+' mm'
  const inner=p.backMode==='dominoInner',through=m.joints.find(j=>j.face==='S1')?.profile
  function add(ids,title,text,dir){
    if(!ids.length)return
    const joints=m.joints.flatMap(({edge,face},i)=>[edge,face].some(id=>ids.includes(id))&&
      [edge,face].every(id=>ids.includes(id)||seen.has(id))?[i]:[])
    steps.push({ids,title,text,dir,joints})
    for(const id of ids)seen.add(id)
  }
  if(m.smart){
    for(const panel of m.smart.panels){
      const {id,w,h,x,y,edges,t,index,kind}=panel
      const group=p.smartBack.groups?.[index]
      add([id],'Prepara la schiena '+id,
        fmt(w)+' × '+fmt(h)+' × '+fmt(t)+' mm. Dal fronte, angolo inferiore a '+fmt(x)+' mm da sinistra e '+fmt(y)+
        ' mm dal pavimento. Rientro '+fmt(group?.groove?.offset??group?.inset??insetOf(p))+' mm. Appoggi a sinistra, destra, sotto e sopra su '+edges.join(', ')+'. '+
        (kind==='groove'?'Inserisci il pannello nelle cave locali. Prova la chiusura e controlla i giochi sul disegno.':kind==='manual'?'Definisci i fissaggi sul posto.':m.issues.length?'Giunzioni sospese. Verifica le interferenze prima di lavorare.':
          'Prova gli innesti prima di chiudere. Controlla le direzioni di inserimento delle coste e degli elementi intermedi.'),back)
    }
  }else if(inner)add(['S1'],'Prepara la schiena interna',
    'S1 · '+dim+'. Posizionala '+(insetOf(p)?'con rientro di '+fmt(insetOf(p))+' mm fino alla sua faccia esterna':'a filo dei bordi posteriori')+
    '. Prova le quattro coste prima di chiudere la cassa. Tieni liberi gli innesti laterali e verticali.',back)
  if(p.rows){
    add(['B1'],'Prepara il fondo','Usa B1 come riferimento per i divisori della prima fila. Verifica gli innesti sui fianchi prima della chiusura.',down)
    for(const step of rowSteps(p,m))add(step.ids,step.title,step.text,step.dir)
  }else m.openings.forEach(({ys,width},i)=>{
    if(p.fixed&&ys.length){
      const ids=ys.map((_,j)=>'R'+(i+1)+'.'+(j+1))
      add(ids,'Ripiani fissi · vano '+(i+1),'Luce '+fmt(width)+' mm. Prova le quote dalla faccia superiore di B1 al lato inferiore dei ripiani. '+
        ids.map((id,j)=>id+' a '+fmt(ys[j])+' mm').join(' · ')+'. Mantieni in posizione i pezzi liberi fino alla chiusura dei fianchi.',right)
    }
    if(i+1<m.openings.length)add(['D'+(i+1)],'Divisorio '+(i+1),'Accosta le eventuali file dei ripiani. La faccia sinistra del divisorio è a '+
      fmt(m.openings[i].x+width)+' mm da sinistra. Lascia libere le coste alta e bassa.',right)
  })
  for(const s of rearSteps(p,m))add(s.ids,s.title,s.text,s.dir)
  add([...role('support'),...role('brace')],'Appoggi e traverse','Controlla le aperture e lascia accessibili le due estremità.',right)
  function cap(id,fit){
    const under=id==='B1'
    const label=under?'fondo B1':'cielo C1'
    add([id],'Prova il '+label,(fit==='cover'?'A copertura dei fianchi. ':'Tra i fianchi. ')+
      (under?'Quota dal pavimento '+fmt(p.base)+' mm. ':'')+
      'Presenta il pannello '+(under?'dal basso':'dall’alto')+'. Accosta insieme le file previste'+(m.smart?', incluse le schiene interessate':inner?', compresa la costa '+(under?'inferiore':'superiore')+' di S1':'')+'.',under?down:up)
  }
  if(!p.rows&&bottom==='between')cap('B1',bottom)
  if(p.topFit==='between')cap('C1',p.topFit)
  const base=role('base')
  if(p.floorSides)add(base,'Prepara le traverse tra i fianchi',plinthSummary(p)+' Prova traverse e traversi di rinforzo prima di presentare i fianchi.',down)
  for(const id of ['F1','F2'])add([id],id==='F1'?'Fianco sinistro F1':'Fianco destro F2',
    'Accosta il fianco lateralmente. Allinea tutti i centri sullo stesso lato'+(m.smart?', compresi i pannelli del retro':inner?', compresi quelli della schiena S1':'')+
    '. Controlla i riferimenti frontali e le battute senza forzare.',id==='F1'?[-1,0,0]:right)
  if(!p.rows&&bottom==='cover')cap('B1',bottom)
  if(p.topFit==='cover')cap('C1',p.topFit)
  if(!inner)add(['S1'],'Accosta la schiena esterna','Verifica prima lo squadro. Presenta S1 dal retro sulle coste di F1, F2, C1 e B1. '+
    'Ingombro della schiena '+dim+'. '+passNote(p,through),back)
  if(!p.floorSides)add(base,'Posa lo zoccolo',plinthSummary(p)+' Prova il telaio separatamente, poi accostalo sotto B1. Verifica le diagonali e i fissaggi.',down)
  return steps
}
