// Prospetto a caselle: un pulsante con spunta per ogni vano o spazio, disposto
// in percentuale sulla geometria vera del mobile visto dal fronte. Lo usano
// le schiene divise per gruppi e i frontali su più spazi.
import {esc} from './shop-dati.js'
import {fmt} from './misure.js'

const pct=n=>fmt(n*100).replace(',','.')+'%'
// Un rettangolo in frazioni del prospetto: da sinistra, dal basso, larghezza, altezza.
export const mapBox=([x,y,w,h])=>'left:'+pct(x)+';bottom:'+pct(y)+';width:'+pct(w)+';height:'+pct(h)
// `box` è il rettangolo della casella, `vars` le variabili di stile, `attr` gli attributi in più, `body` ciò che la casella mostra.
export const mapCell=({command,key,checked,label,title=label,box,vars='',attr='',body=''})=>
  '<button type="button" data-do="'+command+'" data-value="'+key+'" role="checkbox" aria-checked="'+checked+'" aria-label="'+esc(label)+'" title="'+esc(title)+
  '" style="'+vars+mapBox(box)+'"'+attr+'>'+body+'</button>'
// Riga di scorciatoie sotto il prospetto: «Intera fila 1 2 3».
export const mapLevels=(name,buttons)=>'<div class="backLevel"><span>'+name+'</span>'+buttons+'</div>'
// `title` e `tools` stanno in testata; `ratio` è larghezza su altezza del prospetto;
// `rows` e `columns` danno la misura minima delle caselle; `cells` è già HTML.
export function spaceMap({kind='',title,tools='',frame='',ratio,rows,columns,cells,levels='',foot=''}){
  return '<div class="backMap'+(kind?' '+kind:'')+'"><div class="backMapHead"><strong>'+title+'</strong>'+tools+'</div>'+
    '<div class="backMapFrame"'+frame+'><div class="backMapGrid" style="--ratio:'+ratio+';--rows:'+rows+';--columns:'+columns+'">'+
    cells+'</div></div>'+levels+foot+'</div>'
}
