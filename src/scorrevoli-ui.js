import {design,fmt} from './mobile.js'
import {discardCorrections,trackFields} from './cave.js'
import {slideDefaults,slidingGaps,trackDefaults,slideSystems} from './scorrevoli.js'
import {toolDialog,num,pick,patch,grid,bar,notice,applyButton,button} from './strumenti-ui.js'
import {setRecess,recessDefaults} from './prese.js'
import {handleTypes} from './maniglie.js'

export const slidingEligible=q=>!q.family&&!q.builtin&&!q.bays.some(b=>b.drawers||b.doors||b.zones?.length)
export const slideButton=(q,act,key='sliding')=>slidingEligible(q)?
  act(key,q.sliding?'Scorrevoli · '+q.sliding.count+' ante':'Aggiungi scorrevoli','doors','outline hw-launch'):''
function scheme(q,m,f){
  const run=560/q.w,base=m.sliding
  let svg='<svg xmlns="http://www.w3.org/2000/svg" class="im-plan" viewBox="0 0 610 167" role="img" aria-label="Apertura delle ante in pianta">'
  const rect=(x,y,w,h,fill)=>`<rect x="${25+x*run}" y="${y}" width="${w*run}" height="${h}" fill="${fill}" stroke="#244752" stroke-width=".7"/>`
  const txt=(x,y,s,col='#244752')=>`<text x="${25+x*run}" y="${y}" fill="${col}" text-anchor="middle" font-size="12" font-family="Arial, sans-serif" font-weight="600">${s}</text>`
  const doors=m.parts.filter(a=>a.slide),free=slidingGaps(m.openings,doors,f)
  svg+=rect(0,4,q.t,133,'#d6b988')+rect(q.w-q.t,4,q.t,133,'#d6b988')
  for(const [i,o] of m.openings.entries()){
    if(i)svg+=rect(o.x-q.t,4,q.t,41,'#d6b988')
    svg+=txt(o.x+o.width/2,29,fmt(free[i])+' mm')
  }
  for(let i=0;i<=base.tracks;i++)svg+=rect(q.t,51+i*39,q.w-2*q.t,6,'#ebd4ab')
  for(const o of doors){
    const {active,direction,travel,track}=o.slide
    const x=o.xyz[0]+(active?direction*travel*f:0),y=base.tracks===1||track===2?60:99
    const fill=active?'#166154':'#577282'
    svg+=rect(x,y,o.size[0],27,fill)+txt(x+o.size[0]/2,y+18,o.id+(active?(direction>0?' →':' ←'):''),'white')
    if(o.recess)svg+=rect(x+o.recess.x-o.recess.w/2,y+22,o.recess.w,5,'#f7deac')
  }
  return svg+txt(q.w/2,157,'FRONTE · luci dei vani in alto')+'</svg>'
}
export function slidingDialog(api,q,save){
  const s={...trackDefaults(),...structuredClone(q.sliding||slideDefaults())}
  let fraction=1,style=q.recess?'keep':q.handle&&q.handle!=='none'?q.handle:'pocket'
  const make=()=>{
    const p=structuredClone(q)
    const before={...trackDefaults(),...q.sliding}
    if(!q.sliding||trackFields.some(k=>s[k]!==before[k]))discardCorrections(p,'sliding')
    p.sliding={...s}
    if(style==='keep')return p
    if(['pocket','slot','round','tray','lip'].includes(style))setRecess(p,recessDefaults(style))
    else{p.handle=style;delete p.recess}
    return p
  }
  function draw(){
    const html=grid(pick('system','Guida',s.system,slideSystems)+pick('count','Ante',s.count,[[1,'Una · lascia metà aperta'],[2,'Due · doppia pista'],[3,'Tre · doppia pista']])+
      (s.count>1?pick('active','Anta da aprire',s.active,Array.from({length:s.count},(_,j)=>[j,'A1.'+(j+1)])):'')+
      ((s.count===3&&s.active===1)||s.count===1?pick('way','Direzione',s.way,[[1,'Verso destra'],[-1,'Verso sinistra']]):'')+
      pick('style','Presa',style,[...(q.recess?[['keep','Mantieni la fresatura']]:[]),['pocket','Tasca raccordata'],['slot','Asola passante'],['round','Foro raccordato'],['tray','Vaschetta rettangolare'],['lip','Gola sul bordo libero'],...Object.entries(handleTypes)]),2)+
      grid((s.count>1?num('overlap','Sormonto',s.overlap):'')+num('depth','Arretramento dal filo',s.depth)+num('strip',s.system==='strips'?'Spessore listello':'Spazio tra piste',s.strip)+
        (s.system==='strips'?num('lip','Altezza listello',s.lip):num('lowCut','Profondità sul fondo',s.lowCut)+num('highCut','Profondità sul cielo',s.highCut)+(s.system==='rail'?num('railW','Larghezza sede',s.railW):''))+num('play','Gioco totale in pista',s.play)+num('low','Luce inferiore',s.low)+
        num('high','Luce superiore',s.high)+num('stop','Margine al fermo',s.stop),4)+
      '<div data-preview></div><label>Prova apertura<input name="progress" type="range" min="0" max="100" step="1" value="'+Math.round(fraction*100)+'"></label>'+
      notice('La corsa tiene conto delle maniglie sporgenti. Pattini, arresti, antisgancio, giochi e portata sono da dimensionare sul sistema scelto.')+
      bar((q.sliding?button('remove','Rimuovi scorrevoli','link'):'')+button('cancel','Annulla')+applyButton('Applica scorrevoli'))
    const form=toolDialog(api,'Ante scorrevoli','ixSliding',html,(cmd,el)=>{
      if(cmd==='cancel'){api.close();return}
      if(cmd==='remove'){
        const p=structuredClone(q);delete p.sliding;delete p.recess;delete p.handle
        discardCorrections(p,'sliding')
        save(p);api.close();return
      }
      if(cmd==='save'){
        const p=make(),m=design(p)
        if(m.recessIssues?.length)throw Error(m.recessIssues[0])
        save(p);api.close();return
      }
      if(cmd!=='change')return
      if(el.name==='progress')fraction=Number(el.value)/100
      else if(el.name==='system'){s.system=el.value;draw();return}
      else if(el.name==='style')style=el.value
      else if(['count','active','way'].includes(el.name)){
        s[el.name]=Number(el.value)
        if(el.name==='count')s.active=s.count===1?0:1
        draw();return
      }else patch(s,el)
      live()
    })
    function live(){
      const dest=form.querySelector('[data-preview]')
      try{
        const p=make(),m=design(p)
        const g=m.sliding
        dest.innerHTML=scheme(p,m,fraction)+notice(g.text)+
          notice('Apertura di A1.'+(s.active+1)+(g.set[s.active].direction>0?' verso destra. ':' verso sinistra. ')+(s.count>1?'Per cambiare lato seleziona un’altra anta.':''))+
          notice('Pannelli '+[g.leaf,g.high,g.t].map(fmt).join(' × ')+' mm · arretramento setti e ripiani '+fmt(g.reserved)+' mm.')+
          [...m.recessIssues||[],...m.issues].map(v=>notice(v,true)).join('')
      }catch(e){dest.innerHTML=notice(e.message,true)}
    }
    form.elements.progress.oninput=e=>{fraction=Number(e.target.value)/100;live()}
    live()
  }
  draw()
}
