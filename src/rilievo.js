import {fmt,round} from './misure.js'
import {esc} from './shop-dati.js'
import {roomTypes,newRoom,readRoom} from './opzioni.js'
import {roomCheck} from './collisioni.js'
import {join,button,press,num,pick,input,grid,row,bar,notice,table,patch,applyButton,toolDialog} from './strumenti-ui.js'

const itemFor=(type,r)=>{
  const [w,h,d,y]=({door:[900,2080,900,0],window:[1250,1150,520,930],heater:[900,620,160,80],pipe:[110,r.h,110,0],
    island:[1500,920,900,0],wall:[300,r.h,210,0],socket:[150,130,100,1100],other:[450,980,400,0]})[type]
  return {type,name:roomTypes[type],x:Math.max(0,Math.round((r.w-w)/2)),y,z:type==='island'?1200:0,w,h,d}
}
function sketch(r,ctx,selected,hits,elevation=false){
  const W=Math.min(720/Math.max(1,r.w+Math.abs(r.left)+Math.abs(r.right)),252/Math.max(1,elevation?r.h+Math.abs(r.slope):r.d))
  const x=n=>round((n+Math.max(0,-r.left))*W),z=n=>round((elevation?r.h+Math.max(0,r.slope)-n:n)*W)
  const corners=elevation?[[0,0],[0,r.h],[r.w,r.h+r.slope],[r.w,0]]:[[0,0],[r.w,0],[r.w+r.right,r.d],[r.left,r.d]]
  const blocks=[],labels=[],reserved=[]
  // In prospetto la proiezione di un ostacolo può sovrapporsi ai moduli
  // pur essendo sul lato opposto della stanza. Dai priorità ai codici.
  function labelAt(text,x,y,w,h,color='#103040',font=11){
    const width=text.length*font*.65+3,height=font+2
    if(w<width||h<height)return
    const cx=x+w/2,cy=y+h/2
    for(const [u,v] of [[cx,cy],[cx,y+height/2],[cx,y+h-height/2],[x+width/2,cy],[x+w-width/2,cy]]){
      if(reserved.some(r=>Math.abs(u-r.u)<(width+r.w)/2&&Math.abs(v-r.v)<(height+r.h)/2))continue
      reserved.push({u,v,w:width,h:height})
      labels.push('<text x="'+round(u)+'" y="'+round(v+font*.34)+'" text-anchor="middle" font-size="'+font+'" stroke="#fff" stroke-width="1.8" paint-order="stroke" fill="'+color+'">'+esc(text)+'</text>')
      break
    }
  }
  const box=(px,pz,w,d,label,fill,id)=>{
    const y=Math.min(z(pz),z(pz+d))
    labelAt(label,x(px),y,w*W,d*W)
    blocks.push(`<g data-move="${id}"><rect x="${x(px)}" y="${y}" width="${Math.max(1,w*W)}" height="${Math.max(1,d*W)}" fill="${fill}" fill-opacity=".7" stroke="#355563" stroke-width="1"/>
      <title>${esc(label)}</title></g>`)
  }
  for(const u of ctx.units){
    box(r.x+u.x,elevation?r.y+u.y:r.z+(u.z||0),u.q.w,elevation?u.q.h:u.q.d,u.id||'Mobile',u.y?'#8babc0':'#80cec3','mobile')
  }
  // I moduli sono allineati sul dorso. Per piano e apparecchi Z ha
  // invece origine nel modello e va riportata sulla parete rilevata.
  const outline=(o,code,stroke,dashed)=>{
    const [X,Y,Z]=o.xyz,[a,b,d]=o.size
    const x0=x(r.x+X),y0=elevation?z(r.y+Y+b):z(r.z+ctx.model.D+ctx.model.rear+Z)
    const w=a*W,h=(elevation?b:d)*W
    if(!dashed)labelAt(code,x0,y0,w,h,stroke,10)
    blocks.push(`<g data-move="mobile"><title>${esc(code+' · '+o.name)}</title>
      <rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="none" stroke="${stroke}" stroke-width="1.6" ${dashed?'stroke-dasharray="5 2"':''}/>
      </g>`)
  }
  for(const top of ctx.common||ctx.worktops||[])outline(top,top.id,'#0a7066',true)
  for(const a of ctx.model.devices||[])if((elevation||a.part)&&a.kind!=='hood')outline(a,a.id,'#7c471e',false)
  for(const [i,b] of r.items.entries()){
    const id='LO'+(i+1)
    box(b.x,elevation?b.y:b.z,b.w,elevation?b.h:b.d,id,hits.some(h=>h.b===id)?'#fc654e':i===selected?'#f5b343':'#e2c892',i)
  }
  const w=(r.w+Math.abs(r.left)+Math.abs(r.right))*W,h=(elevation?r.h+Math.abs(r.slope):r.d)*W
  return `<svg xmlns="http://www.w3.org/2000/svg" class="ix-map" viewBox="-25 -25 ${w+50} ${h+52}" role="img" data-scale="${W}" aria-label="${elevation?'Prospetto':'Pianta del locale'}">
    <polygon points="${corners.map(([a,b])=>[x(a),z(b)].join(',')).join(' ')}" stroke="#42565f" stroke-width="2.2" fill="white"/>
    ${blocks.join('')}<g pointer-events="none">${labels.join('')}</g><text x="${w/2}" y="-10" text-anchor="middle" font-size="11">${elevation?'Prospetto':'Parete di fondo'} · ${fmt(r.w)} mm</text>
    <text x="${w/2}" y="${h+18}" text-anchor="middle" font-size="11">${elevation?'Pavimento':'Verso il fronte'}</text></svg>`
}

export function roomSheet(ctx,room=ctx.file.room){
  const r=readRoom(room),hits=roomCheck(ctx.model,r)
  const title='Rilievo · '+ctx.file.name
  const cols=['ID','Elemento','X','Y','Z','Larghezza','Altezza','Profondità']
  const line=(id,label,...dims)=>[id,label,...dims.map(fmt)]
  const data=ctx.units.map(u=>line(u.id||'M',u.q.name,r.x+u.x,r.y+u.y,r.z+(u.z||0),u.q.w,u.q.h,u.q.d))
  for(const o of ctx.common||ctx.worktops||[])data.push(line(o.id,o.name,r.x+o.xyz[0],r.y+o.xyz[1],r.z+ctx.model.D+ctx.model.rear+o.xyz[2],...o.size))
  const obstacles=r.items.map((o,i)=>line('LO'+(i+1),o.name,o.x,o.y,o.z,o.w,o.h,o.d))
  const drawing=(elevation)=>'<section aria-label="'+(elevation?'Prospetto':'Pianta')+'">'+sketch(r,ctx,-1,hits,elevation)+'</section>'
  return '<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title>'+
    '<style>@page{size:A4 landscape;margin:11mm}body{font:13px system-ui,sans-serif;color:#1c3342;margin:0 auto;max-width:1080px}h1{font-size:23px}.plans{display:flex;align-items:center;gap:2%}section{width:49%}svg{width:100%;max-height:75mm}table{border-collapse:collapse;width:100%}td,th{font-size:12px;text-align:right;padding:5px;border-bottom:1px solid #a1b3b9}td:nth-child(-n+2),th:nth-child(-n+2){text-align:left}th{background:#edf3f3}tr,.plans{break-inside:avoid}h2{font-size:16px;break-after:avoid}thead{display:table-header-group}.ix-table{overflow-x:auto}@media print{svg{max-height:65mm}h1,h2,p{margin:5px 0}td,th{padding:3px 5px}body{font-size:12px}.ix-table{overflow:visible}}@media screen and (max-width:660px){.plans{display:block}section{width:100%}}</style>'+
    '<body><h1>'+esc(title)+'</h1><p>Origine nell’angolo posteriore sinistro sul pavimento. X verso destra, Y verso l’alto, Z verso il fronte. Quote in mm. Disegni fuori scala.</p>'+
    '<div class="plans">'+drawing(false)+drawing(true)+'</div>'+
    '<p>Verde · basi e piani tratteggiati. Azzurro · pensili. Marrone · apparecchi. In rosso le interferenze con gli ostacoli a frontali chiusi.</p>'+
    table(['Parete di fondo','Profondità','Altezza sinistra','Scarto X sinistro','Scarto X destro','Dislivello a destra'],[[r.w,r.d,r.h,r.left,r.right,r.slope].map(fmt)])+
    '<h2>Posizioni nel locale</h2>'+table(cols,[...data,...obstacles])+
    '<h2>Controllo a riposo</h2>'+(hits.length?table(['Parte','Con','Elemento','Interferenza mm'],hits.map(o=>[o.a,o.b,o.name,fmt(-o.space)])):
      '<p>Nessuno sconfinamento rilevato. Verifica le aperture nel simulatore.</p>')+
    '<p>Porte, finestre e spazi da lasciare liberi sono volumi rettangolari. Gli scarti delle pareti si riferiscono alle loro estremità anteriori. Verifica le misure sul posto.</p></body></html>'
}

export function surveyDialog(api,ctx){
  const r=structuredClone(ctx.file.room||newRoom(ctx.view,ctx.model.originY))
  let selected=r.items.length?0:-1,elevation=false
  const dim=(o,k,l)=>num((o===r?'':'item.')+k,l,o[k])
  function draw(){
    const item=r.items[selected]
    const html=grid(dim(r,'w','Parete di fondo')+dim(r,'d','Profondità locale')+dim(r,'h','Altezza a sinistra'))+
      grid(dim(r,'x','Mobile · X da sinistra')+dim(r,'z','Z dalla parete')+dim(r,'y','Y rialzo da terra'))+
      '<details><summary>Fuori squadra e soffitto inclinato</summary>'+
      notice('Inserisci lo scarto in X all’estremità anteriore delle due pareti laterali. Positivo verso destra. Lo scarto del soffitto si misura a destra, positivo verso l’alto.')+
      grid(dim(r,'left','Scarto parete sinistra')+dim(r,'right','Scarto parete destra')+dim(r,'slope','Scarto in altezza'))+'</details>'+
      row(press('plan','Pianta',!elevation)+press('elevation','Prospetto',elevation)+'<small>Trascina il mobile o un ostacolo.</small>')+
      '<div data-map></div><div data-live aria-live="polite"></div>'+
      row(pick('newType','Ostacolo o spazio da lasciare libero','wall',Object.entries(roomTypes))+button('add','Aggiungi'))+
      (item?'<hr>'+row(pick('object','Elemento',selected,r.items.map((b,i)=>[i,'LO'+(i+1)+' · '+b.name]))+input('item.name','Nome',item.name,48)+button('remove','Rimuovi','link'))+
        grid(dim(item,'x','X sinistra')+dim(item,'z','Z retro')+dim(item,'y','Y inferiore')+dim(item,'w','Larghezza')+dim(item,'d','Profondità')+dim(item,'h','Altezza')):'')+
      notice('Origine all’angolo posteriore sinistro sul pavimento. X verso destra, Z verso il fronte, Y verso l’alto. Porte e finestre sono volumi di rispetto rettangolari.')+
      bar((ctx.file.room?button('clear','Rimuovi rilievo','link'):'')+button('book','Scheda rilievo')+button('motion','Salva e simula')+applyButton('Salva rilievo'))
    const form=toolDialog(api,'Rilievo del locale','ixRoom',html,(cmd,el)=>{
      if(cmd==='change'){
        if(el.name==='object'){selected=+el.value;draw();return}
        if(el.name==='newType')return
        if(el.name.startsWith('item.'))patch({item},el);else patch(r,el)
        render();return
      }
      if(cmd==='book'){api.saveFile(' - Rilievo.html',roomSheet(ctx,r),'text/html;charset=utf-8',ctx.file.name);return}
      if(cmd==='save'||cmd==='motion'||cmd==='clear'){
        const q=structuredClone(ctx.file)
        if(cmd==='clear')delete q.room
        else q.room=readRoom(r)
        api.commit(q)
        if(cmd==='motion')api.motion(api.context())
        else api.close()
        return
      }
      if(cmd==='add'){
        if(r.items.length>=80)throw Error('Massimo 80 elementi.')
        r.items.push(itemFor(form.elements.newType.value,r));selected=r.items.length-1
      }else if(cmd==='remove'){
        r.items.splice(selected,1);selected=Math.min(selected,r.items.length-1)
      }else if(cmd==='plan'||cmd==='elevation')elevation=cmd==='elevation'
      draw()
      if(cmd==='add')document.querySelector('#ixRoom [name="item.name"]').focus()
    })
    function render(){
      const out=form.querySelector('[data-live]'),map=form.querySelector('[data-map]')
      try{
        const checked=readRoom(r),hits=roomCheck(ctx.model,checked)
        map.innerHTML=sketch(r,ctx,selected,hits,elevation)
        out.innerHTML=hits.length?notice(hits.length+' interferenze a riposo · '+hits.slice(0,6).map(a=>a.a+' / '+a.name+' · '+fmt(-a.space)+' mm').join(' · '),true):
          notice('Nessuno sconfinamento rilevato a frontali chiusi. Verifica anche la corsa.')
      }catch(e){out.innerHTML=notice(e.message,true);return}
      const svg=map.firstElementChild
      svg.onpointerdown=e=>{
        const group=e.target.closest('[data-move]')
        if(!group||e.button!==0)return
        e.preventDefault();svg.setPointerCapture(e.pointerId)
        const key=group.dataset.move,object=key==='mobile'?r:r.items[+key]
        const axis=elevation?'y':'z',X=object.x,Y=object[axis],s=+svg.dataset.scale
        const inv=svg.getScreenCTM().inverse(),point=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(inv),p=point(e)
        svg.onpointermove=ev=>{
          const a=point(ev),dx=a.x-p.x,dy=a.y-p.y
          object.x=Math.round(X+dx/s);object[axis]=Math.round(Y+dy/s*(elevation?-1:1))
          for(const g of svg.querySelectorAll('[data-move="'+key+'"]'))g.setAttribute('transform','translate('+dx+','+dy+')')
        }
        svg.onpointerup=svg.onpointercancel=()=>{if(key!=='mobile')selected=+key;draw()}
      }
    }
    render()
  }
  draw()
}
