import {icon} from './icons.js'

// Modo di puntamento: che cosa risponde al clic sul modello. Lo decide il
// percorso (fase e sezione in uso); la pillola lo dichiara accanto ai comandi
// delle viste e lascia forzarlo a mano finché non si cambia fase o sezione.
const aimNames={misure:'Misure dei pezzi',vani:'Vani',giunti:'Giunti',colore:'Colore',vista:'Solo vista'}
const short={misure:'misure',vani:'vani',giunti:'giunti',colore:'colore',vista:'solo vista'}
const lines={
  misure:'Tocca una superficie per modificarne la misura',
  vani:'Tocca un vano per sceglierlo nel pannello',
  giunti:'Tocca un bollino per aprire il giunto',
  colore:'Tocca un pezzo per colorarlo',
  vista:'Trascina per ruotare · scorri per ingrandire'
}
const extras={interni:' · Ripiani e divisori restano modificabili',maniglie:' · Trascina una maniglia per spostarla',accessori:' · Tocca un accessorio per modificarlo'}
// Riga di aiuto del modo. In composizione non ci sono bollini e il clic sceglie il modulo.
// `pins`: i bollini dei giunti sono a schermo; `kits`: il modello ha connettori da toccare.
export function aimHint({mode,keep=''},combined=false,{pins=true,kits=true}={}){
  if(combined&&mode==='vista')return 'Tocca un modulo per sceglierlo · Trascina per ruotare'
  if(combined&&mode==='giunti')return 'Tocca un connettore per aprire il giunto'
  // Senza bollini restano i connettori, se ci sono; altrimenti solo la vista.
  if(mode==='giunti'&&!pins)return (kits?'Tocca un connettore per aprire il giunto':lines.vista)+(extras[keep]||'')
  // Sequenza manuale aperta: i bollini sono interruttori.
  if(mode==='giunti'&&keep==='scelta')return 'Tocca un bollino per aggiungere o togliere il giunto dalla scelta'
  // Con più spazi in scelta il tocco non cambia vano: somma o toglie.
  if(mode==='vani'&&keep==='spazi')return 'Tocca uno spazio per aggiungerlo o toglierlo dalla scelta'
  return lines[mode]+(extras[keep]||'')
}

// Un <select> nativo sotto l'etichetta: tastiera, lettori di schermo e
// selettore del telefono senza script. «Automatico» compare solo a modo forzato.
export function aimPill(choose,el=document.createElement('div')){
  el.classList.add('aimPill')
  el.hidden=true
  el.setAttribute('role','group')
  el.setAttribute('aria-label','Clic sul modello')
  el.innerHTML='<div class="aimPick">'+icon('mouse',16)+'<span class="aimText" aria-live="polite" aria-atomic="true"><span class="aimLead">Clic<span class="aimWide"> sul modello</span>: </span><b></b></span>'+icon('down',14)+
    '<select aria-label="Che cosa risponde al clic sul modello" title="Scegli che cosa risponde al clic sul modello"></select></div>'+
    '<button type="button" class="aimAuto" hidden>'+icon('reset',15)+'<span class="aimWide">Automatico</span></button>'
  const select=el.querySelector('select'),word=el.querySelector('b'),auto=el.querySelector('.aimAuto')
  let listed=''
  select.addEventListener('change',()=>choose(select.value))
  auto.addEventListener('click',()=>{
    // Il comando sparisce: il fuoco resta sulla pillola.
    select.focus({preventScroll:true})
    choose('')
  })
  return {el,
    show(aim){
      el.hidden=!aim
      if(!aim)return
      el.dataset.mode=aim.mode
      el.toggleAttribute('data-forced',!!aim.forced)
      if(word.textContent!==short[aim.mode])word.textContent=short[aim.mode]
      const choices=aim.choices||Object.keys(aimNames),key=choices.join()
      if(listed!==key){
        listed=key
        select.innerHTML=choices.map(k=>'<option value="'+k+'">'+aimNames[k]+'</option>').join('')
      }
      select.value=aim.mode
      auto.hidden=!aim.forced
      auto.title='Automatico · torna al modo della fase: '+short[aim.auto||aim.mode]
    }
  }
}

// Sul banco la pillola sta accanto ai comandi delle viste; se non c'è posto
// prima dei comandi di destra, scende sotto di loro.
export function dockPill(el,cam,rival,stage){
  function place(){
    if(el.hidden||!cam.offsetWidth)return
    const gap=8,beside=cam.offsetLeft+cam.offsetWidth+gap
    const limit=rival.offsetWidth?rival.offsetLeft:stage.clientWidth
    const fits=beside+el.offsetWidth+gap<=limit
    el.style.left=(fits?beside:cam.offsetLeft)+'px'
    el.style.top=(fits?cam.offsetTop:cam.offsetTop+cam.offsetHeight+6)+'px'
  }
  const watch=new ResizeObserver(place)
  for(const node of [el,cam,rival,stage])watch.observe(node)
}
