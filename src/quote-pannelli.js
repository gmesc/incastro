import {design,fmt,round} from './mobile.js'
import {bayFrame,rowLevels,spreadWidth,setThickness} from './struttura.js'
import {discardCorrections} from './cave.js'
import {readNum} from './quoteprofilo.js'

// Prospetto laterale dei ripiani o pianta di una fila. Il disegno usa
// gli stessi intervalli che passano alla distinta e alle lavorazioni.
export function boardSheet(p,m,bay,vertical){
  const fr=bayFrame(p,bay),start=p.rows?fr.start:0
  const owner=vertical?(p.rows?p.rows.bands[fr.row]:p):(p.rows||p.bays[bay])
  const coords=vertical?'widths':'levels',ts=vertical?'dividerT':'shelfT',ds=vertical?'dividerDepth':'shelfDepth'
  const count=p.rows?p.rows.bands[fr.row].count:p.bays.length
  const values=vertical?spreadWidth(p,count,owner):p.rows?rowLevels(p):m.openings[bay].ys
  const boards=(vertical?values.slice(0,-1):values).map((value,i)=>{
    const id=vertical?'D'+(start+i+1):'R'+(p.rows?1:bay+1)+'.'+(i+1)
    const o=m.parts.find(o=>o.id===id)
    const offset=vertical?round(o.xyz[0]-p.t):value
    return {id,value,offset,t:o.t,d:o.size[2],max:o.maxDepth??o.size[2],rear:-o.xyz[2]}
  })
  const span=vertical?round(p.w-2*p.t):m.H
  return {owner,bay,row:fr.row,coords,ts,ds,boards,span,vertical,depth:m.D,last:vertical?values.at(-1):null}
}
export function boardTrial(p,sheet,inputs,automatic){
  const q=structuredClone(p),{bay,row,vertical,coords,ts,ds}=sheet
  const base=vertical?(q.rows?q.rows.bands[row]:q):(q.rows||q.bays[bay])
  discardCorrections(q,'board')
  base[coords]=automatic?[]:inputs.map(a=>a[0])
  for(const [i,[,t,d]] of inputs.entries()){
    if(!Number.isFinite(t)||!Number.isFinite(d)||!automatic&&!Number.isFinite(inputs[i][0]))throw Error('Scrivi la quota in millimetri.')
    setThickness(base,ts,i,t);setThickness(base,ds,i,d)
  }
  return {q,model:design(q)}
}

const line=(a,b)=>'<path d="M'+a.join(' ')+'L'+b.join(' ')+'"/>'
const rect=(x,y,w,h,cls)=>'<rect class="'+cls+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="1"/>'
const tick=(x,y,dx,dy)=>line([x-dx,y-dy],[x+dx,y+dy])
export function boardSketch(sheet,index,col){
  const {span,depth,vertical:v,boards}=sheet,a=boards[index]
  if(!a)return ''
  const scale=Math.min(298/(v?span:depth),164/(v?depth:span))
  const w=(v?span:depth)*scale,h=(v?depth:span)*scale
  const x=(352-w)/2+5,y=98-h/2,low=y+h,high=x+w
  const bounds=o=>v?[x+o.offset*scale,low-o.rear*scale,o.t*scale,o.d*scale]:
    [high-o.rear*scale,low-(o.offset+o.t)*scale,o.d*scale,o.t*scale]
  const [X,Y,W,H]=bounds(a)
  let svg=rect(x,y,w,h,'qb-shell')
  svg+=boards.map((o,i)=>{
    const [u,z,b,k]=bounds(o)
    const extra=v?Math.max(0,14-b)/2:Math.max(0,14-k)/2
    return '<g data-board="'+i+'">'+rect(u,z,b,k,i===index?'qb-active':'qb-rest')+
      rect(u-(v?extra:0),z-(v?0:extra),b+(v?extra*2:0),k+(v?0:extra*2),'qb-hit')+'</g>'
  }).join('')
  const horizontal=(col===2)!==v
  const length=(col===0?a.value:col===1?a.t:a.d)*scale
  if(horizontal){
    const from=col===0?X-length:X,end=from+length,t=low+11
    svg+=line([from,t],[end,t])+tick(from,t,0,4)+tick(end,t,0,4)
    svg+='<g class="qb-ext">'+line([from,t],[from,Y+H])+line([end,t],[end,Y+H])+'</g>'
  }else{
    const from=col===0?Y+H:Y,end=from+length,t=x-10
    svg+=line([t,from],[t,end])+tick(t,from,4,0)+tick(t,end,4,0)
    svg+='<g class="qb-ext">'+line([t,from],[X,from])+line([t,end],[X,end])+'</g>'
  }
  return '<svg viewBox="0 0 360 200" role="img" aria-label="'+(v?'Pianta':'Sezione laterale')+' · '+a.id+'">'+svg+'</svg>'
}

export function editBoards(p,m,bay,vertical,{modal,update,act}){
  const sheet=boardSheet(p,m,bay,vertical)
  const {boards,owner,coords,ts,ds}=sheet
  const row=p.rows?bayFrame(p,bay).row:0
  const title=vertical?'Larghezza dei vani'+(p.rows?' · fila '+(row+1):''):p.rows?'Ripiani passanti':'Ripiani del vano '+(bay+1)
  const label=vertical?'Luce a sinistra':'Quota dal fondo',formId=vertical?'widths':'levels'
  const keys=[vertical?'width':'level',ts,ds],labels=[label,'Spessore','Profondità']
  const cell=(o,i,j,val,suggest='')=>'<label class="qb-cell"><span>'+labels[j]+'</span><input type="text" inputmode="decimal" autocomplete="off" '+
    'aria-label="'+labels[j]+' '+o.id+'" data-field="'+keys[j]+i+'" data-i="'+i+'" data-j="'+j+'" placeholder="'+suggest+'" value="'+(val?fmt(val):'')+'"></label>'
  const lines=boards.map((o,i)=>'<div class="qb-line"><strong>'+o.id+'</strong>'+cell(o,i,0,o.value)+
    cell(o,i,1,owner[ts]?.[i],fmt(p.t))+cell(o,i,2,owner[ds]?.[i],fmt(o.max))+'</div>').join('')
  const caption=vertical?'Pianta · fronte in basso':'Sezione laterale · fronte a destra'
  const tip=vertical?'Misura la luce netta a sinistra di ogni divisorio. L’ultimo vano occupa lo spazio residuo.':
    'La quota va dalla faccia superiore del fondo al bordo inferiore del ripiano.'
  modal(title,'<form id="'+formId+'" class="qb-form"><div class="qb-layout"><aside><strong>'+caption+'</strong><div class="qb-plot"></div>'+
    '<output aria-live="polite"></output><small id="remain"></small></aside><div class="qb-fields">'+lines+'</div></div>'+
    '<p class="qb-help">'+tip+' Quote in mm. Lascia vuoti spessore e profondità per seguire la cassa.</p>'+
    '<p id="levelError" role="alert"></p><div class="filebuttons">'+act(vertical?'equal':'uniform','Distribuisci uniformemente',null,'outline','type="button"')+
    '<button class="primary">Applica</button></div></form>')
  const form=document.getElementById(formId),rows=[...form.querySelectorAll('.qb-line')].map(r=>[...r.querySelectorAll('input')])
  const plot=form.querySelector('.qb-plot'),error=form.querySelector('#levelError'),apply=form.querySelector('.primary')
  const equal=form.querySelector('[data-act]'),remain=form.querySelector('#remain')
  let current=sheet,i=0,j=0,automatic=!owner[coords].length,trial=p
  function redraw(){
    const a=current.boards[i]
    if(!a)return
    plot.innerHTML=boardSketch(current,i,j)
    form.querySelector('output').textContent=a.id+' · '+labels[j]+' '+fmt([a.value,a.t,a.d][j])+' mm'
    const inset=round(a.rear-a.d)
    remain.textContent=(vertical?'Ultimo vano '+fmt(current.last)+' mm · ':'')+(inset?'Rientro '+fmt(inset)+' mm':'A filo della cassa')
    equal.setAttribute('aria-pressed',String(automatic))
  }
  function recalc(){
    try{
      const data=rows.map(inputs=>inputs.map((el,k)=>k&&!el.value.trim()?0:readNum(el.value)))
      const {q,model}=boardTrial(p,sheet,data,automatic)
      const conflict=model.hardwareIssues.find(s=>!m.hardwareIssues.includes(s))
      if(conflict)throw Error(conflict)
      if(model.detailIssue&&!m.detailIssue)throw Error(model.detailIssue)
      current=boardSheet(q,model,bay,vertical)
      trial=q
      if(automatic)rows.forEach(([el],n)=>{el.value=fmt(current.boards[n].value)})
      error.textContent='';apply.disabled=false
    }catch(e){trial=null;error.textContent=e.message+' Il disegno mostra le ultime quote valide.';apply.disabled=true}
    redraw()
  }
  form.addEventListener('focusin',e=>{
    if(!e.target.matches('input'))return
    i=+e.target.dataset.i;j=+e.target.dataset.j
    e.target.select()
    redraw()
  })
  form.oninput=e=>{if(e.target.dataset.j==='0')automatic=false;recalc()}
  plot.onclick=e=>{
    const board=e.target.closest('[data-board]')
    if(board)rows[+board.dataset.board][j].focus()
  }
  equal.onclick=e=>{e.stopPropagation();automatic=true;recalc()}
  form.onsubmit=e=>{
    e.preventDefault();recalc()
    if(trial&&update(trial))form.closest('dialog').close()
  }
  redraw()
}
