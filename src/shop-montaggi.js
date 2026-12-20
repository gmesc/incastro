import {usage,mountingSize,mountingType,cupPattern,insertionPattern,firstScrew,targetName} from './shop-progetto.js'
import {fmt} from './misure.js'

// Il catalogo identifica l'articolo. Gruppi, fori e corse provengono sempre
// dalla geometria verificata del progetto, mai dal numero di confezioni.
const noSeat={
  hinge:'Manca un’anta con foratura della tazza in questo vano.',
  guide:'Mancano le forature di una guida in questo vano.',
  hanger:'Servono i prefori delle attaccaglie di un pensile a binario.',
  rail:'Configura una sospensione a binario metallico.',
  peg:'Nessuna mortasa DOMINO della misura indicata.',
  pin:'Mancano le posizioni dei fori dei reggipiani.',
  flap:'Mancano gli attacchi e l’asse della ribalta.',
  connector:'Le lavorazioni di questo connettore non sono definite.'
}
const side=s=>s==='sx'?'sinistra':'destra'
function seats(p,m,a,r,holes){
  const {kind,target}=r,places=[],notes=new Set()
  const note=s=>notes.add(s)
  const [size,depth]=r.size||mountingSize(a)||[]
  const mode=r.mount||mountingType(a)
  const same=(i,part)=>target==='vano'+(i+1)||target===part
  const at=group=>holes.get(group)||[]
  let reason=noSeat[kind]||'Nessuna posizione di montaggio definita.'
  const add=(key,label,part='',extra={})=>places.push({key,label,part,holes:at(key),...extra})
  if(kind==='peg'){
    for(const t of m.tenons)if(t.d===size&&t.length===depth)
      add(t.id,'G'+(t.joint+1)+' · tassello '+(t.index+1),'',{center:t.center})
  }else if(m.hardwareIssues?.length){
    reason='Forature sospese. Correggi gli avvisi nell’editor.'
  }else if(kind==='connector'){
    for(const h of m.holes)if(h.kind==='threaded'&&h.articleId===a.id){
      const board=m.parts.find(o=>o.id===h.part)
      add(h.group,h.part+' · U '+fmt(h.u)+' / V '+fmt(h.v),h.part,{movable:!!board?.drawer||board?.role==='door'})
    }
    if(places.length)note('Usa diametro e profondità della sede nella tavola. Verifica il materiale con un campione.')
  }else if(kind==='hinge'){
    const pattern=a.raw&&cupPattern(a),insert=insertionPattern(a)
    const cupDiameter=size||a.raw?.dimensioni?.diametro_scodellino_mm
    const maxAngle=a.raw?.estensione_o_apertura?.angolo_apertura_gradi
    for(const h of m.hinges){
      if(!same(h.bay,h.door))continue
      const cup=at(h.group).find(o=>o.kind==='cup')
      if(!cup)continue
      if(mode&&mode!==(p.bays[h.bay].fronts?.door||'overlay')){reason='Posa dell’anta diversa dalla scheda.';continue}
      if(cupDiameter&&cupDiameter!==h.d){reason='Diametro della tazza diverso da quello della scheda.';continue}
      if(Number.isFinite(maxAngle)&&p.bays[h.bay].hinge?.angle>maxAngle)note('Apertura oltre i '+fmt(maxAngle)+'° della scheda.')
      if(depth&&cup.depth!==depth)note('Profondità tazza nel modello '+fmt(cup.depth)+' mm, in scheda '+fmt(depth)+' mm.')
      if(insert&&at(h.group).some(o=>o.kind==='fix'&&(o.d!==insert.d||o.depth!==insert.depth)))
        note('Fori di espansione in scheda Ø '+fmt(insert.d)+' × '+fmt(insert.depth)+' mm. Verifica il profilo.')
      if(pattern){
        const screws=at(h.group).filter(o=>o.kind==='fix')
        if(screws.length!==2||Math.abs(Math.abs(screws[0].v-screws[1].v)-pattern.pitch)>.001||
          screws.some(o=>Math.abs(Math.abs(o.u-cup.u)-pattern.offset)>.001))note('Schema delle viti tazza diverso dalla scheda.')
      }
      add(h.group,h.door+' · '+fmt(cup.v)+' mm',h.door,{dir:h.dir})
    }
  }else if(kind==='guide'){
    for(const g of m.slides){
      if(!same(g.bay,g.board)||!at(g.group).length)continue
      if(mode==='lateral'&&g.hidden){reason='Configura le guide laterali in questo vano.';continue}
      if(mode==='concealed'&&!g.hidden){reason='Configura le guide a scomparsa in questo vano.';continue}
      if(size&&size!==g.length){reason='Lunghezza della guida diversa da quella del modello.';continue}
      const stroke=a.raw?.estensione_o_apertura?.corsa_estrazione_mm
      if(Number.isFinite(stroke)&&stroke!==g.travel)note('Corsa nel modello '+fmt(g.travel)+' mm, in scheda '+fmt(stroke)+' mm.')
      const first=a.raw&&firstScrew(a)
      if(first&&!at(g.group).some(h=>h.kind==='case'&&h.u===first))note('Prima vite diversa dalla scheda.')
      if(first&&at(g.group).filter(h=>h.kind==='case').length===1)note('Un solo foro sul fianco. Verifica lo schema completo.')
      add(g.group,'Cassetto '+g.drawer+' · '+side(g.hand),g.board,{dir:g.dir})
    }
  }else if(m.mount?.mode==='rail'&&target==='mobile'){
    if(kind==='hanger')for(const key of ['AS','AD']){
      if(!at(key).length)continue
      if(size&&at(key).some(h=>h.d!==size))note('Diametro dei fori del fianco diverso dalla scheda.')
      add(key,key==='AS'?'Attaccaglia sinistra':'Attaccaglia destra','',{dir:key==='AS'?1:-1})
    }
    if(kind==='rail'){
      if(size&&size<m.mount.span)reason='Barra più corta del binario previsto.'
      else if(m.mountBoxes.some(o=>o.kind==='rail'))add('BM','Binario a parete','',{wall:m.mount.wallPoints?.length||0})
    }
  }
  return {places,note:[...notes].join(' '),reason:places.length?'':reason}
}
export function installations(p,m,library=[]){
  const holes=new Map(),rows=[],byId=new Map(library.map(a=>[a.id,a]))
  for(const h of m.holes){
    if(!holes.has(h.group))holes.set(h.group,[])
    holes.get(h.group).push(h)
  }
  const append=(a,r)=>{
    const {id,kind,maker,code,name}=r.offer||a
    if(!kind||kind==='board')return
    const {target,label,profile}=r
    const data=seats(p,m,a||r.offer,{kind,target,size:r.offer?.size,mount:r.offer?.mount},holes)
    rows.push({id,kind,target,label,maker,code,name,profile:!!profile,...data})
  }
  for(const [id,refs] of usage(p,m,library))for(const ref of refs)
    if(ref.profile&&!ref.device)append(byId.get(id),ref)
  for(const offer of p.fittings||[])append(byId.get(offer.id),{offer,target:offer.target,
    label:targetName(m,offer.target)})
  return rows
}

// Su una stessa sede l'ultimo acquisto prevale sul profilo riconosciuto.
// Per esaminare un'alternativa si può isolarla senza cambiare la distinta.
export function installedMap(rows,prefix=''){
  const map=new Map()
  for(const row of rows)for(const place of row.places)map.set(prefix+place.key,row)
  return map
}
