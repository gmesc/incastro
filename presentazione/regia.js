// Il montaggio e la camera condividono una coordinata di posa. L'orologio
// la converte nei secondi effettivi scelti in regia anche scorrendo all'indietro.
export const foglioScelto=0 // indice a partire da zero
export const centroFoglio=(i,w=3050,h=1525)=>[1500+(i%3-1)*(w+240),900+(i<3?1:-1)*(h+367)/2,-200]
export const scenaFoglio=centroFoglio(foglioScelto)
export const mobili=['selva','argilla','riva','nido','piega']
// Inizio, fine, modello, dettaglio. Dopo il movimento della camera
// restano almeno due secondi di fermo immagine per leggere le quote.
export const tappeShowroom=[[36,47,1,2],[47,58,2,4],[58,69,3,5],[69,80,4,3],[80,89,5,0]]
export const rallentamentoShowroom=1.5
export const durataShowroom=(tappeShowroom.at(-1)[1]+1)*rallentamentoShowroom
export const scene=[
  [0,'inizio','Selva 300','Dal disegno|al mobile.','Tu disegni il mobile. Incastro calcola pezzi e materiali, poi stima tempi e costi.'],
  [4,'progetto','Progetto','Cambia una|misura.','Allarga un vano. Le misure di ripiani e frontali si aggiornano insieme alla distinta.'],
  [8,'materiali','Render','Prima di|ordinare.','Accosta il verde dell’MDF alla betulla a vista. Il render mostra anche il bordo dell’asola.'],
  [10.9,'guide','Guide','La guida|giusta.','Scegli la guida. Incastro quota i fori sul fianco e sul cassetto.'],
  [13.25,'aperture','Aperture','Si aprono|insieme?','Controlla gli ingombri di ante e cassetti prima di tagliare.'],
  [16.5,'ferramenta','Ferramenta','Dal PDF|ai fori.','Importa la scheda della cerniera in PDF o da scansione. Verifica le quote e trasferisci i fori.'],
  [21,'giunto','Giunto','Guarda|dentro.','Il DOMINO entra 20 mm per lato. Incastro segnala se le mortase incontrano una scanalatura.'],
  [25.5,'esploso','Esploso','Hai già un|modello 3D?','Importa un file OBJ, STL o GLB. Verifica i pannelli e i giunti riconosciuti da Incastro.'],
  [31,'nesting','Nesting','Quanto legno|serve?','Incastro dispone i pezzi per materiale e spessore. Vedi quanti fogli ordinare e quali ritagli conservare.'],
  [36,'taglio','Laboratorio','Dal foglio|al fianco.','Incastro indica dove tagliare il fianco sinistro F1. Il suo codice ti accompagna fino al montaggio.'],
  [40,'pezzi','Fresatura','Una fila di|DOMINO.','La tavola indica dove mettere la battuta. Segui la DF 500 mentre apre tre mortase sul fianco.'],
  [44,'struttura','Montaggio 01','Ogni pezzo|al suo posto.','Ritrovi il fianco F1 a sinistra. Le mortase si allineano ai ripiani e la scanalatura accoglie la schiena S1.'],
  [48.5,'scocca','Montaggio 02','Quanto tempo|serve?','Imposta i tempi delle lavorazioni. Incastro stima quante ore servono per tagliare, forare e montare il mobile.'],
  [52.5,'frontali','Montaggio 03','Quanto|costa?','Con i tuoi prezzi e la tariffa oraria confronti il costo delle varianti, ferramenta compresa.'],
  [58,'casa','Interni','Al suo|posto.','Mostra il progetto al cliente o scegli le finiture per casa tua. Puoi salvare e confrontare più varianti.'],
  [65,'showroom','Showroom','Come si|monta?','Scegli un mobile e apri l’esploso. Vedi dove si incontrano i pannelli e come li uniscono i DOMINO.']
].map(([t,id,nome,titolo,testo])=>({t,id,nome,titolo,testo}))
export const durata=scene.at(-1).t
export const fasiBanco={
  taglio:{tempi:[34.97,35.67,36.65,37.62],soglie:[35.35,36.04,36.91],nomi:['Taglio','Tavola','Fresa','Fori'],viste:['taglio','tavola-f1','cava-f1','fori-f1']},
  pezzi:{tempi:[38.18,40,41.92],soglie:[38.5,41.55],nomi:['Centri','DF 500','Mortase'],viste:['centri-f1','pezzi','mortase-f1']}
}
export const primaPosa=s=>s.id==='taglio'?fasiBanco.taglio.tempi[0]:s.id==='ferramenta'?poseCerniera[0]:s.t
export const faseBanco=(id,t)=>fasiBanco[id].soglie.filter(v=>t>=v).length
export const poseCerniera=[15.56,16.68,17.87]
export const faseCerniera=t=>t<16.12?0:t<17.15?1:2
export const mostraCerniera=t=>1-finestra(t,15.22,15.55,17.08,17.65)
export const sagomaCerniera=t=>finestra(t,15.10,15.55,15.94,16.47)
export const riportoCerniera=t=>finestra(t,15.42,15.96,17.1,17.42)
export const lim=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export const mix=(a,b,f)=>a+(b-a)*f
export function step(t,a,b){const f=lim((t-a)/(b-a));return f*f*(3-2*f)}
export const finestra=(t,a,b,c,d)=>step(t,a,b)*(1-step(t,c,d))
export const indice=t=>scene.reduce((n,s,i)=>i&&t>=(scene[i-1].t+s.t)/2?i:n,0)

// Coppie [posa finale, secondi]. I tratti brevi attorno a una posa
// stabile lasciano leggere quote e testi senza bloccare lo scroll inverso.
const prese={
  inizio:[[2,5]],
  progetto:[[4,2.7],[5.15,3.3],[6,1]],
  materiali:[[7.72,2.5],[9.15,4],[9.45,0.5]],
  guide:[[10.7,2.2],[11.25,2.3],[12.075,1.5]],
  aperture:[[13.55,2.69],[13.72,2],[14.875,2.31]],
  ferramenta:[[15.55,1.35],[15.94,2.65],[16.47,1.5],[17.08,2.5],[17.65,1.5],[18.02,2.5],[18.75,1]],
  giunto:[[19.7,1.5],[21.27,2.5],[21.95,2.5],[23.25,1.5]],
  esploso:[[25.5,2.5],[26.3,2.5],[28.25,2]],
  nesting:[[31,2.8],[32,3.7],[33.5,1.5]],
  taglio:[[34.42,1.5],[35.2,3],[35.56,1],[35.79,2.5],[36.16,1],
    [36.77,3],[36.96,0.8],[37.055,2.2],[37.26,1],[37.76,2.8],[38,0.7]],
  pezzi:[[38.21,3],[38.8,1.8],[41.25,8.5],[41.63,1],[41.88,0.7],[42,2.5]],
  struttura:[[43.16,2],[43.45,1.5],[46.25,4.5]],
  scocca:[[48.95,4],[49.45,1.5],[50.5,1.5]],
  frontali:[[52,2],[52.25,2],[54.3,3],[55.25,1]],
  casa:[[57.7,2.8],[59.4,3.2],[61.5,2]],
  showroom:[[64.24,3.2],[65,2.8]]
}
export const ritmoBase='n'.repeat(scene.length)
export const fattori={l:1.48,n:1,v:1/1.42}
export function orologio(ritmo=ritmoBase,{manuale=false}={}){
  let elapsed=0
  const intervalli=[]
  for(const [i,s] of scene.entries()){
    let a=i?(s.t+scene[i-1].t)/2:0
    const fine=i===scene.length-1?s.t:(s.t+scene[i+1].t)/2
    const velocita=fattori[ritmo[i]]??fattori[ritmoBase[i]]
    for(const [b,secondi] of prese[s.id]){
      if(b<=a||secondi<=0)throw Error('Durata non valida per '+s.id)
      const da=elapsed
      // Il primo gesto muove subito la camera. Accorcia solo il tratto iniziale
      // e la sosta finale quando è il visitatore a scorrere la pagina.
      const tempo=(manuale&&a===0?3.5:manuale&&b===durata ? .6 : secondi)*velocita
      elapsed+=tempo
      intervalli.push({a,b,k:tempo/(b-a),da,aSecondi:elapsed})
      a=b
    }
    if(a!==fine)throw Error("Scena incompleta "+s.id)
  }
  const secondi=Number(elapsed.toFixed(6))
  return {secondi,tempo(t){
    if(t>=durata)return secondi
    const {a,da,k}=intervalli.find(s=>t<s.b)
    return da+(Math.max(0,t)-a)*k
  },posa(s){
    if(s>=secondi)return durata
    const {a,da,k}=intervalli.find(o=>s<o.aSecondi)||intervalli.at(-1)
    return a+(Math.max(0,s)-da)/k
  }}
}

// Punto osservato, azimut, alzo, distanza e ingombro inquadrato (millimetri).
const casa=[58,1580,952,30,-11,6,5500,5030,3210]
const vista=[
  [0,1560,885,-168,26,14,7490,3550,2340],
  [4,1500,900,-200,0,0,72000,3500,2230],
  [5.2,1500,900,-200,0,0,72000,3500,2230],
  [7.72,1655,594,-12,-33,24,1450,835,600],
  [9.15,1655,594,-12,-33,24,1450,835,600],
  [10.7,1145,483,77,-57,16,890,655,470],
  [11.25,1140,480,118,-61,14,894,655,470],
  [13.25,1490,900,45,-22,14,6800,3700,2330],
  [13.72,1480,900,45,-24,14,6800,3700,2330],
  [15.55,38,762,-16,65,3,385,168,119],
  [17.65,38,762,-16,65,3,385,168,119],
  [18.06,38,762,-16,70,5,385,168,119],
  [19.07,146,1245,-57,27,16,1420,982,724],
  [19.7,-37,1287,-119,29,23,803,476,314],
  [21,26,1287,-95,25,29,630,356,245],
  [22,33,1287,-83,20,34,605,317,221],
  [25.5,1500,875,-50,29,20,10600,5260,3400],
  [26.3,1500,880,-50,31,20,10600,5260,3400],
  [31,1500,900,-200,0,0,104000,10100,4300],
  [32,1500,900,-200,0,0,104000,10100,4300],
  [34.38,...scenaFoglio,0,0,52000,3550,2030],
  [35.20,...scenaFoglio,0,0,52000,3550,2030],
  [35.55,855,25,34*1710/208,0,89.999,8000,296*1710/208,203*1710/208],
  [35.79,855,25,34*1710/208,0,89.999,8000,296*1710/208,203*1710/208],
  [36.12,855,25,0,0,89.999,3900,1910,995],
  [36.39,392,25,96,-7,58,2050,1020,585],
  [36.74,445,24,105,-11,51,1910,975,565],
  [37.16,192,39,-131,-6,49,1090,587,370],
  [37.36,162,36,-144,-9,49,970,502,331],
  [37.51,591,36,-144,-10,47,924,486,316],
  [37.64,669,31,-143,-16,43,685,307,203],
  [37.76,669,31,-143,-16,43,685,307,203],
  [37.89,855,25,0,0,89.999,4350,1995,1140],
  [38.29,855,25,0,0,89.999,4350,1995,1140],
  [38.62,788,99,-56,-28,46,1475,900,645],
  [38.95,790,152,-85,-31,25,1290,803,588],
  [39.26,791,159,-83,-29,24,1240,796,571],
  [40,782,152,38,-27,23,1120,726,529],
  [40.93,777,150,148,-21,26,1240,755,539],
  [41.22,765,155,133,-20,28,1290,800,560],
  [41.64,763,23,0,-16,57,1315,797,530],
  [41.88,855,25,0,0,76,3500,1960,1090],
  [42,855,25,0,0,76,3500,1960,1090],
  [43.16,1290,829,-102,-22,18,10300,5320,3400],
  [44,1450,820,-80,-24,19,9600,4450,3050],
  [48.5,1550,820,-35,20,15,8200,3790,2590],
  [52.5,1540,855,65,29,13,7520,3590,2330],
  [54,1550,855,-135,25,12,7520,3430,2200],
  casa,
  [59.4,1590,948,15,-7,5,5480,5030,3210],
  [64.24,1590,755,830,7,18,12800,8590,4210],
  [65,1590,755,830,7,18,12800,8590,4210]
]
// La rotazione verso il prospetto segue una sola curva in secondi.
// Così la camera mantiene la velocità al passaggio fra le prime due scene.
const tempiCamera=orologio()
export function inquadratura(t,abitata=false){
  const idx=vista.findIndex(k=>k[0]>=t)
  const a=idx<=0?0:idx-1,b=idx<0?vista.length-1:idx
  const from=abitata&&a===0?casa:vista[a],to=abitata&&b===0?casa:vista[b]
  const f=a===b?0:a===0?step(tempiCamera.tempo(t),0,tempiCamera.tempo(to[0])):step(t,from[0],to[0])
  // Un solo avvicinamento dall’anta alla cerniera. Il bersaglio converge
  // con il campo inquadrato, così la cerniera resta in vista durante lo zoom.
  if(from[0]===13.72){
    const scala=to[7]/from[7]
    const centro=(1-scala**f)/(1-scala)
    return from.slice(1).map((v,i)=>i<3?mix(v,to[i+1],centro):
      i<5?mix(v,to[i+1],f):v*(to[i+1]/v)**f)
  }
  // Variazione logaritmica della lente per i lunghi passaggi fra dettaglio e totale.
  return from.slice(1).map((v,i)=>i>=5?Math.exp(mix(Math.log(v),Math.log(to[i+1]),f)):mix(v,to[i+1],f))
}

export function aperture(t){
  const corsa=(a,b,l,r,f=1)=>f*finestra(t,a,b,l,r)
  const ultime=(d,f)=>corsa(49.5+d,51.2+d,52.15+d,53.85+d,f)
  return new Map([
    ['A1.1',corsa(10.96,13.48,18.05,19.31)+ultime(.18,.84)],
    ['A2.21',corsa(11.34,13.7,14.5,16.4,.74)+ultime(.45,.63)],
    ['A4.21',corsa(10.82,13.4,14.1,16.2,.92)+ultime(.3,.79)],
    ['A5.1',corsa(11.15,13.55,13.8,16.3,.82)+ultime(.05,.88)],
    ['CF3.1',corsa(10.48,13.2,14.1,16.25,.64)+ultime(.04,.77)],
    ['CF3.2',corsa(9.3,11.55,13.8,16.1)+ultime(.3,1)]
  ])
}
export const luceCasa=(t,abitata)=>Math.max(abitata?1-step(t,.4,3.2):0,finestra(t,54,57.7,59.4,61.72))
export const galleria=t=>step(t,61.30,64.23)
export const dettaglio=t=>Math.max(finestra(t,5.15,6.9,12.32,13.21),finestra(t,13.65,15,23.4,24.85))
