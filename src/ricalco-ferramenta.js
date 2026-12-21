import {fmt} from './misure.js'
import {icon} from './icons.js'
import {mmPoint} from './pdfsagome.js'
import {readNum} from './quoteprofilo.js'
import {drawingSource} from './disegno-locale.js'
import {drawingBoard} from './tavola-dima.js'
import {readDimensions} from './quote-lette.js'
import {templatesFor,templateTitle,jigFor,editJig,calibrate,mmAt,pointAt,cutFrom,cupFrom,checkDistance} from './dime-ferramenta.js'

const smallButton=(key,title,pic)=>'<button type="button" data-tool="'+key+'" title="'+title+'" aria-label="'+title+'">'+icon(pic,17)+'</button>'
const number=(key,title,value='',hint='')=>'<label>'+title+'<input type="text" name="'+key+'" inputmode="decimal" value="'+
  (value===''?'':fmt(value))+'" placeholder="'+hint+'"></label>'
const action=(key,label,cls='outline')=>'<button type="button" class="'+cls+'" data-tool="'+key+'">'+label+'</button>'
const hint=(key,label,checked=false)=>'<label class="pickCheck"><input type="checkbox" name="'+key+'"'+(checked?' checked':'')+'>'+label+'</label>'
const tools={scale:'Scala',origin:'Origine',verify:'Verifica',trace:'Ricalca'}
export const drawingAccept='.pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp'
export const tracePanel=()=>'<div class="traceLayout"><div class="tracePaper">'+
  '<div class="traceToolbar">'+action('open','Apri disegno')+
  '<select aria-label="Pagina del PDF" name="drawingPage" hidden></select>'+
  '<button type="button" data-tool="close" class="link" hidden>Rimuovi</button>'+
  '<div class="traceTools">'+smallButton('pan','Sposta vista · oppure Maiusc e trascina','move')+
  smallButton('less','Riduci','minus')+'<button type="button" data-tool="fit" title="Adatta alla finestra">100%</button>'+
  smallButton('more','Ingrandisci','plus')+'</div></div>'+
  '<canvas data-drawing aria-label="Dima di foratura. Puoi anche inserire le coordinate in millimetri nei campi accanto."></canvas>'+
  '<div class="traceFoot"><small data-instruction></small><small data-cursor></small></div></div>'+
  '<div class="traceControls"><label>Dima<select name="jig"></select></label>'+
  '<div data-steps role="group" aria-label="Fasi del ricalco">'+Object.entries(tools).map(([k,t])=>
    '<button type="button" data-step="'+k+'">'+t+'</button>').join('')+'</div>'+
  '<div data-context></div><div data-command-box></div><div data-drawing-state></div>'+
  '<div class="traceFlags">'+hint('snap','Aggancia i centri',true)+hint('grid','Griglia 1 mm')+'</div>'+
  '</div></div>'

export function tracing(form,api){
  const section=form.querySelector('.traceLayout'),canvas=section.querySelector('[data-drawing]')
  const find=k=>section.querySelector('[data-'+k+']'),tool=k=>section.querySelector('[data-tool="'+k+'"]')
  const field=k=>form.elements.namedItem(k),get=k=>field(k).value,num=k=>readNum(get(k))
  const area=find('command-box'),page=field('drawingPage')
  let source,jig,frame,mode='trace',panning=false,key,selected=-1,first=null,measured=null,comparison,ratio=0
  let pending=false,known='',verification='',align=false
  const valid=()=>frame?.mm>0&&!!frame.origin
  const map=p=>field('grid').checked?mmAt(frame,p).map(n=>Math.round(n)||0):mmAt(frame,p)
  const instruction=t=>{find('instruction').textContent=t}
  const board=drawingBoard(canvas,{
    tap,drag,onZoom:z=>{tool('fit').textContent=Math.round(100*z)+'%'},
    describe:p=>{find('cursor').textContent=p?'X '+fmt(p[0])+' · Y '+fmt(p[1]):''}
  })
  const reader=readDimensions(form,{
    profile:api.profile,target:()=>key==='notch'?'hook':key==='cup'?'fix':key,error:api.error,
    proposals:(n,scale)=>{ratio=scale;api.proposals(n);if(mode==='scale'&&field('scale')&&!get('scale')&&ratio>0)field('scale').placeholder=fmt(ratio)},
    transfer:(p,keys)=>{api.replace(p);api.transferred(keys)}
  })
  const loader=drawingSource(form,{
    reset(){
      source=null;ratio=0;comparison=null;known=verification='';align=false
      page.hidden=true;page.replaceChildren()
      reader.clear()
      api.source(false)
      selectJig(key,true)
    },
    ready(data){
      source=data;api.source(true)
      page.hidden=data.pages<=1
      if(!page.hidden){
        page.replaceChildren(...Array.from({length:data.pages},(_,i)=>new Option('Pag. '+(i+1)+' / '+data.pages,String(i+1))))
        page.value=String(data.n)
      }
      selectJig(key,true)
      reader.load(data)
      render(true)
      api.message('Scegli una quota nota sulla vista da ricalcare.')
    },
    status:(s,bad)=>bad?api.error(s):api.message(s)
  })
  function show(reset=false){
    tool('pan').setAttribute('aria-pressed',String(panning))
    const snap=field('snap').checked
    const step=first?'secondo':'primo'
    const text=panning?'Trascina per spostare la vista. Premi di nuovo il comando per tornare al disegno.':
      mode==='scale'||mode==='verify'?'Indica il '+step+' estremo della quota. Usa + e − per lo zoom.':
      mode==='origin'?'Indica il punto zero sul disegno. Puoi invertire il verso degli assi.':
      key==='cup'?first?'Indica un punto sulla circonferenza della tazza.':'Indica il centro della tazza, poi un punto della circonferenza.':
      jig.cut?first?'Indica l’angolo opposto.':'Indica due angoli opposti dello scasso.' :
      key==='hook'?'Indica il centro del gancio o correggilo a destra.':
      'Fai clic per aggiungere un centro. Seleziona o trascina un foro per correggerlo.'
    instruction(text)
    board.show({jig,profile:api.profile(),source,frame,mode:panning?'pan':mode,snap,selected,first,measured},reset)
  }
  function editor(){
    if(key==='cup')return '<div class="traceNumbers">'+number('traceX','Centro dal bordo',jig.points[0][0])+
      number('traceD','Ø tazza · mm',jig.diameter)+number('traceDepth','Profondità · mm',jig.depth)+'</div>'+
      '<p>Margine dal bordo · '+fmt(jig.rim)+' mm. Indica la profondità dalla scheda. L’altezza si sceglie nel progetto.</p>'+
      action('record','Aggiorna tazza')
    if(jig.cut){
      const {x,y,w,h}=jig.cut
      return '<div class="traceNumbers">'+number('traceX','Dal lato · X',x)+
        (key==='notch'?'':number('traceY','Dall’alto · Y',y))+number('traceW','Larghezza',w)+number('traceH','Altezza',h)+
        '</div><p>Scasso passante specchiato sui due lati'+(key==='notch'?', dal bordo inferiore.':'.')+'</p>'+action('record','Aggiorna scasso')
    }
    const {points,auto,diameter,depth}=jig,hook=key==='hook'
    if(hook)selected=0
    const [x,y]=points[selected]||['','']
    const rows=points.map(([a,b],i)=>'<option value="'+i+'"'+(selected===i?' selected':'')+'>'+(auto?'Schema ':'Foro ')+
      (i+1)+' · X '+fmt(a)+' · Y '+fmt(b)+'</option>').join('')
    return (hook?'':'<div class="traceIndex"><select name="point" aria-label="Foro della dima"><option value="-1">Nuovo foro</option>'+
      rows+'</select>'+(points.length&&!auto?smallButton('delete','Elimina il foro selezionato','minus'):'')+'</div>')+
      '<div class="traceNumbers">'+number('traceX','X · mm',x,'0')+number('traceY','Y · mm',y,'0')+
      number('traceD','Ø serie · mm',diameter)+(depth===null?'':number('traceDepth','Profondità · mm',depth))+'</div>'+
      '<div class="traceSave">'+action('record',hook?'Aggiorna gancio':selected<0?'Aggiungi foro':'Aggiorna foro')+
      (hook?'':selected>=0?action('new','Nuovo','link'):!auto&&points.length?action('auto',key==='rail'?'Svuota':'Automatici','link'):'')+'</div>'+
      (auto?'<p>Schema automatico · '+jig.quantity+' fori. Il primo foro nuovo avvia una serie manuale.</p>':
        key==='rail'?'<p>I punti indicano la posa sulla parete.</p>':hook?'<p>Il gancio opposto viene specchiato.</p>':'<p>'+points.length+' centri manuali · Ø e profondità comuni alla serie.</p>')
  }
  function render(reset=false){
    jig=jigFor(api.profile(),key)
    if(selected>=jig.points.length)selected=-1
    find('steps').hidden=!source
    tool('close').hidden=!source
    field('snap').parentElement.hidden=!source
    field('grid').parentElement.hidden=mode!=='trace'
    for(const b of section.querySelectorAll('[data-step]')){
      b.setAttribute('aria-pressed',String(b.dataset.step===mode))
      b.disabled=b.dataset.step==='trace'?!valid():b.dataset.step!=='scale'&&!frame.mm
    }
    const info=find('context')
    info.innerHTML='<b>Origine · '+jig.origin+'</b><small>X '+jig.u.toLowerCase()+' · Y '+jig.v.toLowerCase()+'</small>'
    if(mode==='scale'){
      info.innerHTML='<b>Calibra con due punti</b><small>Usa una misura scritta sulla stessa vista dei fori.</small>'
      area.innerHTML=number('known','Quota reale in mm',known,'es. 32')+
        hint('align','Usa la quota come asse X',align)+
        (source.pages?'<div class="traceScale">'+number('scale','Oppure scala PDF 1 a',ratio||'', 'n')+action('ratio','Usa scala')+'</div>'+
          (ratio?'<p>Scala indicata nel testo. Verifica che si riferisca a questa vista.</p>':''):
          '<p>Per le scansioni usa sempre due punti. I pixel non indicano le dimensioni reali.</p>')
    }else if(mode==='origin')area.innerHTML=hint('reverse','X verso sinistra',frame.reverse)+hint('down','Y verso il basso',frame.down)+
      '<p>Clicca sul riferimento della dima. Le quote già inserite rimangono in millimetri.</p>'
    else if(mode==='verify'){
      info.innerHTML='<b>Controllo indipendente</b><small>Usa una seconda quota, possibilmente perpendicolare alla prima.</small>'
      area.innerHTML=number('verification','Quota di controllo in mm',verification,'es. 45')+
        '<p>Segna i due estremi. Uno scarto può indicare una scansione deformata o una vista fuori scala.</p>'
    }else area.innerHTML=editor()
    const line=find('drawing-state')
    line.hidden=!source||!frame.mm
    line.textContent=line.hidden?'':(source.pages?'Scala 1 a '+fmt(frame.mm/mmPoint):fmt(frame.mm)+' mm/px')+
      (comparison?' · Letti '+fmt(comparison.measured)+' mm · Scarto '+fmt(comparison.delta)+' mm ('+fmt(comparison.percent)+'%)':' · Seconda quota da controllare')
    line.classList.toggle('different',!!comparison?.delta)
    if(tool('delete'))tool('delete').disabled=selected<0
    pending=false
    show(reset)
  }
  function selectJig(requested,reset=false){
    const list=templatesFor(api.profile())
    key=list.includes(requested)?requested:list[0]
    const menu=field('jig')
    menu.replaceChildren(...list.map(k=>new Option(templateTitle(k),k)))
    menu.value=key
    jig=jigFor(api.profile(),key)
    const keepScale=source&&!reset&&frame.mm?frame:null
    frame=source?{mm:keepScale?.mm||0,angle:keepScale?.angle||0,reference:keepScale?.reference,origin:null,reverse:false,down:jig.down}:
      {mm:1,origin:[0,0],down:jig.down,reverse:false}
    selected=-1;first=measured=null;comparison=null;panning=false
    mode=!source?'trace':keepScale?'origin':'scale'
    if(source&&!reset)reader.refresh()
    render(true)
  }
  function setMode(next){
    if(!commit())return
    first=null;measured=null;panning=false;mode=next
    api.message('')
    render()
  }
  function save(change,index=selected){
    const next=editJig(api.profile(),key,change)
    api.replace(next)
    selected=index
    first=measured=null
    render()
    api.message('Dima aggiornata. Salva nello Shop per conservarla.')
  }
  function insert(index,pt,extra={}){
    const points=index<0&&jig.auto?[]:jig.points.slice()
    if(index<0)index=points.length
    points[index]=pt
    save({...extra,points},index)
  }
  function commit(force=false){
    if(!pending&&!force)return true
    try{
      if(key==='cup')save({center:num('traceX'),diameter:num('traceD'),depth:num('traceDepth')})
      else if(jig.cut)save({cut:{x:num('traceX'),y:key==='notch'?0:num('traceY'),w:num('traceW'),h:num('traceH')}})
      else{
        const extra={diameter:num('traceD'),depth:field('traceDepth')?num('traceDepth'):null}
        if(selected<0&&!get('traceX').trim()&&!get('traceY').trim()){
          if(force&&!pending)throw Error('Indica X e Y oppure fai clic sulla dima.')
          save(extra)
        }else insert(selected,[num('traceX'),num('traceY')],extra)
      }
      return true
    }catch(e){api.error(e.message);return false}
  }
  function calibrateTo(change){
    frame={...frame,...change,origin:null}
    comparison=first=measured=null
    setMode('origin')
  }
  function tap(at,index){
    if(panning||!commit())return
    try{
      if(mode==='scale'||mode==='verify'){
        const scale=mode==='scale',n=num(scale?'known':'verification')
        if(!(n>0&&Number.isFinite(n)))throw Error('Inserisci prima la quota reale in millimetri.')
        if(!first){first=at;measured=null;api.message('');show();return}
        if(scale)return calibrateTo(calibrate(first,at,n,align))
        comparison=checkDistance(frame,first,at,n)
        measured=[first,at];first=null
        api.message(comparison.delta?'La quota non coincide. Controlla i riferimenti e la scala.':'La seconda quota coincide.')
        render()
      }else if(mode==='origin'){
        frame.origin=at
        setMode('trace')
      }else if(key==='cup'){
        if(!first){first=at;show();return}
        const a=map(first),change=cupFrom(a,map(at))
        const edge=source?pointAt(frame,[0,a[1]]):null
        save(change)
        if(edge){frame.origin=edge;show()}
      }else if(jig.cut){
        const b=map(at)
        if(!first){
          if(key==='notch'&&Math.abs(b[1])<1)at=pointOnEdge(at)
          first=at;show();return
        }
        if(key==='notch'&&Math.abs(b[1])<1)b[1]=0
        const a=map(first)
        first=null
        save({cut:cutFrom(key,a,b)})
      }else if(index>=0){selected=index;render()}
      else insert(key==='hook'?0:-1,map(at))
    }catch(e){first=null;api.error(e.message);show()}
  }
  function drag(index,at){
    if(!commit())return
    try{insert(index,map(at),{diameter:jig.diameter,depth:jig.depth})}
    catch(e){api.error(e.message)}
  }
  function pointOnEdge(p){
    const offset=mmAt(frame,p)[1]/frame.mm*(frame.down?1:-1)
    return [p[0]+offset*Math.sin(frame.angle||0),p[1]-offset*Math.cos(frame.angle||0)]
  }
  function open(file){if(file&&commit()){api.switchToTrace();loader.open(file)}}
  section.oninput=e=>{
    const el=e.target
    if(el.name?.startsWith('trace'))pending=true
    if(el.name==='known'){known=el.value.trim()?readNum(el.value):'';if(!Number.isFinite(known))known='';first=null;show()}
    if(el.name==='verification'){verification=el.value.trim()?readNum(el.value):'';if(!Number.isFinite(verification))verification='';first=null;show()}
    if(el.name==='align')align=el.checked
    if(['reverse','down'].includes(el.name)){frame[el.name]=el.checked;show()}
    if(['grid','snap'].includes(el.name))show()
  }
  section.onchange=e=>{
    const el=e.target,next=el.value
    if(el.name==='jig'){if(commit())selectJig(next);else el.value=key}
    if(el.name==='point'){if(commit()){selected=+next;render()}else el.value=String(selected)}
    if(el.name==='drawingPage'){if(commit())loader.page(+next);else el.value=String(source.n)}
  }
  section.onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    if(b.dataset.step)return setMode(b.dataset.step)
    switch(b.dataset.tool){
      case 'open':api.chooseFile();break
      case 'less':board.zoom(.75);break
      case 'more':board.zoom(1.33333333);break
      case 'fit':board.zoom(0);break
      case 'pan':panning=!panning;show();break
      case 'close':if(commit()){loader.release();api.message('Disegno rimosso. Le quote restano nella scheda.')}break
      case 'ratio':{
        const scale=num('scale')
        if(!(scale>0&&scale<10000))return api.error('Controlla il denominatore della scala.')
        calibrateTo({mm:mmPoint*scale,reference:null,angle:0})
        break
      }
      case 'record':commit(true);break
      case 'new':if(commit()){selected=-1;render();field('traceX').focus()}break
      case 'delete':case 'auto':{
        const points=b.dataset.tool==='auto'?[]:jig.points.filter((_,i)=>i!==selected)
        try{save({points},-1)}catch(err){api.error(err.message)}
        break
      }
    }
  }
  selectJig(null,true)
  return {open,commit,clear:loader.release,redraw:()=>show(),reload(reset=false){
    if(reset||!templatesFor(api.profile()).includes(key))selectJig(null,true)
    else render(!source)
  },get pending(){return pending}}
}
