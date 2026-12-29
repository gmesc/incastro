import {fmt} from './misure.js'
import {faceLoop} from './profilo-presa.js'
import {bounds} from './dettagli.js'
import {plane} from './engine/detail-solids.js'
import {esc} from './shop-dati.js'
const axes='XYZ'
const kinds={add:'Prolunga',remove:'Asporta',item:'Applica'}
export const refs='Origine sul pezzo in opera, a sinistra, in basso e sul retro del corpo iniziale. X a destra, Y in alto, Z verso il fronte. Quote in mm.'
const shopShapes=op=>op.solids.filter(v=>!v.illustration)
export function solidLine(a){
  if(a.mark)return 'Segna il centro · X '+fmt(a.mark[0])+' · Z '+fmt(a.mark[1])+' · senza foratura'
  const [u,v]=plane(a.axis),[x,y,X,Y]=bounds(a.loop)
  const span=(i,a,b)=>axes[i]+' '+fmt(a)+'…'+fmt(b)
  return [kinds[a.kind]+(a.taper?' a 45° · lato largo a Z '+fmt(a.lo):''),span(u,x,X),span(v,y,Y),span(a.axis,a.lo,a.hi)].join(' · ')
}
export const detailNote=op=>op.title+' · '+op.note+' '+shopShapes(op).map(solidLine).join(' | ')
// Un vertice per riga. L'ultimo segmento torna al primo punto del profilo.
export function profileRows(m){
  if(m.detailIssue)throw Error('Dettagli sospesi · '+m.detailIssue)
  const rows=[['Pezzo','Dettaglio','Operazione','Profilo chiuso','Azione','Asse','Da mm','A mm','U','V','Vertice','U mm','V mm','Extra A inizio mm','Extra A fine mm','Riferimento','Note']]
  // I primi 17 campi restano leggibili dagli strumenti precedenti.
  // Una forma inclinata riporta i vertici su entrambe le facce.
  const taper=m.parts.some(o=>o.operations?.some(op=>op.solids.some(s=>s.taper)))
  const val=n=>Number(n.toFixed(5))
  if(taper)rows[0].push('U mm alla quota A','V mm alla quota A')
  for(const o of m.parts)for(const [i,op] of (o.operations||[]).entries()){
    const extra=o.detailExtension||[0,0]
    const row=[o.id,op.title,i+1]
    if(!shopShapes(op).length)rows.push([...row,'','Montaggio',...Array(8).fill(''),...extra,refs,op.note])
    for(const [j,s] of shopShapes(op).entries()){
      if(s.mark){
        rows.push([...row,j+1,'Centro senza foratura','Y',0,0,'X','Z',1,...s.mark.map(val),...extra,refs,op.note])
        continue
      }
      const [u,v]=plane(s.axis)
      const far=faceLoop(s)
      for(const [k,[x,y]] of s.loop.entries())rows.push([...row,j+1,s.taper?'Asporta a 45°':kinds[s.kind],axes[s.axis],val(s.lo),val(s.hi),axes[u],axes[v],k+1,val(x),val(y),...extra,k?'':refs,k?'':op.note,
        ...(taper?far[k].map(val):[])])
    }
  }
  if(taper)for(const row of rows)while(row.length<rows[0].length)row.push('')
  return rows
}
export function detailPages(o){
  return (o.operations||[]).flatMap(op=>{
    const groups=[]
    const shapes=shopShapes(op)
    for(const axis of new Set(shapes.map(s=>s.axis))){
      const all=shapes.filter(s=>s.axis===axis)
      for(let i=0;i<all.length;i+=9)groups.push({axis,all,rows:all.slice(i,i+9),op,i})
    }
    if(!groups.length)groups.push({op,axis:o.kind==='H'?1:o.kind==='V'?0:2,rows:[],all:[],i:0})
    return groups
  })
}
export function detailSVG(o,{axis,all,rows,op,i},page){
  const [u,v]=plane(axis),W=o.size[u],H=o.size[v]
  const [x,y,X,Y]=bounds([[0,0],[W,H],...all.flatMap(a=>a.loop)])
  const k=Math.min((rows.length?376:750)/(X-x),231/(Y-y)),center=rows.length?230:480
  const text=(x,y,s,size=15,weight=450)=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" font-weight="'+weight+'">'+esc(s)+'</text>'
  const poly=(a,scale)=>'<polygon points="'+a.loop.map(p=>p.join(',')).join(' ')+'" fill="'+({remove:'#f9bea8',add:'#94d2bd',item:a.color})[a.kind]+'" fill-opacity=".72" stroke="#154455" stroke-width="'+1.15/scale+'"/>'+
    (a.taper?'<polygon points="'+faceLoop(a).map(p=>p.join(',')).join(' ')+'" stroke="#004c77" stroke-dasharray="'+4/scale+' '+3/scale+'" stroke-width="'+1.4/scale+'" fill="none"/>':'')
  function enlarged(){
    if(!rows.length)return ''
    const [l,b,r,t]=bounds(rows.flatMap(a=>a.loop))
    const z=Math.min(370/(r-l),231/(t-b)),cx=665-(l+r)*z/2,cy=283+(t+b)*z/2
    const labels=rows.map((s,j)=>{
      const [x,y,X,Y]=bounds(s.loop)
      return {id:i+j+1,x:cx+z*(x+X)/2,y:cy-z*(y+Y)/2}
    }).sort((a,b)=>a.y-b.y||b.x-a.x)
    let last=144
    const calls=labels.map(({x,y,id},idx)=>{
      const end=Math.min(397-27*(labels.length-1-idx),Math.max(last+27,y))
      last=end
      return '<path d="M'+x+' '+y+' L866 '+end+' H890" fill="none" stroke="#326976"/>'+
        '<circle cx="'+x+'" cy="'+y+'" r="2" fill="#326976"/>'+
        '<circle cx="903" cy="'+end+'" r="12" fill="#194552"/>'+
        '<text x="903" y="'+(end+4.5)+'" text-anchor="middle" fill="white" font-size="12">'+id+'</text>'
    }).join('')
    return '<path stroke="#bccdd0" d="M445 135V416"/>'+text(475,151,'Profili della pagina · scala indipendente',15,650)+
      '<g transform="translate('+cx+' '+cy+') scale('+z+' '+(-z)+')">'+rows.map(a=>poly(a,z)).join('')+'</g>'+calls
  }
  const lines=op.note.match(/.{1,95}(?:\s|$)/g)||[]
  const stock=[o.a,o.b,o.t].map(fmt).join(' × ')
  const caption=(page?('Tavola '+page.number+'/'+page.total+'    ·    '):'')+'A × B × s    '+stock+' mm'
  return '<svg xmlns="http://www.w3.org/2000/svg" class="tp-paper" role="img" aria-label="'+esc(op.title)+'" viewBox="0 0 960 680" style="width:100%;height:auto;background:white" fill="#193742" font-family="Arial,sans-serif">'+
    '<text x="928" y="33" font-size="15" font-weight="600" text-anchor="end">'+esc(caption)+'</text>'+
    text(32,34,o.id+'   /   '+op.title+'   ·   piano '+axes[u]+axes[v],22,650)+
    text(32,59,refs,12)+lines.slice(0,3).map((s,i)=>text(32,84+i*17,s)).join('')+
    text(32,151,'Pezzo · '+axes[u]+' '+fmt(W)+' × '+axes[v]+' '+fmt(H),15,650)+
    '<g transform="translate('+(center-(X+x)*k/2)+' '+(283+(Y+y)*k/2)+') scale('+k+' '+(-k)+')">'+
    '<rect width="'+W+'" height="'+H+'" stroke="#2b4856" stroke-width="'+1.5/k+'" fill="#f3e7d2"/>'+
    all.map(a=>poly(a,k)).join('')+'</g>'+enlarged()+
    text(32,443,'Asse orizzontale '+axes[u]+'  ·  verticale '+axes[v]+'  ·  profondità '+axes[axis]+'  /  estremi del profilo e intervallo di lavorazione',14,600)+
    rows.map((s,j)=>text(32,468+j*21,(i+j+1)+'    '+solidLine(s),15)).join('')+
    text(32,665,'Controlla accoppiamento, ferramenta, accessibilità e utensile su campione. Disegno fuori scala.',14)+'</svg>'
}
