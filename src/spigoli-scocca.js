// Gli spigoli della scocca letti dalla geometria del giunto e non dal solo
// ruolo dei due pannelli. Serve alle composizioni unite, dove il fianco in
// comune fra due casse ha il ruolo di un divisorio e il cielo passante quello
// di un ripiano, e agli spigoli che non hanno una sede per il connettore.
const end=(o,k)=>o.xyz[k]+o.size[k]
const flat=new Set(['top','bottom'])
// Un pannello in comune fra più casse non porta la sigla di un modulo. Nasce
// solo da fianchi, fondi e cieli fusi insieme: resta un pannello della scocca.
export const commonPanel=m=>o=>!!m.fastenerRefs?.[o.id]&&!/^M\d+-/.test(o.id)
// Uno spigolo è il punto dove due pannelli della scocca finiscono l'uno contro
// l'altro: un fondo, un cielo o un passante in comune di testa contro un fianco
// o un montante in comune (asse 0), oppure il montante di testa contro
// l'orizzontale (asse 1: cielo a cappello, passante sopra i montanti).
// Il divisorio e il ripiano di una cassa sola non chiudono la scocca.
export function cornerPair({a,b,c},common=()=>false){
  const level=o=>flat.has(o.role)||o.role==='shelf'&&common(o)
  const post=o=>o.role==='side'||o.role==='divider'&&common(o)
  return c.axis===0?level(a)&&post(b):c.axis===1&&post(a)&&level(b)
}

// Quanto due pannelli si sovrappongono lungo un asse. Zero: si toccano.
const lap=(a,b,k)=>Math.min(end(a,k),end(b,k))-Math.max(a.xyz[k],b.xyz[k])
// Fondo o cielo e fianco si toccano: di testa, a cappello oppure a 45°.
const touching=(f,s)=>lap(f,s,2)>1&&lap(f,s,0)>-.01&&lap(f,s,1)>-.01&&(lap(f,s,0)>1||lap(f,s,1)>1)
// Nelle composizioni ogni cassa ha la sua sigla davanti al nome del pezzo.
const unit=o=>o.id.match(/^(M\d+)-/)?.[1]||''
const mitred=(a,b)=>!!a.mitres?.some(o=>o.other===b.id||o.other===b.id.replace(/^M\d+-/,''))

// Gli spigoli che non si possono serrare: fondo o cielo e fianco della stessa
// cassa si toccano, ma fra loro non c'è un giunto che ospiti un connettore
// (costa a 45°, denti a vista). `pairs` sono i giunti che un connettore può avere.
export function bareCorners(parts,pairs){
  const joined=new Set(pairs.flatMap(p=>[p.a.id+'|'+p.b.id,p.b.id+'|'+p.a.id])),found=[]
  for(const f of parts)if(flat.has(f.role))for(const s of parts){
    if(s.role!=='side'||unit(s)!==unit(f)||joined.has(f.id+'|'+s.id)||!touching(f,s))continue
    found.push({flat:f,side:s,mitre:mitred(f,s)||mitred(s,f)})
  }
  return found
}
