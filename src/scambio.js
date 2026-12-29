import {eachFitting} from './engine/detail-solids.js'
import {handleGeometry} from './maniglie3d.js'
import {handleParts} from './maniglie.js'
import {Vector3} from 'three'
import {boxGeometry,cleatGeometry,grooveGeometry} from './geometria.js'
import {machinedGeometry,tenonGeometry} from './incastri.js'
import {round} from './misure.js'
import {explodedOffsets,betweenPanels} from './esploso.js'
import {placedComponents} from './kit3d.js'
import {connectorGeometry} from './connettori3d.js'
import {allPockets} from './ferramenta.js'

// Il profilo base è quello storico per la ricostruzione parametrica.
// I profili di officina mantengono separati pannelli e ferramenta.
export function exportOBJ(m,mode='panels',project){
  if(m.detailIssue)throw Error('Dettagli sospesi · '+m.detailIssue)
  if(!['panels','mortises','assembly','exploded'].includes(mode))throw Error('Formato OBJ non valido.')
  const handles=m.parts.some(o=>o.handle)&&['assembly','exploded'].includes(mode)
  if(!handles&&mode!=='panels'&&!m.tenons?.length&&!m.holes?.length&&!m.notches?.length&&!m.connectors?.cuts.length&&!m.parts.some(o=>o.operations||o.bevel||o.recess||o.mitres?.length||o.cutouts?.length))throw Error('Mancano lavorazioni valide per il modello lavorato.')
  const offsets=mode==='exploded'?explodedOffsets(m,project):null
  const hardware=mode==='assembly'||!!offsets
  const out=['# Incastro | mm | Y up | front +Z']
  if(offsets)out.push('# Vista esplosa - posizioni illustrative, non usare per le quote di montaggio')
  if(handles)out.push('# Maniglie schematiche senza forature')
  if(hardware&&m.connectors?.groups.length)out.push('# Connettori smontabili schematici - corpi separati per kit e componente')
  if(mode!=='panels')for(const h of m.connectors?.pockets||[]){
    const depth=h.through?'passante':h.estimated?'fondo indicativo - verificare la battuta':h.depth+' mm'
    out.push('# '+h.id+' '+h.part+' '+h.side+' | '+h.job+' | '+depth)
  }
  let count=0
  const point=new Vector3()
  function add(id,center,geo,pose){
    out.push('o '+id)
    const vertices=geo.attributes.position.array
    const ids=[],known=new Map()
    for(let i=0;i<vertices.length;i+=3){
      if(pose)point.fromArray(vertices,i).applyMatrix4(pose)
      else point.fromArray(vertices,i).add(center)
      const v=round(point.x)+' '+round(point.y)+' '+round(point.z)
      if(!known.has(v)){known.set(v,++count);out.push('v '+v)}
      ids.push(known.get(v))
    }
    const index=geo.index.array
    for(let i=0;i<index.length;i+=3)
      out.push('f '+ids[index[i]]+' '+ids[index[i+1]]+' '+ids[index[i+2]])
    if(!pose)geo.dispose()
  }
  for(const part of m.parts){
    const holes=mode!=='panels'&&!part.bevel?allPockets(m,part.id):[]
    const geo=part.bevel?cleatGeometry(part):
      holes.length||part.operations||part.routes?.length||part.recess||part.mitres?.length||part.cutouts?.length||mode!=='panels'&&part.notches?.length?machinedGeometry(part,part.channel||m.groove,holes):
      part.groove?grooveGeometry(part,part.channel||m.groove,false):boxGeometry(part.size)
    const shift=offsets?.panels.get(part.id).toArray()
    const center=new Vector3(...part.xyz.map((x,k)=>x+part.size[k]/2+(shift?.[k]||0)))
    add(part.id,center,geo)
    if(hardware)eachFitting(part,(g,s,id)=>add(id,center,g))
  }
  if(hardware){
    if(handles)for(const panel of m.parts)if(panel.handle)for(const item of handleParts(panel)){
      const shift=offsets?.panels.get(panel.id).toArray()
      add(item.id,new Vector3(...item.xyz.map((x,k)=>x+item.size[k]/2+(shift?.[k]||0))),handleGeometry(item))
    }
    for(const o of m.tenons||[]){
      const joint=m.joints[o.joint]
      const delta=offsets&&betweenPanels(offsets,joint.edge,joint.face).toArray()
      add('DOMINO_'+o.id,new Vector3(...o.center.map((x,i)=>x+(delta?.[i]||0))),tenonGeometry(o))
    }
    const shapes=new Map()
    for(const part of placedComponents(m.connectors,offsets)){
      out.push('# Componente '+part.hole+' | '+part.part+' | '+part.label)
      const key=JSON.stringify(part.shape)
      if(!shapes.has(key))shapes.set(key,connectorGeometry(part.shape))
      add(part.id,null,shapes.get(key),part.matrix)
    }
    for(const geo of shapes.values())geo.dispose()
  }
  return out.join('\n')+'\n'
}

// Anche i nomi importati sono testo per il foglio di calcolo.
const csvValue=x=>typeof x==='string'&&/^\s*[=+@-]/u.test(x)&&!/^[-+]?\d+(?:[,.]\d+)?$/.test(x)?"'"+x:String(x)
export const encodeCSV=rows=>'\ufeff'+rows.map(row=>row.map(x=>'"'+csvValue(x).replaceAll('"','""')+'"').join(';')).join('\r\n')
