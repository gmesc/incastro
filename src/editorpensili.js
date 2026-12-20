import {copyHanging,railCost,hangerCenters} from './sospensioni.js'
import {libraryForm} from './catalogo.js'
import {wallPattern} from './profilipensili.js'
import {drag} from './editorferramenta.js'
import {fmt,round,franchi} from './misure.js'

export function wallForm(p,{opts,input,columns,sequence,fold}){
  const a=copyHanging(p.hanging||{}),cleat=a.mode==='cleat'
  const n=(key,label,unit)=>input('a.'+key,label,a[key],unit)
  const series=(key,label,list)=>sequence('a.'+key,label,wallPattern(list),'X/Y  X/Y')
  const pdf=(target,label)=>'<button type="button" class="link" data-wall-pdf="'+target+'">'+label+'</button>'
  return '<section class="hw-layout" id="hw-wall" hidden><div class="hw-edit">'+
    columns(opts('a.mode','Sospensione del mobile',a.mode==='rail'?'rail':'none',[
      ['none',cleat?'Mantieni French cleat':'Nessuna'],['rail','Binario metallico']])+n('gap','Gioco schiena'))+
    '<p>'+(p.base?'Questo mobile ha uno zoccolo. Puoi preparare e salvare i profili. Per montarli imposta prima Zoccolo a 0.':
    'Le modifiche valgono per tutto il mobile. Il binario usa una schiena in scanalatura.'+(cleat?' Attivandolo sostituisci i listelli a 45°.':''))+'</p>'+
    '<div id="hw-wall-config">'+
    '<div class="hw-row"><h3>Attaccaglie sui fianchi</h3>'+pdf('hanger','Importa PDF')+'</div>'+
    libraryForm('hanger',{spec:a.hangerSpec})+
    fold('hw-mount-holes','Fori per attaccaglia',
      '<div class="hw-scheme" id="hw-bracket"></div>'+
      '<div class="hw-row"><small>Centri per fianco · trascinabili</small><button type="button" class="link" data-wall-reset>Usa interasse</button></div>'+
      '<div id="hw-wall-auto">'+columns(n('plateURear','X dal retro')+n('plateV','Y dal cielo esterno')+n('platePitch','Interasse verticale'))+'</div>'+
      columns(n('plateD','Ø preforo')+n('plateDepth','Profondità preforo')+
        series('plateHoles','Centri personalizzati · X/Y',a.plateHoles))+
      '<p>X dal retro del corpo verso il fronte, Y dal cielo esterno verso il basso. Da 1 a 16 centri per fianco con Ø e profondità comuni. Se il campo è vuoto vengono usati due fori a interasse.</p>',true)+
    fold('hw-back-cut','Scassi passanti sulla schiena S1',
      columns(n('cutW','Larghezza')+n('cutH','Altezza')+n('cutSide','Dal lato del grezzo')+n('cutTop','Dall’alto del grezzo'))+
      '<p>Due rettangoli speculari. Le distanze partono dai bordi di S1 comprese le prese in cava. Azzera larghezza e altezza per escluderli.</p>'+pdf('backcut','Leggi scassi da PDF'),true)+
    '<div class="hw-row"><h3>Binario a parete</h3>'+pdf('rail','Importa PDF')+'</div>'+
    libraryForm('rail',{spec:a.railSpec})+
    fold('hw-wall-rail','Binario e punti a muro',columns(n('railHeight','Altezza binario')+n('railDepth','Sporgenza')+
      n('railTop','Bordo alto dal cielo')+n('railD','Ø fori del binario')+series('railHoles','Centri sul binario · X/Y',a.railPoints))+
      '<p>Fino a 8 coppie X/Y dalla sinistra e dall’alto del binario, guardando la parete. Lascia vuoto per non indicare posizioni. Ø 0 per diametro sconosciuto. I punti sono riferimenti di posa.</p>',true)+
    columns(n('kitPrice','Kit completo','CHF'))+'<p>Il prezzo del kit sostituisce i due prezzi di catalogo. A 0 vengono sommati il prezzo della coppia e quello del binario.</p></div></div>'+
    '<div class="hw-summary"><div id="hw-wall-preview" aria-live="polite"></div>'+
    '<p>Controlla le quote sull’articolo scelto, la presa in cava e il fissaggio alla struttura. Portata e ancoraggi a muro richiedono una verifica separata.</p></div></section>'
}

function bracketSketch(m){
  const a=m.mount,points=a.centers
  const w=Math.max(a.recess+12,60),h=Math.max(a.top+a.railHeight,...points.map(o=>o[1]+10))
  const k=Math.min(274/w,138/h),x=round((400-w*k)/2),y=20
  const X=u=>round(x+u*k),Y=v=>round(y+v*k)
  return '<svg role="img" aria-label="Fianco interno, prefori dal retro e dal cielo" viewBox="0 0 400 180" data-scale="'+k+'">'+
    '<path d="M'+x+' '+Y(h)+'V20H'+X(w)+'V'+Y(h)+'Z" stroke="#916e4e" fill="#f5e7d3"/>'+
    '<path d="M'+x+' '+Y(a.t)+'H'+X(w)+'M'+X(a.recess)+' 20V'+Y(h)+'" fill="none" stroke="#927859" stroke-dasharray="4 3"/>'+
    '<rect x="'+x+'" y="'+Y(a.top)+'" width="'+round(k*a.railDepth)+'" height="'+round(k*a.railHeight)+'" fill="#517185"/>'+
    points.map(([u,v],i)=>'<g data-point="'+i+'" transform="translate('+X(u)+' '+Y(v)+')"><title>'+fmt(u)+' / '+fmt(v)+' mm</title>'+
      '<circle fill="#145d49" stroke="#fff" r="8"/><text fill="white" font-size="10" text-anchor="middle" y="3.4">'+(i+1)+'</text></g>').join('')+
    '<g fill="#38594d" font-size="11"><text x="'+x+'" y="14" text-anchor="end">0 · Retro</text><text x="'+x+'" y="174">Y ↓</text><text x="'+X(w)+'" y="14">Fronte →</text>'+
    '<text x="384" y="174" text-anchor="end">'+points.length+' fori · Ø '+fmt(a.plateD)+'</text></g></svg>'
}
function wallSketch(p,m){
  const a=m.mount,back=m.parts.find(o=>o.id==='S1'),k=Math.min(284/p.w,155/p.h)
  const X=x=>round(149+(x-p.w/2)*k),Y=y=>round(15+y*k)
  const rect=(x,y,w,h,c)=>'<rect x="'+X(x)+'" y="'+Y(y)+'" width="'+round(w*k)+'" height="'+round(h*k)+'" fill="'+c+'" stroke="#685444" stroke-width=".7"/>'
  const row=(label,value)=>'<div><span>'+label+'</span><b>'+value+'</b></div>'
  const diagram=rect(0,0,p.w,p.h,'#d8ba96')+rect(p.t,p.t,p.w-2*p.t,p.h-2*p.t,'#f5e7d3')+
    rect(a.margin,a.top,a.span,a.railHeight,'#7290a3')+
    (m.hardwareIssues.length?'':a.wallPoints.map(([x,y])=>'<circle fill="#fff" stroke="#173b35" cx="'+X(x+a.margin)+'" cy="'+Y(y+a.top)+'" r="2.6"/>').join(''))+
    (back.notches||[]).map(n=>rect(back.xyz[0]+n.u,p.h-back.xyz[1]-n.v-n.h,n.w,n.h,'#fcfcfc')).join('')
  return '<h3>Posa · vista di fronte</h3><svg role="img" aria-label="Binario, fori e scassi sul retro" viewBox="0 0 298 183">'+diagram+'</svg>'+
    '<div class="hw-data">'+row('Binario',fmt(a.span)+' × '+fmt(a.railHeight)+' mm')+
    row('Dal cielo',fmt(a.top)+' mm')+row('Lembo retro',fmt(a.recess)+' mm')+
    row('Profondità utile',fmt(m.innerD)+' mm')+row('Prefori sui fianchi',m.hardwareIssues.length?'Sospesi':2*a.centers.length)+
    row('Scassi S1',m.hardwareIssues.length?'Sospesi':a.cutW?'2 × '+fmt(a.cutW)+' × '+fmt(a.cutH)+' mm':'Nessuno')+
    row('Punti binario',m.hardwareIssues.length?'Sospesi':a.wallPoints.length)+row('Ferramenta',franchi(railCost(a)))+'</div>'
}

export function wallEditor(form,preview){
  const field=k=>form.elements.namedItem('a.'+k),host=form.querySelector('#hw-bracket')
  const reset=form.querySelector('[data-wall-reset]'),text=field('plateHoles')
  const summary=form.querySelector('#hw-wall-preview')
  reset.onclick=()=>{text.value='';preview()}
  let points=[]
  drag(host,({point},{scale})=>{
    const previous=points,[x,y]=points[point]
    return (dx,dy)=>{
      const next=previous.slice(),snap=n=>Math.round(n*10)/10
      next[point]=[snap(x+dx/scale),snap(y-dy/scale)]
      text.value=wallPattern(next)
      preview()
    }
  })
  return (p,m,problem)=>{
    const enabled=field('mode').value==='rail'
    form.querySelector('#hw-wall-config').hidden=!enabled
    form.querySelector('#hw-wall-auto').hidden=!!text.value.trim()
    reset.hidden=!text.value.trim()
    const valid=enabled&&m?.mount?.mode==='rail'
    points=valid?hangerCenters(m.mount):[]
    host.innerHTML=valid?bracketSketch(m):''
    if(valid)summary.innerHTML=wallSketch(p,m)
    else summary.textContent=enabled?problem:'Seleziona Binario metallico per configurare la coppia di attaccaglie e il binario. Puoi anche caricare un profilo dal Catalogo o da un PDF.'
    for(const msg of [...(m?.hardwareIssues||[]),...(m?.hardwareWarnings||[])].slice(0,5)){
      const line=document.createElement('p')
      line.className='hw-error';line.textContent=msg;summary.append(line)
    }
  }
}
