import {wallTarget,wallGuess,wallTitles,wallText} from './pdfpensili.js'
import {fmt} from './misure.js'
import {project,mmPoint} from './pdfsagome.js'

const val='[+-]?\\d{1,4}(?:[.,]\\d{1,3})?'
const re=expr=>new RegExp(expr.replaceAll('~','('+val+')'),'i')
const num=s=>Number(String(s).replace(',','.'))
const clean=s=>s.normalize('NFKC').toLowerCase().replace(/[−–—]/g,'-').replace(/[⌀∅]/g,'ø').replace(/\s+/g,' ').trim()
const pairText=([u,v])=>fmt(u)+(v?'/'+fmt(v):'')
const centers=points=>points.map(pairText).join(' ')
export const metric=n=>fmt(Math.round(n*100)/100)
export const targets={hanger:'Attaccaglia · fianco',rail:'Binario pensile · parete',backcut:'Scassi schiena · pensile',case:'Binario sul mobile',box:'Binario sulla sponda',clip:'Clip sotto il fondo',hook:'Gancio sul retro',fix:'Viti tazza',plate:'Basetta',cup:'Tazza'}
export const prefixes={case:'r.case',box:'r.box',clip:'c.clip',hook:'c.hook',fix:'h.fix',plate:'h.plate',cup:'h.cup'}
export const titleOf={...wallTitles,
  'c.notchW':'Larghezza scasso','c.notchH':'Altezza scasso','c.notchOffset':'Rientro scasso',
  'c.hookX':'Gancio dal lato','c.hookY':'Gancio dal basso','c.rise':'Rialzo del fondo',
  'r.length':'Lunghezza guida','r.setback':'Arretramento guida','r.railH':'Altezza guida',
  'h.rim':'Bordo tazza','h.fixPitch':'Interasse viti tazza','h.platePitch':'Interasse basetta',
  'h.plateSetback':'Basetta dal retro dell’anta','h.fixOffset':'Scarto viti tazza',
  'hinge.minGap':'Fuga minima lato cerniera','hinge.insetShift':'Correzione basetta a filo',
  'hinge.plateFront':'Ingombro basetta verso l’anta','guide.minReveal':'Fuga minima frontale cassetto',
  'spec.maxKg':'Portata dichiarata (kg)','spec.minT':'Spessore minimo','spec.maxT':'Spessore massimo',
  'spec.maxOpen':'Apertura o corsa massima','spec.price':'Prezzo (CHF)'
}
for(const [key,name] of Object.entries(prefixes)){
  titleOf[name+'Holes']=targets[key]+' · centri'
  titleOf[name+(key==='cup'?'':'D')]=targets[key]+' · Ø'
  titleOf[name+'Depth']=targets[key]+' · profondità'
}
export function textLines(content,viewport){
  const words=content.items.filter(q=>q.str?.trim()&&q.transform).map(q=>{
    const [x,y]=project(viewport.transform,q.transform[4],q.transform[5])
    return {x,y,s:q.str.trim(),height:q.height||8}
  }).sort((a,b)=>a.y-b.y||a.x-b.x)
  const rows=[]
  for(const w of words.slice(0,30000)){
    const last=rows.at(-1)
    if(!last||w.y-last[0].y>Math.max(1.2,Math.min(3,w.height*.24)))rows.push([w])
    else last.push(w)
  }
  return rows.map(line=>line.sort((a,b)=>a.x-b.x).map(w=>w.s).join(' ').slice(0,650))
}
const dim=/scass\w*|intagli\w*|tacc[ah]\w*|notch\w*|cut[ -]?out|ausklink\w*|aussparung\w*|encoche\w*/i
function family(text,fallback){
  if(/clip|locking device|kupplung|agganc.*anter/.test(text))return 'clip'
  if(/ganc|hook|haken|crochet/.test(text))return 'hook'
  if(/basett|montageplatte|mounting plate|piastr/.test(text))return 'plate'
  if(/vit[ie].*(tazza|cernier)|cup screw|befestigung.*topf/.test(text))return 'fix'
  if(/tazza|cup\b|topf/.test(text))return 'cup'
  if(/spond|drawer side|schubkasten/.test(text))return 'box'
  if(/mobil|fianc|cabinet|carcass|korpus/.test(text))return 'case'
  return fallback
}
const labelX='(?:\\bx\\b|\\bu\\b|dal lato|dal bordo|dal fronte|from front|von vorne|horizontal)'
const labelY='(?:\\by\\b|\\bv\\b|dal basso|from bottom|von unten|vertical)'
const diameter='(?:ø|diametro|diameter|bohrdurchmesser|dia\\.)\\s*[:=]?\\s*~'
const depth='(?:prof(?:ondit[àa])?\\.?|depth|tiefe|deep|profond[eu]+r)\\s*[:=]?\\s*~'
const keyValue=(label,line)=>re(label+'\\s*[:=]?\\s*~').exec(line)?.[1]
const metricOnly=/\b(?:inches|inch|zoll|cm|pollici)\b|\d\s*["″]/
export function textSuggestions(lines,defaultTarget){
  defaultTarget??=wallGuess(lines.slice(0,100).join(' '))||'case'
  const wall=wallTarget(defaultTarget)
  const fields=[],groups=new Map(),scales=new Set()
  const add=(key,v,note)=>{
    if(v==null||(!Number.isFinite(num(v))&&!key.endsWith('Holes')))return
    const value=key.endsWith('Holes')?v:metric(num(v))
    if(!fields.some(q=>q.key===key&&q.value===value))fields.push({key,value,note,source:'testo'})
  }
  const point=(prefix,u,v,note)=>{
    if(!groups.has(prefix))groups.set(prefix,{points:[],note})
    const points=groups.get(prefix).points
    if(!points.some(([x,y])=>x===u&&y===v))points.push([u,v])
  }
  let table=null,section=defaultTarget
  for(const raw of lines.slice(0,3000)){
    if(fields.length>120)break
    const s=clean(raw),note=raw.slice(0,155)
    const scale=re('(?:scala|scale|maßstab|massstab|échelle)\\s*:?\\s*~\\s*[:/]\\s*~').exec(s)
    if(scale&&num(scale[1])>0&&num(scale[2])>0)scales.add(num(scale[2])/num(scale[1]))
    if(wall)continue
    if(metricOnly.test(s)){
      // Alcune schede riportano il valore metrico seguito dalla
      // conversione in pollici fra parentesi. Evita di usare la frazione.
      const notch=/^(\d{1,3}(?:[.,]\d+)?)\s*\([\d\s\-\/.,]+["″]\)\s*(?:minimum|min\.?)?\s*(?:rear |back )?notch\b/.exec(s)
      if(notch)add('c.notchW',notch[1],note)
      continue
    }
    if(/\b(?:x|u)\b.*\b(?:y|v)\b.*(?:ø|diam)/.test(s)&&!/\d/.test(s)){
      table={target:family(s,section),depth:/prof|depth|tiefe/.test(s)}
      continue
    }
    if(table){
      const items=s.match(new RegExp(val,'g'))?.map(num)||[],count=table.depth?4:3
      if(items.length>=count&&items.length<=count+1&&!/[a-z]/.test(s.replaceAll('mm',''))){
        const [u,v,d,z]=items.slice(-count),key=table.target,pre=prefixes[key]
        if(key==='hook'){add('c.hookX',u,note);add('c.hookY',v,note)}
        else if(key!=='cup')point(pre,u,v,note)
        add(pre+(key==='cup'?'':'D'),d,note);add(pre+'Depth',z,note)
        continue
      }
      table=null
    }
    const key=family(s,defaultTarget),pre=prefixes[key]
    if(!/\d/.test(s)){section=key;continue}
    if(dim.test(s)){
      const pair=re('~\\s*(?:mm)?\\s*[x×✕*]\\s*~').exec(s)
      if(pair){add('c.notchW',pair[1],note);add('c.notchH',pair[2],note)}
      const width=keyValue('(?:larghezza|width|breite)(?: (?:dello )?scasso)?',s)
      const height=keyValue('(?:altezza|height|höhe)(?: (?:dello )?scasso)?',s)
      add('c.notchW',width,note);add('c.notchH',height,note)
      add('c.notchOffset',keyValue('(?:rientro|offset|einzug|distanza dal lato)(?: scasso)?',s),note)
    }
    const weight=re('(?:portata|carico(?: max)?|load(?: capacity| rating)?|tragkraft|belastbarkeit)\\D{0,20}~\\s*kg').exec(s)
    if(weight)add('spec.maxKg',weight[1],note)
    const price=re('(?:prezzo|preis|price)\\s*[:=]?\\s*chf\\s*~').exec(s)||re('(?:prezzo|preis|price)\\s*[:=]?\\s*~\\s*chf\\b').exec(s)
    if(price)add('spec.price',price[1],note+' · per coppia o per cerniera da verificare')
    add('spec.maxOpen',keyValue('(?:corsa massima|max(?:imum)? travel|maximaler auszugsweg)',s),note)
    const thickness=re('(?:spessore|thickness|dicke|stärke)\\D{0,22}~\\s*(?:mm)?\\s*(?:-|a |to |bis |\\.\\.)\\s*~').exec(s)
    if(thickness){add('spec.minT',thickness[1],note);add('spec.maxT',thickness[2],note)}
    if(/apertura|opening angle|öffnungswinkel/.test(s)){
      const angle=re('~\\s*°').exec(s)
      if(angle)add('spec.maxOpen',angle[1],note)
    }
    add('r.length',keyValue('(?:lunghezza (?:nominale|guida)|nominal length|nennlänge|\\bnl\\b)',s),note)
    add('r.setback',keyValue('(?:arretramento guida|runner setback)',s),note)
    add('c.rise',keyValue('(?:rialzo (?:del )?fondo|bottom recess|bodenrücksprung)',s),note)
    add('hinge.minGap',keyValue('(?:fuga minima (?:lato )?cernier[ae]|minimum hinge gap|mindestfuge bandseite)',s),note)
    add('hinge.insetShift',keyValue('(?:correzione basetta (?:a filo|per anta interna)|inset plate correction)',s),note)
    add('hinge.plateFront',keyValue("(?:ingombro basetta verso (?:l[’'])?anta|plate projection toward door)",s),note)
    add('guide.minReveal',keyValue('(?:fuga minima frontale (?:del )?cassetto|minimum drawer front gap)',s),note)
    if(key==='cup')add('h.rim',keyValue('(?:bordo|distanza dal bordo|cup distance|topfabstand)',s),note)
    if(key==='plate')add('h.plateSetback',keyValue('(?:arretramento|dal fronte|setback)',s),note)
    if(['plate','fix','cup'].includes(key)){
      const pitch=re('(?:interasse|pitch|abstand)\\D{0,24}~').exec(s)
      if(pitch)add(key==='plate'?'h.platePitch':'h.fixPitch',pitch[1],note)
    }
    if(dim.test(s)&&!/(?:ganc|hook|haken|crochet)/.test(s))continue
    const d=re(diameter).exec(s)
    if(d)add(pre+(key==='cup'?'':'D'),d[1],note)
    if(d||/for[oi]|bohr|ganc|hook|tazza|cup|clip|hole|basett/.test(s))add(pre+'Depth',re(depth).exec(s)?.[1],note)
    const bore=d&&re(diameter+'\\s*(?:mm)?\\s*[x×✕]\\s*~').exec(s)
    if(bore)add(pre+'Depth',bore[2],note+' · Ø × profondità da confermare')
    const xy=bore?s.replace(bore[0],''):dim.test(s)?s.replace(re('~\\s*(?:mm)?\\s*[x×✕*]\\s*~'),''):s
    const x=keyValue(labelX,xy),y=keyValue(labelY,xy)
    if(key==='hook'){
      add('c.hookX',x,note);add('c.hookY',y,note)
      const pair=re('~\\s*[/×x]\\s*~').exec(s)
      if(pair&&!dim.test(s)&&!d&&/ganc|hook|haken|crochet/.test(s)&&!/[()]/.test(s)){
        add('c.hookX',pair[1],note);add('c.hookY',pair[2],note)
      }
    }else if(key!=='cup'){
      if(x&&y)point(pre,num(x),num(y),note)
      else if(!dim.test(s)&&/centr[io]|fori|foratura|hole[s ]|bohrungen|clip|posizioni|basetta|vit[i]/.test(s)){
        const segment=s.split(/ø|prof\.?|diam|mm\b|depth|tiefe|interasse|pitch|abstand/)[0]
        const seq=segment.match(/(?:^|[\s:=])(-?\d{1,4}(?:[.,]\d{1,2})?(?:\/[+-]?\d{1,4}(?:[.,]\d{1,2})?)?(?:[\s;]+[+-]?\d{1,4}(?:[.,]\d{1,2})?(?:\/[+-]?\d{1,4}(?:[.,]\d{1,2})?)?)*)\s*$/)
        if(seq&&(seq[1].includes('/')||/[\s;]/.test(seq[1])||/centr[oi]|position/.test(segment)))
          for(const token of seq[1].split(/[\s;]+/)){
            const [a,b=0]=token.split('/').map(num)
            point(pre,a,b,note)
          }
      }
    }
  }
  for(const [pre,{points,note}] of groups)if(points.length&&points.length<=16)add(pre+'Holes',centers(points),note)
  return {fields:wall?wallText(lines,defaultTarget):fields,ratio:scales.size===1?[...scales][0]:0}
}

// Le coordinate grafiche vengono proposte solo dopo aver definito la scala.
// La quota V dei binari è lo scarto dall'asse. Per il retro e la clip si
// usa il singolo lato selezionato perché Incastro produce il lato speculare.
export function geometryFields(shapes,settings){
  const {target,origin,ratio=0,reverse=false,down=wallTarget(target),selection}=settings,pre=prefixes[target]
  const mm=ratio*mmPoint,fields=[]
  if(!(mm>0&&Number.isFinite(mm)))return fields
  const add=(key,value,note)=>fields.push({key,value:typeof value==='string'?value:metric(value),note,source:'disegno'})
  const selected=q=>!selection||selection.has(q)
  const cuts=(wallTarget(target)?shapes.wallCuts??shapes.notches:shapes.notches).filter(selected),holes=shapes.circles.filter(selected)
  if(wallTarget(target)){
    const normalize=n=>num(metric(n*mm))
    if(target!=='rail')for(const n of cuts){
      const note='Scasso schiena · '+n.source
      add('a.cutW',n.w*mm,note);add('a.cutH',n.h*mm,note)
      const b=n.box
      if(!origin&&!b)continue
      const x=origin?Math.min(Math.abs(origin[0]-n.x),Math.abs(origin[0]-n.x-n.w)):Math.min(n.x-b.x,b.x1-n.x-n.w)
      const y=down?n.y-(origin?.[1]??b.y):(origin?.[1]??b.y1)-n.y-n.h
      add('a.cutSide',Math.max(0,x)*mm,note)
      add('a.cutTop',y*mm,note)
    }
    if(target!=='backcut'){
      const kind=target==='rail'?'a.rail':'a.plate',groups=new Map()
      for(const q of holes){
        const b=q.box
        add(kind+'D',q.d*mm,'Cerchio · '+q.source)
        if(!origin&&!b)continue
        const x=(q.x-(origin?.[0]??(reverse?b.x1:b.x)))*(reverse?-1:1)
        const y=(q.y-(origin?.[1]??(down?b.y:b.y1)))*(down?1:-1)
        const group=origin||b
        if(!groups.has(group))groups.set(group,new Map())
        const diameters=groups.get(group)
        // Il tratto della scansione fa variare il diametro apparente.
        // Sui vettori è possibile separare le serie per diametro esatto.
        const d=q.source==='immagine'?'':metric(q.d*mm)
        if(!diameters.has(d))diameters.set(d,[])
        diameters.get(d).push([normalize(x),normalize(y)])
      }
      for(const diameters of groups.values())for(const [d,points] of diameters){
        const axis=target==='rail'?0:1
        points.sort((a,b)=>a[axis]-b[axis]||a[1-axis]-b[1-axis])
        add(kind+'Holes',points.map(p=>p.map(fmt).join('/')).join(' '),'Centri · '+points.length+(d?' con Ø '+d:' stimati')+' nel riferimento scelto')
      }
    }
    return fields.filter((q,i)=>fields.findIndex(g=>g.key===q.key&&g.value===q.value)===i)
  }
  const edge=(q,b)=>['fix','plate'].includes(target)?(q.x-(b.x+b.x1)/2)*(reverse?-1:1):reverse?b.x1-q.x:q.x-b.x
  const side=(q,b)=>Math.min(q.x-b.x,b.x1-q.x)
  for(const n of cuts){
    const note='Scasso · '+n.source
    add('c.notchW',n.w*mm,note);add('c.notchH',n.h*mm,note)
    const offset=origin?Math.min(Math.abs(origin[0]-n.x),Math.abs(origin[0]-n.x-n.w)):Math.min(n.x-n.box.x,n.box.x1-n.x-n.w)
    add('c.notchOffset',Math.max(0,offset)*mm,note)
  }
  const local=holes.filter(q=>q.box||origin)
  const points=[]
  for(const q of holes){
    const note='Cerchio · '+q.source
    add(pre+(target==='cup'?'':'D'),q.d*mm,note)
    const b=q.box
    if(!b&&!origin)continue
    const u=origin?(q.x-origin[0])*(reverse?-1:1):['hook','clip'].includes(target)?side(q,b):edge(q,b)
    const reference=origin?.[1]??(['case','box'].includes(target)?local[0].y:['fix','plate'].includes(target)?(b.y+b.y1)/2:down?b.y:b.y1)
    const v=(q.y-reference)*(down?1:-1)
    const pair=[num(metric(mm*u)),num(metric(mm*v))]
    if(target==='hook'){
      add('c.hookX',pair[0],note);add('c.hookY',pair[1],note)
    }else if(target==='cup')add('h.rim',mm*(u-q.d/2),note)
    else if(!points.some(p=>p[0]===pair[0]&&p[1]===pair[1]))points.push(pair)
  }
  if(points.length)add(pre+'Holes',centers(points.sort(([x],[y])=>x-y)),'Centri · '+points.length+' nel riferimento scelto')
  return fields.filter((q,i)=>fields.findIndex(g=>g.key===q.key&&g.value===q.value)===i)
}

// Quote CAD con punta triangolare. Si leggono i numeri vicino alle due
// frecce solo se entrambi gli estremi coincidono con elementi del pezzo.
// Questo metodo resta utilizzabile nelle viste fuori scala.
export function dimensionFields(sheet,target,selection){
  const {arrows=[],labels=[],notches,circles}=sheet
  if(!arrows.length||!labels.length)return []
  const fields=[]
  const add=(key,n,note)=>{
    if(n>0&&!fields.some(f=>f.key===key&&f.value===metric(n)))
      fields.push({key,value:metric(n),note,source:'testo'})
  }
  function dimension(axis,u,v,ref){
    const cross=axis==='x'?'y':'x',mid=(u+v)/2
    if(Math.abs(u-v)<3)return
    const from=arrows.filter(q=>q.axis===axis&&Math.abs(q[axis]-u)<1.45&&Math.abs(q[cross]-ref)<45)
    const to=arrows.filter(q=>q.axis===axis&&Math.abs(q[axis]-v)<1.45)
    let score=Infinity,result
    for(const a of from.slice(0,10)){
      if(!to.some(b=>Math.abs(b[cross]-a[cross])<.5))continue
      for(const label of labels){
        const offset=Math.abs(mid-label[axis]),dist=Math.abs(a[cross]-label[cross])
        if(dist>24||offset>(axis==='x'?30:5))continue
        const d=offset*(axis==='x'?1:3)+dist+Math.abs(a[cross]-ref)*.08
        if(d<score){score=d;result=label.n}
      }
    }
    return result
  }
  const keep=q=>!selection||selection.has(q)
  if(wallTarget(target)){
    if(target!=='rail')for(const n of (sheet.wallCuts??notches).filter(keep).slice(0,30)){
      add('a.cutW',dimension('x',n.x,n.x+n.w,n.y),'Frecce sullo scasso della schiena')
      add('a.cutH',dimension('y',n.y,n.y+n.h,n.x),'Frecce sullo scasso della schiena')
      const b=n.box
      if(b){
        const left=n.x-b.x<b.x1-n.x-n.w
        add('a.cutSide',dimension('x',left?b.x:b.x1,left?n.x:n.x+n.w,n.y),'Rientro dello scasso')
        add('a.cutTop',dimension('y',b.y,n.y,n.x),'Dall’alto della schiena')
      }
    }
    const points=circles.filter(q=>keep(q)&&q.box)
    if(target!=='backcut'&&points.length&&points.length<=16&&points.every(q=>q.box===points[0].box)){
      const pairs=points.map(q=>[dimension('x',q.box.x,q.x,q.y),dimension('y',q.box.y,q.y,q.x)])
      if(pairs.every(p=>p.every(n=>n>0)))fields.push({key:target==='rail'?'a.railHoles':'a.plateHoles',
        value:centers(pairs),note:'Frecce dai bordi sinistro e superiore della vista',source:'testo'})
    }
    return fields
  }
  for(const n of notches.filter(keep).slice(0,30)){
    const w=dimension('x',n.x,n.x+n.w,n.y)
    const h=dimension('y',n.y,n.y+n.h,n.x+n.w/2)
    add('c.notchW',w,'Frecce orizzontali sullo scasso · verifica se è una quota minima')
    add('c.notchH',h,'Frecce verticali sullo scasso')
    if(target!=='hook')continue
    for(const q of circles.filter(q=>keep(q)&&q.box===n.box&&q.x>=n.x&&q.x<=n.x+n.w&&q.y<n.y).slice(0,8)){
      const edge=q.x-n.box.x<n.box.x1-q.x?n.box.x:n.box.x1
      add('c.hookX',dimension('x',edge,q.x,q.y),'Dal lato al centro del foro')
      const full=dimension('y',q.y,n.box.y1,q.x)
      if(full)add('c.hookY',full,'Dal basso al centro del foro')
      else{
        const delta=dimension('y',q.y,n.y,q.x)
        if(delta&&h)add('c.hookY',delta+h,'Somma da verificare · '+metric(h)+' scasso + '+metric(delta)+' fino al centro')
      }
    }
  }
  return fields
}
export function dimensionLabels(content,view){
  const labels=[]
  for(const item of content.items){
    const text=item.str?.trim()
    if(!text||!item.transform)continue
    const number=/^(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:mm)?(?:\s*\([\d\s.,/\-]+["″]\).*)?$/i.exec(text)
    if(!number)continue
    const [x,y]=project(view.transform,item.transform[4],item.transform[5])
    const height=item.height||8
    labels.push({x:x+Math.min((item.width||0)/2,height*number[1].length*.28),y:y-height*.37,n:num(number[1])})
    if(labels.length>=1200)break
  }
  return labels
}

// Le pagine di catalogo spesso accostano lunghezze e articoli diversi.
// Si mantengono le coordinate originali, compreso il contorno del pezzo.
export function isolateView(full,rect){
  const {x,y,w,h}=rect
  const inside=(u,v)=>u>=x&&u<=x+w&&v>=y&&v<=y+h
  const items=full.content.items.filter(t=>t.str?.trim()&&t.transform&&
    inside(...project(full.view.transform,t.transform[4],t.transform[5])))
  return {
    view:full.view,hasImages:full.hasImages,
    lines:textLines({items},full.view),
    labels:dimensionLabels({items},full.view),
    circles:full.circles.filter(q=>inside(q.x,q.y)),
    wallCuts:full.wallCuts?.filter(q=>inside(q.x+q.w/2,q.y+q.h/2)),
    notches:full.notches.filter(q=>inside(q.x+q.w/2,q.y+q.h/2)),
    arrows:full.arrows.filter(q=>inside(q.x,q.y))
  }
}
