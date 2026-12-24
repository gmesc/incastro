import {dryFit} from './serraggio.js'
import {esc} from './shop-dati.js'
import {fmt,round} from './misure.js'
import {isFront,grainSummary} from './venatura.js'
import {drawing} from './tavola.js'
import {tolerances,glueReview,glueMotion,trialMeasurements,glueFrames} from './tolleranze.js'
import {toleranceDefaults,glueDefaults,readOptions} from './opzioni.js'
import {join,button,num,pick,check,grid,row,bar,notice,table,patch,applyButton,toolDialog} from './strumenti-ui.js'

export function matchingDialog(api,ctx){
  const fronts=ctx.model.parts.filter(isFront),file=ctx.file
  if(file.family){
    const parts=ctx.model.parts.filter(o=>file.table?o.role==='tabletop':true)
    const text=file.table?.top==='solid'?'Disponi le tavole dal fronte al retro. La vena segue il lato A. Scegli la sequenza e segna il verso sul legno prima della giunzione.':'Controlla il verso della vena sui singoli pannelli. Il raggruppamento automatico richiede ante o frontali di cassetti.'
    toolDialog(api,'Venatura continua','ixGrain',notice(text)+
      table(['Pezzo','Materiale','Lato A','Vena'],parts.map(o=>[o.id+' · '+o.name,o.material,fmt(o.a)+' mm',o.grain?'Vincolata su A':'Libera'])),()=>{})
    return
  }
  const initial=file.matching||{axis:'x',scope:'all',ids:[]}
  const html=grid(pick('axis','Direzione sul mobile',initial.axis,[['x','Orizzontale'],['y','Verticale']])+pick('scope','Gruppo',initial.scope,
    [['all','Tutti i frontali'],['bay','Un gruppo per vano'],['selection','Scelta manuale']]),2)+
    '<div data-list>'+grid(join(fronts,o=>check('part',o.id+' · '+o.name,initial.ids.includes(o.id)).replace('name="part"','name="part" value="'+o.id+'"')),2)+'</div>'+
    '<div data-report aria-live="polite"></div>'+
    notice('Riquadro verde sul foglio e nessuna rotazione dei pezzi raggruppati. La vena si interrompe per lo spessore della lama, anche se la fuga di montaggio è diversa. In modalità mista le separazioni interne usano la TSC.')+
    bar(button('clear',ctx.combined?'Usa le impostazioni dei singoli moduli':'Disattiva','link')+applyButton('Applica al piano'))
  const form=toolDialog(api,'Venatura continua','ixGrain',html,(cmd)=>{
    if(cmd==='clear'){const v=structuredClone(file);delete v.matching;api.commit(v);api.close();return}
    const next=propose()
    if(cmd==='save'){
      if(!next)throw Error('Controlla il gruppo e il foglio.')
      api.commit(next);api.close()
    }
  })
  function propose(){
    const {scope,axis}=form.elements
    const manual=scope.value==='selection',out=form.querySelector('[data-report]')
    form.querySelector('[data-list]').hidden=!manual
    const ids=manual?Array.from(form.querySelectorAll('[name=part]:checked'),el=>el.value):[]
    const next={...file,matching:{scope:scope.value,axis:axis.value,ids}}
    const result=api.preview(next),layout=result.layout
    const info=grainSummary(layout),old=ctx.layout,summary=l=>l.sheets.length+' fogli · '+fmt(round(l.yield*100))+'% · '+l.sheets.reduce((n,s)=>n+s.cuts.length,0)+' passate'
    const bad=layout.grainErrors?.length||!info.length||layout.unplaced.length
    form.querySelector('[type=submit]').disabled=!!bad
    const panels=layout.sheets.filter(s=>s.sequences?.length)
    out.innerHTML=table(['Piano attuale','Anteprima'],[[summary(old),summary(layout)]])+
      (!info.length?notice('Scegli almeno due frontali nello stesso gruppo. Per aggiungerli, configura ante o cassetti nel mobile.',true):'')+
      join(info,r=>notice(r,!!layout.grainErrors?.length))+
      (layout.unplaced.length?notice('Fuori formato · '+layout.unplaced.join(', '),true):'')+
      join(panels.slice(0,4),s=>'<div class="ix-sheet">'+drawing(s)+'</div>')
    return bad?null:next
  }
  propose()
}

const toleranceLabels={saw:'Scarto di taglio',runout:'Variazione solco',bore:'Errore di foratura',router:'Errore di fresatura',
  stock:'Variazione spessore',edge:'Bordo non compensato',paint:'Finitura per faccia',square:'Fuori squadra ammesso',travel:'Gioco minimo in moto',wall:'Riserva pareti',web:'Lembo minimo scassi'}
const status={stop:'Critico',check:'Verifica',good:'Entro soglia'}
const tolerancesTable=rows=>[['Esito','Quota','Nominale','Perdita','Residuo','Obiettivo','Se fuori soglia'],
  ...rows.map(r=>[status[r.state],r.label,fmt(r.nominal),fmt(r.loss),fmt(r.rest),fmt(r.min),r.state==='good'?'—':r.action])]
export function toleranceDialog(api,ctx){
  const config={...toleranceDefaults(),...ctx.file.tolerances}
  const html=notice('Somma prudenziale degli scarti in mm. Sostituisci le ipotesi iniziali con misure su provini. Il bordo aggiunto qui vale per i lati senza compensazione. I frontali già bordati in Officina mantengono le quote finite.')+
    grid(join(Object.entries(config),([k,v])=>num(k,toleranceLabels[k],v)),4)+
    '<div data-live role="status"></div>'+
    '<details><summary>Come vengono calcolati i margini</summary><p>Per la fuga tra due frontali si sottraggono taglio, variazione del solco e finitura per ogni lato, più il fuori squadra. Si sottrae il bordo solo se il taglio non è già compensato. Il gioco della schiena si riduce per spessore, fresatura e due facce finite. Le quote più sfavorevoli rappresentano il gruppo. Per guide, cerniere e incassi prevalgono le schede specifiche.</p></details>'+
    bar(button('csv','Esporta CSV')+button('reset','Ripristina')+applyButton('Salva tolleranze'))
  const form=toolDialog(api,'Assistente delle tolleranze','ixTolerance',html,(cmd,el)=>{
    if(cmd==='change')patch(config,el)
    if(cmd==='reset'){
      Object.assign(config,toleranceDefaults())
      for(const k of Object.keys(config))form.elements[k].value=fmt(config[k])
    }
    const list=refresh()
    if(cmd==='csv')api.csv('Tolleranze',tolerancesTable(list),ctx.file.name)
    if(cmd==='save'){api.commit({...ctx.file,tolerances:config});api.close()}
  },{cls:'ix-wide'})
  function refresh(){
    readOptions({tolerances:config})
    const rows=tolerances(ctx,config)
    const stop=rows.filter(r=>r.state==='stop').length,review=rows.filter(r=>r.state==='check').length
    const report=tolerancesTable(rows)
    form.querySelector('[data-live]').innerHTML=notice(stop+' criticità · '+review+' da verificare · '+(rows.length-stop-review)+' entro soglia.',!!(stop+review))+table(report[0],report.slice(1))
    return rows
  }
  refresh()
}
export function glueDialog(api,ctx){
  const dry=dryFit(ctx.file),title=dry?'Prima del serraggio':'Prima dell’incollaggio'
  const frames=glueFrames(ctx)
  if(!frames.length){api.modal(title,notice('Solo vano lavastoviglie, senza cassa da assemblare. Controlla supporti del piano e posa del frontale.'));return}
  const motion=glueMotion(ctx)
  const log=api.progress(ctx,dry?'serraggio':'colla',glueReview(ctx,undefined,motion).actions)
  const confirm=new Set(Array.isArray(log.value?.checked)?log.value.checked:[])
  const g=trialMeasurements(ctx,log.value?.measure||ctx.file.glue)
  const html='<h3>Prova a secco · misure effettive</h3>'+
    notice(ctx.file.table?'Confronta le diagonali in pianta sulla struttura, tra gli angoli esterni degli appoggi in alto. Per il piano in massello misura anche le tavole affiancate.':
      ctx.file.volume?'Misura le due diagonali della bocca esterna in pianta, senza il coperchio.':'Misura le diagonali tra gli spigoli esterni della cassa, sopra lo zoccolo, con le ante smontate. Controlla ogni modulo separatamente.')+
    join(frames,({label,nominal},i)=>{
      const t=i?g.frames[i-1]:g,key=i?'frames.'+(i-1)+'.':''
      return grid('<b>'+esc(label)+' · '+fmt(nominal)+' mm nominali</b>'+num(key+'diag1','Diagonale 1',t.diag1)+num(key+'diag2','Diagonale 2',t.diag2))
    })+grid(num('span','Apertura utile morsetti',g.span)+
      num('clamps','Morsetti disponibili',g.clamps,'pz')+num('needed','Morsetti necessari',g.needed,'pz')+(dry?'':num('minutes','Durata della prova',g.minutes,'min')+
      num('available','Tempo utile colla',g.available,'min')),4)+
    notice('Zero indica una misura da completare. Misura lo stesso telaio fra gli stessi riferimenti. Il controllo non stima la resistenza della giunzione.')+
    '<div data-live></div><div data-checks></div><div data-readiness aria-live="polite"></div>'+
    bar(button('reset','Nuova prova')+(motion.length?button('motion','Collisioni dinamiche'):'')+button('csv','Esporta CSV')+applyButton('Salva misure'))
  const form=toolDialog(api,title,'ixGlue',html,(cmd,el)=>{
    if(cmd==='reset'){
      confirm.clear()
      Object.assign(g,trialMeasurements(ctx,{}))
      for(const el of form.querySelectorAll('input[data-n]')){
        el.value=fmt(el.name.split('.').reduce((x,k)=>x[k],g));el.setCustomValidity('')
      }
    }
    if(cmd==='change'){
      if(el.name==='verify'){const n=+el.dataset.index;if(el.checked)confirm.add(n);else confirm.delete(n)}
      else{patch(g,el);confirm.clear()}
    }
    if(!Number.isInteger(g.needed)||!Number.isInteger(g.clamps))throw Error('Indica un numero intero di morsetti.')
    readOptions({glue:g})
    const result=update()
    log.save({measure:g,checked:[...confirm]})
    if(cmd==='motion'){api.motion(ctx);return}
    if(cmd==='save'){api.commit({...ctx.file,glue:g});api.close()}
    if(cmd==='csv')api.csv(title,[['Verifica','Esito','Dettaglio'],...frames.map(({label,nominal},i)=>{
      const f=i?g.frames[i-1]:g
      return [label,'Misure','Diagonali '+fmt(f.diag1)+' / '+fmt(f.diag2)+' mm · nominale '+fmt(nominal)+' mm']
    }),...result.rows.map(o=>[o.label,status[o.state],o.info]),
      ...result.actions.map((label,i)=>[label,confirm.has(i)?'Confermato':'In attesa',''])],ctx.file.name)
  })
  function update(){
    const {rows,ready,actions}=glueReview(ctx,g,motion)
    form.querySelector('[data-live]').innerHTML=table(['Verifica','Esito','Dettaglio'],rows.map(q=>[q.label,status[q.state],q.info]))
    form.querySelector('[data-checks]').innerHTML=join(actions,(label,i)=>check('verify',label,confirm.has(i)).replace('name="verify"','name="verify" data-index="'+i+'"'))
    const open=rows.filter(r=>r.state!=='good').length+actions.filter((o,i)=>!confirm.has(i)).length
    form.querySelector('[data-readiness]').innerHTML=notice(!open&&ready?'Lista completata per le misure indicate.':'Restano '+open+' controlli. Risolvili prima di '+(dry?'serrare.':'incollare.'),open>0)
    return {rows,actions}
  }
  update()
}
