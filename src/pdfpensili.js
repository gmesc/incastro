import {fmt} from './misure.js'

// Ambito di un disegno. Un "binario" senza indicazioni sulla parete
// può essere una guida di cassetto. Si lascia selezionabile la destinazione.
export const wallTarget=target=>['hanger','rail','backcut'].includes(target)
const bracket=/attaccagli|reggipensil|agganc\w* (?:per )?pensil|sospension[ei] (?:per )?pensil|staff\w* (?:per )?pensil|cabinet hang|wall hang(?!ing rail)|hanging bracket|aufh[äa]ng(?:er|ung)|schrankaufh|hängebeschlag|suspente|attache (?:de )?meuble/i
const rail=/binari[oi]|barr[ae]|wall rail|mounting rail|hanging rail|suspension rail|rail (?:de )?(?:fixation|suspension|mural)|schiene|(?:wall|muro|parete) (?:holes|fori)|for[io] (?:a )?(?:muro|parete)/i
const wall=/pensil|sospens|parete|muro|attaccagli|reggipensil|aggancio|wall|cabinet|hanger|mounting rail|hanging rail|aufh[äa]ng|montageschiene|wandschiene|schrank|mural|fixation/i
export const cutName=/scass\w*|intagli\w*|\btacc[ah]\w*|notch\w*|cut[ -]?out|ausklink\w*|aussparung\w*|ausschnitt\w*|encoche\w*|découpe|apertura (?:sulla )?schiena|foro rettangolare/i
const back=/schiena|schienale|pannello posteriore|back panel|backboard|rückwand|panneau arrière/i
export function wallGuess(text){
  if(bracket.test(text))return 'hanger'
  if(rail.test(text)&&wall.test(text))return 'rail'
  if(back.test(text)&&cutName.test(text))return 'backcut'
  return ''
}
export const wallTitles={
  'a.plateHoles':'Attaccaglia · centri X/Y','a.plateD':'Attaccaglia · Ø preforo','a.plateDepth':'Attaccaglia · profondità',
  'a.plateURear':'Attaccaglia · dal retro','a.plateV':'Attaccaglia · dal cielo','a.platePitch':'Attaccaglia · interasse verticale',
  'a.railHoles':'Binario pensile · centri X/Y','a.railD':'Binario pensile · Ø fori','a.railHeight':'Altezza binario pensile',
  'a.railTop':'Binario pensile · dal cielo','a.railDepth':'Sporgenza binario pensile',
  'a.cutW':'Schiena · larghezza scasso','a.cutH':'Schiena · altezza scasso','a.cutSide':'Schiena · scasso dal lato','a.cutTop':'Schiena · scasso dall’alto',
  'hanger.minT':'Attaccaglia · spessore minimo','hanger.maxT':'Attaccaglia · spessore massimo',
  'rail.minWidth':'Binario · lunghezza minima','rail.maxWidth':'Binario · lunghezza massima',
  'hanger.maxKg':'Portata coppia attaccaglie (kg)','rail.maxKg':'Portata binario (kg)',
  'hanger.price':'Prezzo coppia attaccaglie (CHF)','rail.price':'Prezzo binario (CHF)'
}
const number='[+-]?\\d{1,4}(?:[.,]\\d{1,3})?'
const pair=new RegExp('('+number+')\\s*\\/\\s*('+number+')','g')
const read=s=>Number(String(s).replace(',','.'))
const value=n=>fmt(Math.round(read(n)*100)/100)
const reg=rx=>new RegExp(rx.replaceAll('~','('+number+')'),'i')
const after=(s,rx)=>reg('(?:'+rx.source+')\\s*[:=]?\\s*~').exec(s)?.[1]
const xName=/\b[xu](?=\b|\d)|dal retro|dal bordo posteriore|from (?:the )?(?:rear|back)|von hinten|ab hinterkante/
const railX=/da sinistra|dal (?:bordo |lato )?sinistro|from (?:the )?left|von links|ab linkskante/
const yName=/\b[yv](?=\b|\d)|dal cielo|dall['’ ]alto|dal bordo superiore|from (?:the )?top|von oben|ab oberkante/
const dia=/(?:ø|diametro|diameter|bohrdurchmesser|dia\.)/
const dep=/prof(?:ondit[àa])?\.?|depth|tiefe|deep|profondeur/
const spacing=/interasse(?: verticale)?(?: fori)?|passo verticale|(?:vertical )?(?:pitch|hole spacing)|bohrabstand|lochabstand|entraxe/
const boring=/for[oi]|foratur|centr[io]|hole|bohr|perçage|befestigung|[ø]/i
const nonMetric=/inch(?:es)?|zoll|\bcm\b|pollici|\d\s*["″]/
const widths=/larghezza(?: (?:dello )?scasso)?|width|breite|largeur/
const heights=/altezza(?: (?:dello )?scasso)?|height|höhe|hauteur/
const offset=/dal lato|distanza dal lato|rientro(?: (?:laterale|scasso))?|offset(?: x)?|from side|seitlicher abstand|dal bordo laterale|da sinistra/
const fromTop=/dal cielo|dall['’ ]alto|dal bordo superiore|from (?:the )?top|von oben|ab oberkante|offset y/
const pointKey=t=>t==='rail'?'a.rail':'a.plate'
export function wallText(lines,target){
  const fields=[],groups=new Map()
  let section=target,table=null
  const add=(key,n,note)=>{
    if(n==null)return
    const v=key.endsWith('Holes')?n:value(n)
    if(v!=='NaN'&&!fields.some(q=>q.key===key&&q.value===v))fields.push({key,value:v,note,source:'testo'})
  }
  const point=(key,u,v,note)=>{
    if(u==null||v==null)return
    if(!groups.has(key))groups.set(key,{list:new Set(),note})
    groups.get(key).list.add(value(u)+'/'+value(v))
  }
  for(const line of lines.slice(0,3000)){
    if(fields.length>100)break
    const note=line.slice(0,155),s=line.slice(0,650).normalize('NFKC').toLowerCase().replace(/[−–—]/g,'-').replace(/[⌀∅]/g,'ø').replace(/\s+/g,' ').trim()
    if(nonMetric.test(s)||/\b\d{1,4}\s*\/\s*\d{1,2}\s*\/\s*\d{2,4}\b/.test(s)){table=null;continue}
    if(table){
      const row=s.replace(/\bmm\b/g,'').trim()
      const items=row.match(new RegExp(number,'g'))||[],n=table.names.length
      if((items.length===n||items.length===n+1)&&!/[a-z/]/.test(row)){
        const d=Object.fromEntries(table.names.map((name,i)=>[name,items[items.length-n+i]]))
        point(table.key,d.x,d.y,note)
        add(table.key+'D',d.d,note)
        if(table.key==='a.plate')add('a.plateDepth',d.z,note)
        continue
      }
      table=null
    }
    if(/cassetto|drawer|schubkast|cerniera|tazza/i.test(s))continue
    const isCut=cutName.test(s),isRail=rail.test(s),isBracket=bracket.test(s)
    if(isCut||back.test(s)&&!isBracket&&!isRail&&!/\d/.test(s))section='backcut'
    else if(isRail&&!isBracket)section='rail'
    else if(isBracket&&!isRail||boring.test(s)&&/fianc|cabinet side|korpusseite/.test(s))section='hanger'
    const key=pointKey(section),metal=section==='rail'
    if(!/\d/.test(s)){
      if(section!=='backcut'&&/\b[xu]\b/.test(s)&&/\b[yv]\b/.test(s)){
        const names=Array.from(s.matchAll(/\b[xuyvdz]\b|ø|diam\w*|prof\w*|depth|tiefe/g),m=>m[0].match(/^[xu]$/)?'x':m[0].match(/^[yv]$/)?'y':m[0].match(/^(ø|d$|diam)/)?'d':'z')
        if(names.length>=2&&new Set(names).size===names.length)table={key,names}
      }
      continue
    }
    const spec=section==='backcut'?'hanger':section
    const weight=reg('(?:portata|carico(?: max)?|load(?: capacity| rating)?|tragkraft|belastbarkeit)\\D{0,25}~\\s*kg').exec(s)
    if(weight)add(spec+'.maxKg',weight[1],note)
    const price=reg('(?:prezzo|preis|price)\\D{0,20}?chf\\s*~').exec(s)||reg('(?:prezzo|preis|price)\\D{0,20}?~\\s*chf\\b').exec(s)
    if(price)add(spec+'.price',price[1],note)
    const range=reg('(?:spessore|thickness|dicke|stärke|lunghezza|length|länge)\\D{0,20}~\\s*(?:mm)?\\s*(?:-|a |to |bis |\\.\\.)\\s*~').exec(s)
    if(range){
      const length=/lunghezza|length|länge/.test(s),owner=length?'rail.':'hanger.',label=length?'Width':'T'
      add(owner+'min'+label,range[1],note);add(owner+'max'+label,range[2],note)
    }
    if(/(?:scala|scale|maßstab|massstab|échelle)\s*[:=]?\s*\d+\s*[:/]/.test(s))continue
    const size=reg('~\\s*(?:mm)?\\s*[x×✕*]\\s*~').exec(s)
    const text=size?s.replace(size[0],' '):s
    if(section==='backcut'){
      if(size){add('a.cutW',size[1],note);add('a.cutH',size[2],note)}
      add('a.cutW',after(s,widths),note);add('a.cutH',after(s,heights),note)
      add('a.cutSide',after(text,offset)??after(text,/\b[xu]\b/),note)
      add('a.cutTop',after(text,fromTop)??after(text,/\b[yv]\b/),note)
      continue
    }
    const d=after(s,dia)
    add(key+'D',d,note)
    const x=after(text,xName)??(metal?after(text,railX):null),y=after(text,yName)
    if(metal){
      add('a.railHeight',after(s,/altezza(?: (?:del )?binario)?|rail height|height|schienenhöhe|höhe|hauteur/),note)
      add('a.railDepth',after(s,/sporgenza|profondit[àa] (?:del )?binario|rail depth|projection|ausladung/)??(!boring.test(s)?after(s,dep):null),note)
      if(!boring.test(s)&&!x)add('a.railTop',after(s,fromTop),note)
    }else{
      add('a.platePitch',after(s,spacing),note)
      const drilled=d&&reg('(?:ø|diametro|diameter)\\s*~\\s*(?:mm)?\\s*[x×✕]\\s*~').exec(s)
      add('a.plateDepth',after(s,dep)??drilled?.[2],note)
    }
    if(x&&y&&(/\b[xuyv](?=\b|\d)/.test(text)||metal))point(key,x,y,note)
    else if(!metal){
      add('a.plateURear',x,note)
      add('a.plateV',y,note)
    }
    // Accetta Ø prima o dopo i centri. Codici articolo e misure
    // alternative separate da una barra non sono posizioni di foratura.
    const series=s.replace(/(?:ø|diam\w*|prof\w*|depth|tiefe|pitch|interasse|art\.?|codice|cod\.)\s*[:=]?\s*\d+(?:[.,]\d+)?\s*\/\s*\d+(?:[.,]\d+)?/g,' ')
    const pairs=[...series.matchAll(pair)]
    if(boring.test(series)||/\b[xu]\s*\/\s*[yv]\b/.test(series)||/^[\s;.,+\d/-]+(?:\s*mm)?$/.test(series)||pairs.length>1&&(isBracket||isRail)){
      for(const m of pairs)point(key,m[1],m[2],note)
    }
  }
  for(const [key,{list,note}] of groups){
    // Una serie usa una sola punta e una sola profondità. Non fondere
    // due schemi di foratura diversi letti nella stessa vista.
    if(['D','Depth'].some(k=>fields.filter(f=>f.key===key+k).length>1))continue
    if(list.size&&list.size<=(key==='a.rail'?8:16))add(key+'Holes',[...list].join(' '),note)
  }
  return fields
}
