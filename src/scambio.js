import {boxGeometry,cleatGeometry,grooveGeometry} from './geometria.js'
import {machinedGeometry,tenonGeometry} from './incastri.js'
import {round} from './misure.js'
import {allPockets} from './ferramenta.js'

// Il profilo base è quello storico per la ricostruzione parametrica.
// I due profili di officina mantengono separati pannelli e ferramenta.
export function exportOBJ(m,mode='panels'){
  if(!['panels','mortises','assembly'].includes(mode))throw Error('Formato OBJ non valido.')
  if(mode!=='panels'&&!m.tenons?.length&&!m.holes?.length&&!m.notches?.length&&!m.parts.some(o=>o.bevel||o.cutouts?.length))throw Error('Mancano lavorazioni valide per il modello lavorato.')
  const out=['# Incastro | mm | Y up | front +Z']
  let count=0
  function add(id,center,geo){
    out.push('o '+id)
    const vertices=geo.attributes.position.array
    const ids=[],known=new Map()
    for(let i=0;i<vertices.length;i+=3){
      const v=center.map((x,k)=>round(x+vertices[i+k])).join(' ')
      if(!known.has(v)){known.set(v,++count);out.push('v '+v)}
      ids.push(known.get(v))
    }
    const index=geo.index.array
    for(let i=0;i<index.length;i+=3)
      out.push('f '+ids[index[i]]+' '+ids[index[i+1]]+' '+ids[index[i+2]])
    geo.dispose()
  }
  for(const part of m.parts){
    const holes=mode!=='panels'&&!part.bevel?allPockets(m,part.id):[]
    const geo=part.bevel?cleatGeometry(part):
      holes.length||part.cutouts?.length||mode!=='panels'&&part.notches?.length?machinedGeometry(part,part.channel||m.groove,holes):
      part.groove?grooveGeometry(part,part.channel||m.groove,false):boxGeometry(part.size)
    add(part.id,part.xyz.map((x,k)=>x+part.size[k]/2),geo)
  }
  if(mode==='assembly')for(const o of m.tenons||[])add('DOMINO_'+o.id,o.center,tenonGeometry(o))
  return out.join('\n')+'\n'
}

// Anche i nomi importati sono testo per il foglio di calcolo.
const csvValue=x=>typeof x==='string'&&/^\s*[=+@-]/u.test(x)&&!/^[-+]?\d+(?:[,.]\d+)?$/.test(x)?"'"+x:String(x)
export const encodeCSV=rows=>'\ufeff'+rows.map(row=>row.map(x=>'"'+csvValue(x).replaceAll('"','""')+'"').join(';')).join('\r\n')
