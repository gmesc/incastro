import {camFields} from './eccentrici.js'
import {dryFit,fasteningChoices,fasteningHelp,dominoBase} from './serraggio.js'
import {blades,bladeFor,rails,locations,sawModes,connectors,caps8,caps14} from './parco.js'
import {woodCodes,rodCodes} from './consumi.js'
import {diameters,xlDiameters} from './domino.js'
import {fmt} from './misure.js'
import {esc} from './shop-dati.js'
import {join,button,row,notice} from './strumenti-ui.js'
import {maxToolBytes,parseTools,toolExamples,toolFile,mergeTools,applyTool,toolCaption} from './utensili.js'

function field(key,label,value,unit='mm'){
  return '<label class="line"><span>'+esc(label)+'</span><span class="input">'+
    '<input name="'+key+'" data-n type="text" inputmode="decimal" value="'+fmt(value)+'" autocomplete="off" required>'+
    '<small>'+esc(unit)+'</small></span></label>'
}
function select(key,label,value,options){
  return '<label class="line"><span>'+esc(label)+'</span><select name="'+key+'">'+
    join(options,([v,text])=>'<option value="'+v+'"'+(v===value?' selected':'')+'>'+esc(text)+'</option>')+'</select></label>'
}
function toggle(key,label,value){
  return '<label class="line toggle"><span>'+esc(label)+'</span><input name="'+key+'" type="checkbox" role="switch"'+
    (value?' checked':'')+'></label>'
}
export function machineSidebar(file,q,opt,combined,section){
  const f=file.fleet,e=q.estimate,s=q.stock,d=q.domino
  const machine=(name,html,open=false)=>'<details class="fleet-group"'+(open?' open':'')+'><summary>'+esc(name)+'</summary>'+html+'</details>'
  const use=(k,label)=>toggle('fleet.'+k,label,f[k])
  const set=(k,label,unit='mm')=>field('fleet.'+k,label,f[k],unit)
  const timing=(name,v,label='Tempo per operazione')=>field(name,label,v,'min')
  const choice=(k,label,items)=>select('fleet.'+k,label,f[k],items)
  const note=text=>'<p class="note">'+esc(text)+'</p>'
  const blade=(saw,name)=>choice('blade_'+saw,name,[['','Personalizzata'],...blades.filter(b=>b.saw===saw)
    .map(b=>[b.code,b.tooth+' · '+b.label+' · '+b.code])])+'<p class="note" data-blade="'+saw+'"></p>'
  const bits=(prefix,items)=>'<div class="fleet-bits">'+join(items,n=>'<label><input type="checkbox" name="domino.'+prefix+n+'" '+(d[prefix+n]?'checked':'')+'>Ø '+n+'</label>')+'</div>'
  const pack=select('location','Configurazione','lab',Object.entries(locations))+
    row(button('store-bench','Memorizza','outline')+button('load-bench','Richiama','link'))+
    '<p class="note" data-bench-status role="status"></p>'+
    note('Memorizza la dotazione nello spazio scelto. Salva le impostazioni per conservarla nel progetto. Tariffa e quantità restano comuni.')+
    (combined?note('Dotazione condivisa dai moduli della cucina.'):'')
  const cutting=select('stock.saw','Strategia',s.saw,Object.entries(sawModes))+
    machine('Sega a immersione · TSC 55 KEB',
      use('tsc','Disponibile')+field('stock.tsc','Solco lama',s.tsc)+field('estimate.rail','Corsa utile',e.rail)+
      timing('estimate.tsc',e.tsc,'Tempo per passata')+note('Con 0 la corsa resta da verificare. Scegli il binario in Utensili e accessori.'),true)+
    field('estimate.benchMax','Al banco fino a',e.benchMax)+
    machine('Sega da banco · DWE 7492',use('dewalt','Disponibile')+
      field('stock.dewalt','Solco lama',s.dewalt)+field('estimate.fence','Guida utile',e.fence)+
      field('estimate.cross','Trasversale',e.cross)+timing('estimate.dewalt',e.dewalt,'Tempo per passata'))+
    machine('Sega da banco · CSC SYS 50',use('csc','Disponibile')+
      field('stock.csc','Solco lama',s.csc)+field('stock.cscFence','Guida utile',s.cscFence)+
      field('stock.cscCross','Trasversale',s.cscCross)+timing('estimate.csc',e.csc,'Tempo per passata')+
      note('Art. 576820 · Abbina alla TSC. Sezioni già separate, spessore massimo 48 mm a 90°, guida fino a 280 mm e trasversale fino a 450 mm. Con 0 i trasversali restano sulla TSC.'))+
    machine('Troncatrici radiali · KAPEX',
      choice('ks','Modello',[['mitre','KS 120 REB'],['ks60','KS 60 E']])+
      toggle('mitre','Proponi sui pezzi sezionati',opt.mitre)+
      '<div data-ks-model="mitre">'+use('mitre','KS 120 disponibile')+
      field('mitreMax','Larghezza utile',opt.mitreMax)+field('mitreDepth','Spessore utile',opt.mitreDepth)+
      field('ksKerf','Solco misurato',opt.ksKerf)+timing('mitreTime',opt.mitreTime,'Tempo per taglio')+'</div>'+
      '<div data-ks-model="ks60">'+note('KS 60 E-SET · art. 561694')+use('ks60','KS 60 disponibile')+set('width60','Larghezza utile')+set('depth60','Spessore utile')+
      set('kerf60','Solco misurato')+set('time60','Tempo per taglio','min')+'</div>'+
      button('ks-spec','Carica capacità nominali a 90°','link')+note('Solo trasversali a 90°, con solco uguale a quello del piano. Verifica corsa e appoggio reali.'),true)+
    machine('Seghetto alternativo · PSC 420 EB',use('jig','Disponibile')+timing('curve',opt.curve,'Per scasso'))
  const routing=machine('Fresatrice verticale · OF 1400 EBQ',use('router','Disponibile')+
      toggle('cutout','Rifila gli scassi con dima',opt.cutout)+timing('estimate.channel',e.channel,'Per scanalatura')+
      timing('route',opt.route,'Per rifilo')+timing('gripTime',opt.gripTime,'Presa · per fresa e pezzo'))+
    machine('Pialla · EHL 65 EQ',toggle('plane','Coste con sovrametallo',opt.plane)+timing('planeTime',opt.planeTime,'Per costa'))
  const joining=select('domino.machine','Fresatrice',d.machine,[['domino','DF 500'],['xl','DF 700 XL']])+
    use('domino','DF 500 disponibile')+use('xl','DF 700 XL disponibile')+
    timing('estimate.mortise',e.mortise,'Mortasa DF 500')+set('xlTime','Mortasa XL','min')+set('lockTime','Connettore','min')+
    note('DF 700 EQ-Plus · art. 576430. Per scegliere misura, asse e gioco apri Giunti DOMINO. Passando alla XL il gioco largo diventa +3 mm.')
  const drilling=use('drill','Trapano disponibile')+timing('drill',opt.drill,'Per foro')+
    machine('Foratura in serie · LR 32-SYS',use('lr32','Con OF 1400')+
      choice('rail32','Binario forato',rails.filter(r=>r.perforated).map(r=>[r.name,r.name]))+
      set('lrTime','Per foro','min')+note('Art. 576799 · Cerca file di fori Ø 5 già quotate a passo 32 sui fianchi e sui divisori. Lascia gli altri fori al trapano.'))
  const banding=use('ka','Bordatrice CONTURO KA 65')+use('mfk','Rifilatrice MFK 700 KA')+
    choice('band','Coste',[['front','Anteriori scocca'],['fronts','Perimetro frontali'],['all','Tutto il perimetro']])+
    set('bandTime','Bordatura','min/m')+set('flushTime','Rifilo','min/m')+
    note('KA 65-Plus · art. 577838. MFK 700 KA EQ-Plus · art. 578711. Lo spessore viene sottratto dal grezzo su ogni costa bordata. Le quote di foratura si misurano dopo il rifilo.')
  const sanding=toggle('sand','Levigatrice ETS 125 REQ',opt.sand)+timing('estimate.sanding',e.sanding,'Per pannello')
  const accessories=machine('Lame per sega',blade('tsc','TSC 55 K')+blade('csc','CSC SYS 50')+blade('mitre','KS 120')+blade('ks60','KS 60')+
      note('Le larghezze di catalogo sono indicative. Il piano usa sempre il solco misurato nella sezione Taglio.'))+
    machine('Binari per sega a immersione',choice('rail','Binario FS',[['','Personalizzato'],...rails.map(r=>[r.name,r.name])])+
      note('La scelta di un nuovo binario azzera la corsa utile. Misurala con la sega montata.'))+
    machine('Frese e punte',field('groove.bit','Cava · Ø fresa',q.groove.bit)+note('DF 500 · mm')+bits('bit',diameters)+
      note('DF 700 XL · mm')+bits('xl',xlDiameters)+note('LR 32 · punta Ø 5. KV D8 · punta Ø 15 e dima BS-KV.'))+
    machine('Dime',note('LR 32-SYS per la foratura in serie. BS-KV per i connettori D8. La dima degli scassi si abilita in Fresatura.'))

  const imports=
    '<input hidden type="file" data-tool-file accept=".json,.csv,application/json,text/csv">'+
    row(button('tool-import','Importa utensili')+button('tool-save','Esporta','link','data-tool-export'))+
    '<div data-tool-status aria-live="polite"></div><div data-tool-preview></div><div data-library></div>'+
    '<details class="tool-help"><summary>Formato dei parametri</summary>'+
    '<p>File JSON o CSV con punto e virgola. Misure in mm. Per i binari indica la corsa utile misurata. A parità di tipo e nome, aggiorni la scheda esistente.</p>'+
    '<code>tipo;nome;corsa;diametro<br>binario;Guida A;1250;<br>fresa;Fresa A;;6</code>'+
    button('tool-model','Scarica esempio JSON','link')+'</details>'
  const qty=(key,label)=>field('order.'+key,label,file.order[key],'pz')
  const fastening=file.family?'':select('fastening','Serraggio',file.fastening||'manual',fasteningChoices(file))+'<div data-cam></div>'+
    '<p class="note" data-fastening></p>'
  const supplies=fastening+machine('Tasselli DOMINO',select('domino.wood','Legno',d.wood,[['beech','Faggio'],['sipo','Sipo']])+
      use('rods','Aste da Ø 8 in su')+note('Per i formati XL in Sipo privi di tasselli pronti si usano sempre aste da 750 mm. Verifica taglio e sagomatura.')+
      join(Object.entries(woodCodes),([wood,list])=>'<details class="tool-help"><summary>'+(wood==='beech'?'Faggio':'Sipo')+' · articoli</summary>'+
        join(Object.entries({...list,...Object.fromEntries(Object.entries(rodCodes[wood]).map(([d,id])=>[d+'x750',id]))}),([size,id])=>'<p class="note">'+size.replace('x',' × ')+' mm · '+id+'</p>')+'</details>'))+
    machine('Connettori D8 · KV-SYS',note('DF 500 · da 18 a 28 mm. Indica i kit aggiuntivi. I centri K sono calcolati su coppie compatibili. Verifica la dima BS-KV D15.')+
      join(['kv','msv','kv32','msv32'],k=>qty(k,connectors[k][0]))+qty('extra8','Faggio 8 × 36')+choice('cap8','KV-AK D15',Object.entries(caps8))+
      note('Profondità cieche per 3D e OBJ. Inserisci le misure del provino. Con 0 il fondo è indicativo. Le quote di officina restano riferite alla battuta.')+
      set('camDepth','Serraggio Ø 15')+set('lrDepth','LR 32 cieco Ø 5'))+
    machine('Connettori D14 · SV-SYS',note('DF 700 XL · da 30 mm. Indica i kit aggiuntivi. Per i giunti in piano servono almeno due kit fra tavole adiacenti. Verifica la battuta.')+
      qty('ev','Angoli')+qty('fv','Giunti in piano')+qty('wide14','Ampliamenti SV-V')+qty('extra14','Faggio 14 × 75')+choice('cap14','SV-AK D14',Object.entries(caps14)))+
    machine('Bordi e adesivi',set('bandHeight','Altezza bordo')+set('bandThickness','Spessore')+
      '<div data-glue>'+choice('glue','Colla tasselli',['Vinilico','Poliuretanico','Nessuno'].map(k=>[k,k]))+'</div>')+
    machine('Abrasivi',choice('grit','Grana',['P80','P100','P120','P150','P180','P220','P240','P320'].map(k=>[k,k])))
  const costs=field('estimate.rate','Manodopera',e.rate,'CHF/h')+timing('estimate.setup',e.setup,'Regolazione')+
    timing('estimate.transfer',e.transfer,'Cambio macchina')+timing('estimate.notch',e.notch,'Scasso ferramenta')+
    timing('estimate.assembly',e.assembly,'Prova per pezzo')
  return '<div class="optimizer-settings">'+section('Il mio parco macchine',pack)+section('Taglio',cutting)+
    section('Fresatura',routing)+section('Giunzioni',joining)+section('Foratura',drilling)+section('Bordatura',banding)+section('Levigatura',sanding)+
    section('Utensili e accessori',accessories+imports)+section('Materiali di consumo',supplies)+section('Costi e tempi',costs)+
    '<div class="ix-error" role="alert"></div></div>'
}

export function syncMachines(settings,file,all=false){
  const f=file.fleet,q=file.modules?.[0].q||file
  if(all)for(const input of settings.querySelectorAll('[name]')){
    const [group,key]=input.name.split('.')
    const value=key?(group==='fleet'||group==='order'?file:q)[group]?.[key]:file.process[group]
    if(value===undefined)continue
    if(input.type==='checkbox')input.checked=value
    else input.value=typeof value==='number'?fmt(value):value
    input.setCustomValidity('')
  }
  const help=settings.querySelector('[data-fastening]')
  if(help)settings.querySelector('[data-cam]').innerHTML=camFields(file,select)
  for(const input of settings.querySelectorAll('[name^="order."]'))input.disabled=dominoBase(file)
  if(help)help.textContent=fasteningHelp(file)+(dryFit(file)&&!dominoBase(file)?' I kit inseriti a mano usano i punti rimasti liberi.':'')
  settings.querySelector('[data-glue]').hidden=dryFit(file)
  for(const panel of settings.querySelectorAll('[data-ks-model]'))panel.hidden=panel.dataset.ksModel!==f.ks
  settings.querySelector('[data-ix=ks-spec]').textContent='Capacità nominali a 90° · 305 × '+(f.ks==='ks60'?60:88)+' mm'
  for(const label of settings.querySelectorAll('[data-blade]')){
    const b=bladeFor(f,label.dataset.blade)
    label.textContent=b?b.label+' · '+b.d+' × '+fmt(b.kerf)+' × '+b.bore+' mm · '+b.tooth+' · '+b.code:''
  }
  const id=settings.querySelector('[name=location]').value
  settings.querySelector('[data-ix=load-bench]').disabled=!file.benches?.[id]
  settings.querySelector('[data-bench-status]').textContent=locations[id]+(file.benches?.[id]?' · memorizzata':' · spazio libero')
}

export function mountTools(settings,file,api,refresh,changed){
  const find=key=>settings.querySelector('[data-'+key+']')
  const input=find('tool-file'),out=find('tool-status'),preview=find('tool-preview')
  let pending=[],sequence=0
  const list=(rows,controls)=>join(rows,(t,i)=>'<div class="tool-entry"><b>'+esc(t.nome)+'</b><small>'+esc(toolCaption(t))+'</small>'+
    (controls?row(button('tool-use','Usa','link','data-index="'+i+'"')+button('tool-remove','Rimuovi','link','data-index="'+i+'"')):'')+'</div>')
  const show=(message,error=false)=>{out.innerHTML=notice(message,error)}
  const paint=()=>{
    find('tool-export').disabled=!file.tools?.length
    find('library').innerHTML=list(file.tools||[],true)
  }
  input.addEventListener('change',async()=>{
    const entry=input.files[0],token=++sequence
    if(!entry)return
    input.value='';preview.replaceChildren();pending=[]
    try{
      if(entry.size>maxToolBytes)throw Error('Il file utensili supera 128 KiB.')
      const rows=parseTools(new TextDecoder('utf-8',{fatal:true}).decode(await entry.arrayBuffer()))
      if(token!==sequence||!settings.isConnected)return
      const merged=mergeTools(file.tools||[],rows)
      pending=rows
      const added=merged.length-(file.tools?.length||0)
      show('Anteprima · '+added+' nuovi, '+(rows.length-added)+' da aggiornare.')
      preview.innerHTML=list(rows,false)+row(button('tool-accept','Aggiungi al progetto','primary')+button('tool-cancel','Annulla','link'))
    }catch(err){if(token===sequence)show(err instanceof SyntaxError?'JSON non valido. Verifica il modello.':err.message,true)}
  })
  paint()
  return (cmd,el)=>{
    if(cmd==='tool-paint'){pending=[];preview.replaceChildren();out.replaceChildren();paint();return}
    const index=Number(el.dataset.index)
    if(cmd==='tool-import')input.click()
    if(cmd==='tool-model'||cmd==='tool-save'){
      api.saveFile(' - Utensili.json',toolFile(cmd==='tool-model'?toolExamples:file.tools),'application/json',file.name)
    }
    if(cmd==='tool-cancel'){pending=[];preview.replaceChildren();out.replaceChildren()}
    if(cmd==='tool-accept'||cmd==='tool-remove'){
      if(cmd==='tool-accept')file.tools=mergeTools(file.tools||[],pending)
      else file.tools.splice(index,1)
      pending=[];preview.replaceChildren();paint();changed();refresh()
      show(cmd==='tool-accept'?'Seleziona Usa per applicare le misure, poi salva le impostazioni.':'Scheda rimossa. Le misure attuali restano valide.')
    }
    if(cmd==='tool-use'){
      const selected=file.tools[index]
      const trial=structuredClone(file)
      applyTool(trial,selected)
      // Verifica anche le altre quote, compresa la larghezza della cava.
      api.preview(trial)
      applyTool(file,selected)
      if(['binario','immersione'].includes(selected.tipo)&&selected.corsa!==undefined)file.fleet.rail=''
      syncMachines(settings,file,true)
      changed();refresh()
      show(selected.nome+' · misure applicate alla prova. Salva le impostazioni per conservarle.')
    }
  }
}
