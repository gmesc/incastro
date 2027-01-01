// I modelli sono ricette modificabili. Ogni modulo è un progetto completo
// e può essere aggiunto da solo, duplicato o fuso con una cassa adiacente.
import {fromTemplate,newProject,tableProject,volumeProject} from './mobile.js'
import {readKitchen,newKitchen,configure,generateModule} from './cucina.js'
import {defaultIsland,defaultCover,frameFor} from './composizione.js'
import {isWall} from './cucina.js'
import {hingeDefaults,drawerDefaults} from './ferramenta.js'
import {specDefaults} from './compatibilita.js'
import {frontDefaults} from './posa.js'
import {setHanging} from './sospensioni.js'
import {setRecess,recessDefaults} from './prese.js'
import {slideDefaults} from './scorrevoli.js'
import {cutFor} from './piani.js'

export const patterns=[
  ['tavola','Isole','Pranzo sul retro','Tre basi da 600, piano sporgente e tre posti. La fascia scura gira sui quattro lati.'],
  ['bar','Isole','Due quote e bancone','Il bancone arretrato lascia libero il lato di lavoro. Regola quota, profondità e sbalzo.'],
  ['bifronte','Isole','Cucina e libreria','Due file schiena contro schiena. Dal soggiorno si aprono cassetti e vani a giorno.'],
  ['atlante','Isole','Isola 2200 · lavaggio e libri','Lavello e lavastoviglie affacciati sulla cucina, quattro moduli a giorno sul retro e 60 mm per i passaggi.'],
  ['bordo','Isole','Bordo e lavello','Il bordo trattiene gli oggetti. Le dime del lavello e del rubinetto restano modificabili.'],
  ['testa','Isole','Colazione di testa','Un posto sul lato corto e un vano a giorno sul retro. Il piano si allunga a destra.'],
  ['linea','Cucine','Linea con pensili','Gola superiore allineata su ante e cassetti. I pensili sono sfalsati e un’unica fascia chiude lo zoccolo.'],
  ['lavaggio','Cucine','Lavaggio e contenimento','Lavello, vano lavastoviglie e cassetti tra i fianchi. Verifica il rientro reale del piede.'],
  ['nicchia','Armadi','Parete con nicchia','Due colonne scure incorniciano una nicchia color ocra e un pensile a filo.'],
  ['guardaroba','Armadi','Ante alte e cassetti','Abbina il vano lungo alla cassettiera. Unisci i due moduli in una cassa sola: al posto dei due fianchi resta un divisorio.'],
  ['scorrevole','Soggiorno','Madia scorrevole','Una cassa a due piste e un terminale aperto. Prova corsa e sormonto con prese fresate o sporgenti.'],
  ['madia','Soggiorno','Madia con vuoto centrale','Tre casse compatibili. Fondere la prima coppia e poi la terza restituisce una scocca unica.'],
  ['gradini','Soggiorno','Libreria a gradini','Sei vani su tre livelli. Modifica la quota di posa dei volumi superiori.'],
  ['parete','Soggiorno','Pensili con vena continua','Tre pensili affiancati con listelli di sospensione e maniglie verticali.'],
  ['griglia','Soggiorno','Griglia di cassetti','Sei frontali, due moduli simmetrici. Prova «Una cassa sola» e confronta la distinta.'],
  ['notte','Camera','Testiera con comodini','Contenitore centrale dietro il letto e due comodini con cassetto. Dimensiona il vano sul materasso.'],
  ['letto','Camera','Letto a contenitori','Quattro moduli a pavimento formano un basamento doppio. Verifica portata, ventilazione e rete.'],
  ['banco','Tavoli','Banco tra due basi','Un piano attraversa la luce per la seduta. Regola il distacco della seconda base.'],
  ['tavolo','Tavoli','Tavolo a spalle e terminale','Un tavolo a due spalle accostato a una base contenitore alla stessa quota.'],
  ['scrivania','Tavoli','Scrittoio a L e archivio','Gambe a L e cassettiera indipendente. Puoi spostare la cassettiera nella fila posteriore.'],
  ['tavolino','Tavoli','Tavolino con nicchia','Un cassetto e un volume aperto sullo stesso basamento visivo. Due casse da unire.'],
  ['cubi','Tavoli','Tavolini in coppia','Due volumi aperti a quote diverse. Cambia il numero delle facce nel singolo modello.']
].map(([id,category,name,detail])=>({id,category,name,detail}))

const dark='#363c3a',green='#35675f',clay='#b35c36',ochre='#d1a046'
const empty=(n=0,levels=[])=>({n,levels,doors:0})
const inset=()=>({...frontDefaults(),door:'inset',drawer:'inset',hingeGap:3,between:3})
const doors=(n=1,hand='sx',count=1,hinges=2,levels=[])=>({...empty(n,levels),doors:count,fronts:inset(),
  hinge:{...hingeDefaults(),angle:90,count:hinges,hand,spec:{...specDefaults('hinge'),mount:'inset',name:'Cerniera interna · campione'}}})
const drawers=(count,depth,n=0,levels=[])=>({...empty(n,levels),fronts:inset(),drawers:{...drawerDefaults(),count,depth,length:depth,
  spec:{...specDefaults('guide'),mount:'inset',name:'Guida laterale · campione'}}})
const tint=(p,ids,hex)=>{
  p.finishes??={}
  for(const id of ids)p.finishes[id]={mat:'betulla',grain:true,tint:hex}
}
function paintFronts(p,hex){
  for(const [i,b] of p.bays.entries()){
    if(b.doors)tint(p,Array.from({length:b.doors},(_,k)=>'A'+(i+1)+'.'+(k+1)),hex)
    if(b.drawers)tint(p,Array.from({length:b.drawers.count},(_,k)=>'CF'+(i+1)+'.'+(k+1)),hex)
  }
}
function pattern(id,current){
  const recipe=patterns.find(o=>o.id===id)
  if(!recipe)throw Error('Scegli una composizione disponibile.')
  const f=newKitchen(current)
  f.name=recipe.name;f.modules=[]
  const add=(q,opts={})=>{
    const entry={type:'custom',space:0,q,...opts}
    f.modules.push(entry)
    return entry
  }
  const cab=(name,w,h,d,base,bay,colour='',opts={},grip='pocket')=>{
    const p=Object.assign(fromTemplate(4,current,18),{name,w,h,d,base,mat:'betulla',grain:true,
      back:6,backMode:'groove',bays:[bay],bottomFit:'cover',topFit:'cover',gap:3})
    if(colour)paintFronts(p,colour)
    if(grip&&(bay.doors||bay.drawers))setRecess(p,recessDefaults(grip))
    if(opts.type==='wall')setHanging(p,'mode','cleat')
    return add(p,opts)
  }
  const base=(name,w,bay,colour='',opts={},grip='pocket')=>cab(name,w,840,578,120,bay,colour,opts,grip)
  const book=(w,space=0)=>cab('Libri e tovagliette',w,840,310,120,drawers(1,250,1,[360]),green,{side:'rear',space})
  const caseOf=(type,w,space=0)=>{
    const unit=configure(generateModule(type,current),{mat:'betulla',w,space,gap:4})
    if(type==='sink'||type==='hob'){
      unit.q.bays[0].hinge={...hingeDefaults(),angle:90}
      setRecess(unit.q,recessDefaults())
    }
    f.modules.push(unit)
    return unit
  }
  const link=(s={},mode='all',mat='rovere',t=36)=>{
    f.island={...defaultIsland(),...s}
    if(mode)f.cover=defaultCover(mode)
    const a=frameFor(f,isWall).tops[0]
    f.tops=[{...a,t,mat}]
    return f.tops[0]
  }
  function wet(top,x,y){
    const sink=cutFor('sink',top,x),tap=cutFor('tap',top,x)
    sink.y=y;tap.y=y+240
    top.cuts=[sink,tap]
  }
  const triplet=()=>{
    base('Stoviglie',600,doors(1,'sx'),green)
    base('Tre cassetti',600,drawers(3,500),green)
    base('Dispensa',600,doors(1,'dx'),green)
  }
  switch(id){
    case 'tavola':
      triplet();link();break
    case 'bar':
      triplet();link({level:'bar',back:35,extension:310,depth:500,height:1080,seat:750,mat:'noce'},'all','bianco');break
    case 'bifronte':
      triplet()
      for(let i=0;i<3;i++)book(600)
      f.jointGap=32;link({back:25},'all','bianco');break
    case 'atlante':{
      base('Posate e tovaglie',432,drawers(3,500),green)
      caseOf('sink',800,18);caseOf('dishwasher',600,18)
      base('Utensili',332,doors(1,'dx'),green)
      for(let i=0;i<4;i++)cab('Libri e tovagliette '+(i+1),550,840,300,120,drawers(1,250,1,[360]),green,{side:'rear'})
      f.jointGap=60
      const top=link({back:20,front:42,left:0,right:0},'all','betulla')
      f.cover.toe=65;f.cover.toeH=120
      wet(top,850,310);top.cuts[1].y=555;break
    }
    case 'bordo':{
      base('Utensili',500,drawers(3,500),dark)
      caseOf('sink',800,18)
      base('Ripiani',500,doors(1,'dx'),dark,{space:18})
      const top=link({level:'rim',back:85,height:955,wallT:20},'all','betulla')
      wet(top,938,292);break
    }
    case 'testa':
      base('Due ante',900,doors(1,'sx',2),clay)
      base('Cassettiera',600,drawers(3,500),clay)
      book(750);book(750);f.jointGap=20;link({edge:'right',back:20,right:370});break
    case 'linea':
      triplet()
      for(const {q} of f.modules){
        q.frontT=20
        const b=q.bays[0]
        b.fronts.topGap=22
        if(b.drawers)b.fronts.between=22
        setRecess(q,{...recessDefaults('lip'),orient:'horizontal'})
      }
      caseOf('wall',800);caseOf('wall',800)
      for(const entry of f.modules.slice(-2)){
        entry.q.bays=[doors(1,'sx',2)];entry.q.d=320
        setRecess(entry.q,{...recessDefaults('round'),shift:-250})
      }
      f.modules[3].space=100
      link({back:0,left:0,right:0},'front');break
    case 'lavaggio':{
      base('Ripiani',440,doors(1,'sx'),dark)
      caseOf('sink',800,18);caseOf('dishwasher',600,18)
      base('Biancheria',420,drawers(3,500),dark,{space:18})
      const top=link({front:42,back:0,left:0,right:0},'front','bianco')
      f.cover.toe=65;f.cover.toeH=120
      wet(top,858,310);break
    }
    case 'nicchia':{
      const column=hand=>cab('Colonna',500,2250,600,80,{...doors(2,hand,1,4,[424,1830]),drawers:drawers(1,480).drawers},dark)
      column('sx')
      const b=drawers(3,480,1,[860]);b.drawers.heights=[420]
      const {q}=cab('Nicchia',980,1430,600,80,b,dark)
      tint(q,['S1','F1','F2','R1.1','C1'],ochre)
      column('dx')
      cab('Sopraporta',980,820,600,0,doors(1,'sx',2),dark,{space:500,type:'wall'})
      f.level=1430;f.cover=defaultCover('front');break
    }
    case 'guardaroba':
      cab('Guardaroba',720,2210,600,90,doors(1,'sx',2,5,[1720]),dark)
      cab('Ripiani e biancheria',480,2210,600,90,drawers(2,460,3,[470]),dark)
      f.cover=defaultCover('front');break
    case 'scorrevole':{
      const {q}=cab('Scorrevoli interne',1200,650,400,82,empty(1))
      q.bays.push(empty(1));q.sliding=slideDefaults()
      tint(q,['A1.1','A1.2'],green)
      setRecess(q,recessDefaults('pocket'))
      cab('Terminale',360,650,400,82,empty(1))
      f.cover=defaultCover('sides');break
    }
    case 'madia':
      cab('Anta sinistra',570,720,400,100,doors(),green)
      cab('Vano centrale',460,720,400,100,empty(1))
      cab('Anta destra',570,720,400,100,doors(1,'dx'),green)
      f.cover=defaultCover('sides');break
    case 'gradini':
      for(let i=0;i<3;i++)for(let j=0;j<3-i;j++)
        cab('Vano '+(i+1)+' · '+(j+1),460,410,315,0,(j+i)%3===1?doors(0):empty(),green,{rise:i*410},'round')
      break
    case 'parete':
      for(let i=0;i<3;i++){
        const {q}=cab('Pensile '+(i+1),500,690,320,0,doors(1,i===2?'dx':'sx'),'',{type:'wall'},'slot')
        q.recess.shift=-216
      }
      f.matching={axis:'x',scope:'all',ids:[]};break
    case 'griglia':
      for(let i=0;i<2;i++)cab('Tre cassetti',550,700,450,74,drawers(3,380),clay,{},'slot')
      f.matching={axis:'x',scope:'all',ids:[]};f.cover=defaultCover('front');break
    case 'notte':
      cab('Comodino sinistro',460,435,365,60,drawers(1,300,1,[162]),green)
      for(let i=0;i<2;i++)cab('Testiera '+(i+1),820,920,205,60,empty(1,[650]))
      cab('Comodino destro',460,435,365,60,drawers(1,300,1,[162]),green)
      break
    case 'letto':
      for(const side of ['front','rear'])for(let j=0;j<2;j++)
        cab('Pedana '+(side==='rear'?'sinistra':'destra'),1000,345,800,65,drawers(1,650),dark,{side},'tray')
      f.cover=defaultCover('all');break
    case 'banco':
      cab('Ripiani',460,725,585,80,empty(1))
      cab('Cassettiera',460,725,585,80,drawers(3,480),clay,{space:880},'tray')
      link({left:0,right:0,front:35,back:0,edge:'front',seat:460,knee:420},'','betulla',30)
      break
    case 'tavolo':
    case 'scrivania':{
      const desk=id==='scrivania'
      const q=Object.assign(tableProject(current,desk?'elle':'spalle'),{name:desk?'Scrittoio':'Tavolo',w:desk?1200:1600,h:750,d:desk?610:820,t:24,mat:'betulla'})
      Object.assign(q.table,{inset:desk?56:120,width:96,apron:80,topT:desk?24:30})
      add(q)
      cab(desk?'Archivio':'Terminale',desk?420:360,750,q.d,80,desk?drawers(3,500):doors(1,'dx'),green,{space:desk?30:0})
      break
    }
    case 'tavolino':
      cab('Cassetto',480,350,600,70,drawers(1,500),clay,{},'slot')
      cab('Nicchia',340,350,600,70,empty())
      f.cover=defaultCover('all');break
    case 'cubi':
      for(const [w,h,space] of [[480,380,0],[360,510,30]])
        add({...volumeProject(current,5,'bottom'),w,h,d:w,t:18,mat:'betulla',name:'Tavolino '+w},{space})
      break
  }
  return f
}
export const makePattern=(id,current=newProject())=>readKitchen(pattern(id,current))
