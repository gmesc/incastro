import * as T from 'three'
import {viewer} from './anteprima.js'
import {recognize,describeJoin,relationName} from './riconoscimento.js'
import {panelRows,jointRows,cutRows,panelList,jointList,cutView,stockPlan,selectedText} from './importazione.js'
import {newProject,design,fmt,mats} from './mobile.js'
import {drawing} from './tavola.js'
import {cutBook} from './rapporti.js'
import {jointDetail} from './dettaglio.js'
import {icon} from './icons.js'

// Si leggono solo le posizioni, gli indici e le matrici. Nessun loader di
// materiali, immagini, URI o codice di terzi viene invocato per questi file.
const MAX_BYTES=32*1024*1024, MAX_FACES=500000
const V=T.Vector3
class ModelError extends Error {}
function check(ok,message='File 3D incompleto o con dati non validi.'){
  if(!ok)throw new ModelError(message)
}
function vector(x,y,z){
  check([x,y,z].every(v=>Number.isFinite(v)&&Math.abs(v)<=1e12),'Coordinate 3D non valide.')
  return new V(x,y,z)
}

// Le quote usano i vertici effettivamente referenziati, in doppia precisione.
// La copia per la GPU è centrata e normalizzata anche per modelli fuori origine.
function triangles(){
  let data=new Float64Array(9*512), used=0, faces=0
  const bounds=new T.Box3(),ab=new V(),ac=new V(),groups=[0]
  return {
    group(){
      // Mantieni la separazione dei solidi senza fidarti dei nomi del file.
      if(used/9>groups.at(-1))groups.push(used/9)
    },
    add(a,b,c){
      check(++faces<=MAX_FACES,'Il modello supera 500.000 triangoli. Esporta una copia più leggera.')
      if(ab.subVectors(b,a).cross(ac.subVectors(c,a)).lengthSq()===0)return
      if(used===data.length){
        const next=new Float64Array(Math.min(data.length*2,MAX_FACES*9))
        next.set(data);data=next
      }
      for(const p of [a,b,c]){
        bounds.expandByPoint(p)
        p.toArray(data,used);used+=3
      }
    },
    finish(){
      check(used>0,'Il file non contiene superfici 3D valide.')
      const center=bounds.getCenter(new V()).toArray(), size=bounds.getSize(new V())
      const scale=2/size.length()
      check(Number.isFinite(scale),'Ingombro 3D non valido.')
      const positions=new Float32Array(used)
      for(let i=0;i<used;i++)positions[i]=(data[i]-center[i%3])*scale
      return {positions,size:size.toArray(),groups}
    }
  }
}

function* lines(bytes,obj=false){
  let text=new TextDecoder().decode(bytes).replace(/\r\n?/g,'\n')
  if(obj)text=text.replace(/\\\n/g,' ')
  let start=0
  while(start<text.length){
    let end=text.indexOf('\n',start)
    if(end===-1)end=text.length
    check(end-start<=128*1024,'Riga troppo lunga nel file 3D.')
    const line=text.slice(start,end).trim()
    if(line)yield line
    start=end+1
  }
}

function textVertex(fields){
  check(fields.length>=4&&fields.slice(1,4).every(s=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)),
    'Vertice non valido nel file 3D.')
  return vector(+fields[1],+fields[2],+fields[3])
}

function readSTL(bytes,out){
  const view=new DataView(bytes)
  const n=bytes.byteLength>=84?view.getUint32(80,true):0
  if(84+50*n===bytes.byteLength){
    const point=i=>vector(view.getFloat32(i,true),view.getFloat32(i+4,true),view.getFloat32(i+8,true))
    for(let i=96;i<bytes.byteLength;i+=50)out.add(point(i),point(i+12),point(i+24))
    return
  }
  const error='STL non valido o incompleto. Verifica l’esportazione.'
  let phase='', points=[]
  for(const line of lines(bytes)){
    const fields=line.toLowerCase().split(/\s+/)
    switch(fields[0]){
      case 'solid':check(!phase,error);out.group();phase='solid';break
      case 'facet':check(phase==='solid',error);phase='facet';break
      case 'outer':check(phase==='facet'&&fields[1]==='loop',error);phase='loop';break
      case 'vertex':
        check(phase==='loop'&&points.length<3,error)
        points.push(textVertex(fields));break
      case 'endloop':check(phase==='loop'&&points.length===3,error);phase='end';break
      case 'endfacet':
        check(phase==='end',error);out.add(...points);points=[];phase='solid';break
      case 'endsolid':check(phase==='solid',error);phase='';break
      default:throw new ModelError(error)
    }
  }
  check(!phase,error)
}

function readOBJ(bytes,out){
  const vertices=[]
  for(const line of lines(bytes,true)){
    // Ignora anche mtllib e usemtl, senza aprire file collaterali.
    if(/^[og](?:\s|$)/.test(line)){out.group();continue}
    if(!/^[vf]\s/.test(line))continue
    const fields=line.split('#',1)[0].trim().split(/\s+/)
    if(fields[0]==='v'){
      check(vertices.length<MAX_FACES*3,'Troppi vertici nel file OBJ.')
      vertices.push(textVertex(fields))
      continue
    }
    check(fields.length>=4&&fields.length<=1025,'Faccia OBJ non valida o troppo complessa. Triangola prima di esportare.')
    const points=fields.slice(1).map(f=>{
      const index=f.split('/',1)[0]
      const i=+index, p=vertices[i<0?vertices.length+i:i-1]
      check(/^[+-]?\d+$/.test(index)&&i!==0&&p,'Indice di vertice OBJ non valido.')
      return p
    })
    if(points.length===3){out.add(...points);continue}
    // Proiezione sul piano di area maggiore, anche per facce concave.
    const normal=new V(),cross=new V()
    for(let i=0;i<points.length;i++)
      normal.add(cross.crossVectors(points[i],points[(i+1)%points.length]))
    const weights=normal.toArray().map(Math.abs)
    const axis=weights.indexOf(Math.max(...weights))
    const polygon=points.map(p=>new T.Vector2(p.getComponent((axis+1)%3),p.getComponent((axis+2)%3)))
    const flip=T.ShapeUtils.isClockWise(polygon)
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(polygon,[]))
      out.add(points[a],points[flip?c:b],points[flip?b:c])
  }
}

const natural=n=>Number.isSafeInteger(n)&&n>=0
function entry(list,i){
  check(Array.isArray(list)&&natural(i)&&i<list.length&&list[i]&&typeof list[i]==='object',
    'Indice GLB non valido.')
  return list[i]
}
function transform(node){
  function array(a,n){check(Array.isArray(a)&&a.length===n&&a.every(Number.isFinite),'Trasformazione GLB non valida.');return a}
  if(node.matrix!==undefined){
    const m=array(node.matrix,16)
    check(m[3]===0&&m[7]===0&&m[11]===0&&m[15]===1,'Matrice GLB non affine.')
    return new T.Matrix4().fromArray(m)
  }
  const q=new T.Quaternion().fromArray(array(node.rotation??[0,0,0,1],4))
  check(Math.abs(q.length()-1)<.001,'Rotazione GLB non valida.')
  return new T.Matrix4().compose(new V(...array(node.translation??[0,0,0],3)),
    q.normalize(),new V(...array(node.scale??[1,1,1],3)))
}

function readGLB(bytes,out){
  const view=new DataView(bytes), uint=i=>view.getUint32(i,true)
  const format='Serve un GLB 2.0 autonomo con geometria non compressa.'
  check(bytes.byteLength>=28&&uint(0)===0x46546c67&&uint(4)===2&&uint(8)===bytes.byteLength&&uint(16)===0x4e4f534a,format)
  const len=uint(12), start=28+len
  check(len>0&&len<=8*1024*1024&&len%4===0&&start<=bytes.byteLength&&uint(start-4)===0x004e4942&&
    start+uint(start-8)===bytes.byteLength,format)
  const doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(bytes,20,len)))
  check(doc?.asset?.version==='2.0'&&doc.buffers?.length===1,format)
  const buffer=entry(doc.buffers,0)
  check(buffer.uri===undefined&&(!doc.images||Array.isArray(doc.images)&&doc.images.every(i=>i&&i.uri===undefined)),
    'Il GLB contiene riferimenti a file esterni. Esporta un GLB con tutte le risorse incorporate.')
  check(natural(buffer.byteLength)&&uint(start-8)>=buffer.byteLength&&uint(start-8)-buffer.byteLength<=3,format)

  function accessor(i,position){
    const a=entry(doc.accessors,i)
    check(!a.sparse&&!a.normalized&&natural(a.count)&&a.count>0&&a.count<=MAX_FACES*3&&
      (position?a.type==='VEC3'&&a.componentType===5126:a.type==='SCALAR'&&[5121,5123,5125].includes(a.componentType)),format)
    const v=entry(doc.bufferViews,a.bufferView)
    check(v.buffer===0&&!v.extensions?.EXT_meshopt_compression&&!v.extensions?.KHR_meshopt_compression,format)
    const length=position?12:a.componentType===5121?1:a.componentType===5123?2:4
    const stride=v.byteStride??length, base=v.byteOffset??0, offset=a.byteOffset??0
    check([stride,base,offset,v.byteLength].every(natural)&&stride>=length&&stride<=252&&
      base+v.byteLength<=buffer.byteLength&&offset+(a.count-1)*stride+length<=v.byteLength,
      'Dati geometrici GLB fuori dai limiti del file.')
    return {count:a.count,get(j){
      check(natural(j)&&j<a.count,'Indice di vertice GLB fuori dai limiti.')
      const pos=start+base+offset+j*stride
      if(position)return vector(view.getFloat32(pos,true),view.getFloat32(pos+4,true),view.getFloat32(pos+8,true))
      return length===1?view.getUint8(pos):length===2?view.getUint16(pos,true):uint(pos)
    }}
  }

  let primitives=0
  function draw(primitive,matrix){
    check(++primitives<=50000,'Troppe primitive nel modello GLB.')
    const mode=primitive.mode??4
    if([0,1,2,3].includes(mode))return
    check([4,5,6].includes(mode)&&!primitive.targets?.length&&!primitive.extensions?.KHR_draco_mesh_compression,format)
    const pos=accessor(primitive.attributes?.POSITION,true)
    const indices=primitive.indices===undefined?null:accessor(primitive.indices,false)
    const n=indices?indices.count:pos.count
    check(n>=3&&(mode!==4||n%3===0),'Triangoli GLB incompleti.')
    function vertex(i){
      const p=pos.get(indices?indices.get(i):i).applyMatrix4(matrix)
      check([p.x,p.y,p.z].every(v=>Number.isFinite(v)&&Math.abs(v)<=1e12),'Coordinate GLB non valide.')
      return p
    }
    for(let i=2;i<n;i+=mode===4?3:1){
      const a=mode===6?0:i-2,b=i-1
      const reverse=mode===5&&i%2===1
      out.add(vertex(reverse?b:a),vertex(reverse?a:b),vertex(i))
    }
  }

  const scene=entry(doc.scenes,doc.scene??0),seen=new Set()
  function walk(ids,parent,level){
    check(Array.isArray(ids)&&level<128,'Gerarchia dei nodi GLB non valida o troppo profonda.')
    for(const i of ids){
      check(!seen.has(i)&&seen.size<20000,'Gerarchia GLB ciclica o troppo estesa.')
      seen.add(i)
      const node=entry(doc.nodes,i),matrix=parent.clone().multiply(transform(node))
      check(node.skin===undefined&&!node.extensions?.EXT_mesh_gpu_instancing,
        'Esporta il GLB come geometria statica, senza scheletro o istanze GPU.')
      if(node.mesh!==undefined){
        out.group()
        const {primitives}=entry(doc.meshes,node.mesh)
        check(Array.isArray(primitives)&&primitives.length>0,format)
        for(const primitive of primitives)draw(primitive,matrix)
      }
      walk(node.children??[],matrix,level+1)
    }
  }
  walk(scene.nodes??[],new T.Matrix4(),0)
}

export async function readReference(file){
  const ext=/\.(glb|obj|stl)$/i.exec(file?.name)?.[1]?.toLowerCase()
  check(ext,'Scegli un modello GLB, OBJ o STL.')
  check(file.size>0&&file.size<=MAX_BYTES,'Scegli un modello non vuoto fino a 32 MiB.')
  try{
    const bytes=await file.arrayBuffer()
    check(bytes.byteLength===file.size,'Lettura incompleta del modello.')
    const out=triangles(), read={glb:readGLB,obj:readOBJ,stl:readSTL}[ext]
    read(bytes,out)
    return {...out.finish(),unit:ext==='glb'?1000:1,up:ext==='stl'?'Z':'Y'}
  }catch(e){
    if(e instanceof ModelError)throw e
    throw new ModelError('Impossibile leggere il file '+ext.toUpperCase()+'. Verifica il formato e l’integrità del modello.')
  }
}

export function measurements([x,y,z],unit,up,swap){
  const mm=n=>Math.round(n*unit*10)/10
  const width=x,height=up==='Z'?z:y,depth=up==='Z'?y:z
  return {w:mm(swap?depth:width),h:mm(height),d:mm(swap?width:depth)}
}

function markup(){
  return '<div class="modalhead ref-head"><div><h2 id="refTitle">Importa modello 3D</h2><small class="ref-name"></small></div>'+
    '<button class="ref-close iconButton" aria-label="Chiudi" title="Chiudi">'+icon('close')+'</button></div>'+
    '<div class="ref-body"><div class="ref-left"><div class="ref-stage">'+
      '<div class="ref-tools float"><button class="ref-iso">3D</button><button class="ref-front">Fronte</button>'+
      '<button class="ref-fit" title="Inquadra tutto" aria-label="Inquadra tutto">'+icon('fit')+'</button></div>'+
      '<div class="ref-focus float" hidden><button class="ref-isolate" aria-pressed="false">Isola</button>'+
      '<button class="ref-separate" title="Separa i due pezzi" aria-label="Separa i due pezzi" aria-pressed="false">'+icon('explode')+'</button>'+
      '<button class="ref-clear" title="Annulla selezione" aria-label="Annulla selezione">'+icon('close')+'</button></div>'+
      '<small class="ref-hint">Seleziona un pezzo · Trascina per ruotare · Scorri per ingrandire</small>'+
      '<div class="ref-selected" aria-live="polite" hidden></div></div>'+
      '<div class="ref-values" aria-live="polite">'+
      [['w','Larghezza'],['h','Altezza'],['d','Profondità']].map(([id,label])=>
        '<div><small>'+label+'</small><b class="ref-'+id+'"></b></div>').join('')+'</div>'+
    '<div class="ref-fields">'+
      '<label>Unità<select class="ref-unit"><option value="1">mm</option><option value="10">cm</option>'+
        '<option value="1000">m</option><option value="25.4">pollici</option></select></label>'+
      '<label>Verticale<select class="ref-up"><option>Y</option><option>Z</option></select></label>'+
      '<label>Mostra giochi fino a<select class="ref-tol"><option value="0">0 mm</option>'+
        '<option value=".2" selected>0,2 mm</option><option value=".5">0,5 mm</option><option value="1">1 mm</option><option value="2">2 mm</option></select></label>'+
      '<div class="ref-checks"><label><input class="ref-swap" type="checkbox">Scambia L e P</label>'+
      '<label><input class="ref-reverse" type="checkbox">Inverti fronte</label>'+
      '<label><input class="ref-align" type="checkbox" checked>Raddrizza</label></div>'+
      '<p class="ref-yaw"></p></div></div>'+
    '<div class="ref-right"><div class="ref-summary"></div>'+
      '<div class="ref-bar segments" role="group" aria-label="Risultati del riconoscimento"><button data-ref="panels">Pannelli <span class="ref-total"></span></button>'+
        '<button data-ref="joints">Giunzioni <span class="ref-joins"></span></button><button data-ref="cuts">Taglio</button></div>'+
      '<div class="ref-list" tabindex="0" aria-label="Risultati del riconoscimento"></div>'+
      '<div class="ref-save"><div class="exportGroup" role="group" aria-label="Esportazione e stampa"><button class="ref-csv outline">'+icon('download')+'<span></span></button><button class="ref-print iconButton primary" title="Stampa piano di taglio" aria-label="Stampa piano di taglio">'+icon('print')+'</button></div><small class="ref-status"></small></div></div></div>'+
    '<div class="ref-bottom"><p role="alert" class="ref-error" hidden></p>'+
      '<div class="ref-actions"><button class="ref-cancel">Annulla</button>'+
      '<button class="ref-apply outline">Applica le tre misure</button>'+
      '<button class="ref-rebuild primary">Ricostruisci mobile</button></div></div>'
}

export async function reference(file,dialog,apply,config={}){
  const model=await readReference(file)
  if(config.isCurrent&&!config.isCurrent())return
  check(!dialog.open,'Chiudi la finestra aperta e riprova.')
  const source=config.project||newProject()
  dialog.innerHTML=markup()
  const find=name=>dialog.querySelector('.ref-'+name)
  const title=find('head'),stage=find('stage'),unit=find('unit'),up=find('up'),swap=find('swap')
  const error=find('error'),applyButton=find('apply'),list=find('list')
  const save=find('csv'),rebuild=find('rebuild'),focus=find('focus'),isolateButton=find('isolate')
  dialog.setAttribute('aria-labelledby','refTitle')
  find('name').textContent=file.name
  unit.value=String(model.unit);up.value=model.up
  let view,values,result,cut,tab='panels',marked=[],join=-1,isolated=false,orientations=[],sheet=0,kind='all'
  let useDomino=false,separated=false
  function release(){
    if(dialog.open&&title===find('head'))return
    dialog.removeEventListener('close',release)
    view?.release()
    if(title===find('head')){
      delete dialog.importBook
      dialog.removeAttribute('aria-labelledby')
      dialog.replaceChildren()
    }
  }
  dialog.addEventListener('close',release)
  function fail(message=''){
    error.hidden=!message;error.textContent=message
  }
  function summary(){
    const {unknown,panels,machined,gaps,project,reason,collisions,joints}=result
    const accepted=!!project&&!!config.rebuild
    const detached=orientations.some(n=>n!==(source.grain?'a':'free'))
    rebuild.hidden=!accepted
    rebuild.disabled=detached
    applyButton.className='ref-apply '+(accepted?'outline':'primary')
    let html=''
    if(accepted){
      const {bays,backMode,back}=project
      const shelves=bays.reduce((s,b)=>s+b.n,0)
      html='<b>'+icon('check',16)+' Mobile ricostruibile · '+panels.length+' pezzi</b>'+
        '<p>'+bays.length+(bays.length===1?' vano':' vani')+' · '+shelves+(shelves===1?' ripiano · ':' ripiani · ')+
        (back?'schiena '+(backMode==='groove'?'in cava':'applicata'):'senza schiena')+' · '+fmt(project.t)+' mm. '+
        'Materiale e vena dal progetto attuale.</p>'+
        '<label class="ref-flag"><input type="checkbox" class="ref-domino" '+(useDomino?'checked':'')+'>Proponi nuovi giunti DOMINO DF 500</label>'+
        (detached?'<p class="above">Per ricostruire tutti i pezzi con la stessa regola di vena, <button class="ref-defaults link">ripristina le scelte</button>.</p>':'')
    }else html='<b>'+panels.length+(panels.length===1?' pannello riconosciuto':' pannelli riconosciuti')+'</b><p>'+reason+'</p>'
    const facts=[]
    if(result.inserts.length)facts.push(result.inserts.length+(result.inserts.length===1?' tassello oblungo':' tasselli oblunghi'))
    if(unknown)facts.push(unknown.toLocaleString('it-IT')+' triangoli esclusi')
    if(collisions)facts.push(collisions+(collisions===1?' interferenza':' interferenze'))
    if(machined)facts.push(machined+(machined===1?' giunzione con scavo':' giunzioni con scavi'))
    if(gaps)facts.push(gaps+' giochi')
    const contacts=joints.length-machined-gaps-collisions
    if(contacts)facts.push(contacts+(contacts===1?' contatto':' contatti'))
    if(facts.length)html+='<p class="'+(unknown||collisions?'above':'ref-stats')+'">'+facts.join(' · ')+'</p>'
    find('summary').classList.toggle('ref-ok',accepted)
    find('summary').innerHTML=html
    if(accepted){
      find('domino').onchange=e=>{useDomino=e.target.checked;fail()}
      if(detached)find('defaults').onclick=()=>{resetOptions();refresh()}
    }
    find('total').textContent=panels.length
    find('joins').textContent=joints.length
  }
  function highlight(scroll=false){
    if(!marked.length)isolated=false
    const separate=find('separate'),selected=result.joints[join]
    separate.hidden=selected?.axis==null||separate.disabled
    if(separate.hidden||!isolated)separated=false
    separate.setAttribute('aria-pressed',String(separated))
    isolateButton.setAttribute('aria-pressed',String(isolated))
    isolateButton.textContent=isolated?'Mostra tutti':'Isola'
    focus.hidden=!marked.length
    find('hint').hidden=!!marked.length
    const label=find('selected')
    label.hidden=!marked.length
    if(join>=0){
      const j=result.joints[join]
      label.innerHTML='<strong>'+j.a.id+'</strong> → <strong>'+j.b.id+'</strong> · '+relationName[j.type]+'<br>'+describeJoin(j)
    }else label.innerHTML=marked.length?selectedText(result.panels[marked[0]]):''
    let first
    for(const b of list.querySelectorAll('[data-panel],[data-join]')){
      const on=b.hasAttribute('data-panel')?marked.includes(+b.dataset.panel):join===+b.dataset.join
      b.setAttribute('aria-pressed',String(on))
      if(on&&!first)first=b
    }
    const details=list.querySelector('.ref-evidence')
    if(!selected||tab!=='joints'||details?.previousElementSibling!==first?.parentElement){
      details?.remove()
      if(selected&&tab==='joints'&&first){
        first.parentElement.insertAdjacentHTML('afterend',jointDetail(selected))
        if(list.querySelector('.ref-evidence')){
          const a=first.getBoundingClientRect(),b=list.getBoundingClientRect()
          if(first.parentElement.nextElementSibling.getBoundingClientRect().bottom>b.bottom)list.scrollTop+=a.top-b.top
        }
      }
    }
    if(scroll&&first){
      const a=first.getBoundingClientRect(),b=list.getBoundingClientRect()
      if(a.top<b.top||a.bottom>b.bottom)list.scrollTop+=a.top-b.top-list.clientHeight/3
    }
    view.show(result,marked,isolated,separated?selected:null)
  }
  function refresh(keep=false){
    const before=keep?list.scrollTop:0
    const selected=marked.length===1?result.panels[marked[0]]?.id:''
    for(const b of find('bar').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.ref===tab))
    list.innerHTML=tab==='panels'?panelList(result,orientations):
      tab==='joints'?jointList(result,kind):cutView(cut,sheet,selected)
    save.hidden=!config.saveRows
    save.disabled=tab==='panels'?!result.panels.length:tab==='joints'?!result.joints.length:
      !!cut.blocked||!!cut.layout.unplaced.length
    save.querySelector('span').textContent={panels:'CSV pannelli',joints:'CSV giunzioni',cuts:'CSV tagli'}[tab]
    find('print').hidden=tab!=='cuts'||save.disabled
    find('status').textContent=tab==='joints'?'Nessun fissaggio presunto':tab==='panels'?'Origine in basso a sinistra sul retro':
      mats[source.mat][0]+' · '+cut.parts.length+' pezzi inclusi'
    list.scrollTop=before
    highlight()
  }
  function pick(index){
    if(index< -1){
      join=-index-2
      const j=result.joints[join]
      marked=[j.a,j.b].map(a=>result.panels.indexOf(a))
      tab='joints';kind='all';refresh();highlight(true);return
    }
    const clear=index<0||marked.length===1&&marked[0]===index
    join=-1;marked=clear?[]:[index]
    if(tab==='cuts'){
      const n=cut.layout.sheets.findIndex(s=>s.items.some(a=>a.id===result.panels[index]?.id))
      if(n>=0)sheet=n
      refresh(true)
    }else{
      if(tab!=='panels'&&!clear){tab='panels';refresh()}
      highlight(true)
    }
  }
  function resetOptions(){
    orientations=result.panels.map(()=>source.grain?'a':'free')
    cut=stockPlan(result,source,orientations);sheet=0
    summary()
  }
  function update(event){
    const opts={unit:Number(unit.value),up:up.value,swap:swap.checked,reverse:find('reverse').checked,align:find('align').checked,tol:Number(find('tol').value)}
    result=recognize(model,opts,source)
    const [w,h,d]=result.frame.size.map(x=>Math.round(x*10)/10)
    values={w,h,d}
    for(const [id,v] of Object.entries(values))find(id).textContent=v.toLocaleString('it-IT',{minimumFractionDigits:1,maximumFractionDigits:1})+' mm'
    applyButton.disabled=Object.values(values).some(v=>v<=0)
    fail(applyButton.disabled?'Una misura è nulla. Verifica l’unità o usa un modello tridimensionale.':'')
    const yaw=result.frame.yaw
    find('yaw').textContent=(yaw?'Rotazione corretta di '+fmt(yaw*180/Math.PI)+'°. ':'')+'Ingombro totale, accessori inclusi. Verifica scala e fronte.'
    marked=[];join=-1;kind='all';isolated=false
    if(event?.target===find('tol')&&orientations.length===result.panels.length){
      cut=stockPlan(result,source,orientations);summary()
    }else resetOptions()
    refresh()
  }
  try{
    view=viewer(stage,model,pick)
    dialog.importBook=()=>cutBook(result,cut)
    find('print').onclick=()=>window.print()
    find('fields').onchange=update
    find('cancel').onclick=find('close').onclick=()=>dialog.close()
    find('clear').onclick=()=>pick(-1)
    isolateButton.onclick=()=>{isolated=!isolated;highlight()}
    find('separate').onclick=()=>{separated=!separated;isolated=true;highlight()}
    find('bar').onclick=e=>{
      const to=e.target.closest('button')?.dataset.ref
      if(!to)return
      tab=to
      if(tab==='joints'&&marked.length===1){marked=[];join=-1}
      refresh()
    }
    list.onclick=e=>{
      e.stopPropagation()
      const el=e.target.closest('button,[data-piece]')
      if(!el)return
      const d=el.dataset
      if(d.panel!==undefined)pick(+d.panel)
      else if(d.join!==undefined){
        const o=result.joints[+d.join]
        join=join===+d.join?-1:+d.join
        marked=join<0?[]:[result.panels.indexOf(o.a),result.panels.indexOf(o.b)]
        highlight()
      }else if(d.piece)pick(result.panels.findIndex(o=>o.id===d.piece))
      else if(el.matches('.ref-svg')&&config.saveFile)
        config.saveFile(' - foglio importato '+(sheet+1)+'.svg',drawing(cut.layout.sheets[sheet]),'image/svg+xml;charset=utf-8')
    }
    list.onchange=e=>{
      const el=e.target
      if(el.dataset.grain!==undefined){
        orientations[+el.dataset.grain]=el.value
        cut=stockPlan(result,source,orientations);sheet=0;summary()
      }else if(el.matches('.ref-kind')){kind=el.value;join=-1;marked=[];refresh()}
      else if(el.matches('.ref-sheet')){sheet=+el.value;join=-1;marked=[];refresh()}
    }
    save.onclick=()=>{
      if(tab==='panels')config.saveRows('pannelli importati',panelRows(result,orientations,cut))
      if(tab==='joints')config.saveRows('giunzioni importate',jointRows(result))
      if(tab==='cuts')config.saveRows('tagli importati',cutRows(cut))
    }
    applyButton.onclick=()=>{
      try{
        if(apply({...values})){dialog.close();return}
        fail('Misure incompatibili con il mobile attuale. Verifica dimensioni, vani e ripiani.')
      }catch(e){fail(e.message||'Impossibile applicare le misure al mobile attuale.')}
    }
    rebuild.onclick=()=>{
      if(!result.project||!config.rebuild)return
      try{
        const next={...result.project,method:useDomino?'domino':'none'}
        const m=design(next)
        if(m.issues.length)return fail(m.issues[0]+' Puoi escludere la proposta DOMINO.')
        if(config.rebuild(next))dialog.close()
      }catch(e){fail(e.message)}
    }
    dialog.showModal();update()
  }catch(e){
    if(dialog.open)dialog.close()
    release()
    throw new ModelError('Impossibile analizzare il file 3D. Controlla la geometria esportata.')
  }
}
