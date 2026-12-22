import assert from 'node:assert/strict'
import {Box3,Matrix4,Vector3} from 'three'
import {gruppiFerramenta} from './ferramenta-esplosa.js'
import {pianoEsploso} from './esploso.js'

// Controllo geometrico della sequenza illustrativa. Si considerano gli
// ingombri dei pannelli, comprese le due scocche perpendicolari di Piega.
function sovrapposti(a,b){
  const s=a.clone().intersect(b).getSize(new Vector3())
  return Math.min(s.x,s.y,s.z)>.01
}

export function controllaEsploso(data){
  const pannelli=[],tasselli=[]
  for(const [lato,corpo] of [data,data.ritorno].entries()){
    if(!corpo)continue
    const {m}=corpo
    const {pezzi,coppie,serie,giunto,indice}=pianoEsploso(corpo,!!lato)
    const ferri=gruppiFerramenta(m,pezzi)
    assert.equal(ferri.size,m.hinges.length+m.slides.length)
    for(const {fisso,mobile,g,delta} of ferri.values()){
      assert.equal(fisso.o.id,g.wall)
      assert.equal(mobile.o.id,g.door||g.board)
      assert.ok(m.holes.some(h=>h.part===g.wall&&h.group===g.group))
      assert.ok(m.holes.some(h=>h.part===mobile.o.id&&h.group===g.group))
      assert.ok(delta.distanceTo(fisso.delta)>0&&delta.distanceTo(mobile.delta)>0)
    }
    const sede=data.angolo?.[lato?'b':'a']||[0,0,0,0]
    const tr=new Matrix4().makeRotationY(sede[3]).setPosition(...sede)
    const id=o=>(lato?'B ':'')+o.id
    for(const {o,home,delta} of pezzi.values()){
      const size=new Vector3(...o.size)
      const posa=f=>new Box3().setFromCenterAndSize(home.clone().addScaledVector(delta,f),size).applyMatrix4(tr)
      pannelli.push({id:id(o),posa})
    }
    assert.ok(serie.length>=2&&serie.every(t=>t.joint===indice))
    assert.equal(pezzi.get(giunto.edge).o.role,'shelf')
    assert.ok(pezzi.get(giunto.face).home.x<pezzi.get(giunto.edge).home.x)
    for(const t of m.tenons){
      const [bordo,faccia]=coppie[t.joint]
      const etichetta=id(bordo.o)+' / '+id(faccia.o)
      const sedi=[bordo,faccia].map(p=>m.byPart[p.o.id].find(b=>b.id===t.id))
      assert.ok(sedi.every(b=>b&&b.d===t.d),etichetta)
      assert.equal(sedi[0].depth+sedi[1].depth,t.length,etichetta)
      assert.ok(Math.abs(bordo.delta.getComponent(t.axis)-faccia.delta.getComponent(t.axis))>t.length,etichetta)
      const centro=new Vector3(...t.center).addScaledVector(bordo.delta,.5).addScaledVector(faccia.delta,.5)
      const size=new Vector3(t.d,t.d,t.d)
      size.setComponent(t.axis,t.length)
      size.setComponent(t.run??2,t.width)
      const box=new Box3().setFromCenterAndSize(centro,size).applyMatrix4(tr)
      tasselli.push({box,id:etichetta})
    }
  }
  const inizio=pannelli.map(o=>o.posa(0))
  const passi=40
  for(let k=1;k<=passi;k++){
    const ora=pannelli.map(o=>o.posa(k/passi))
    for(const [i,a] of ora.entries()){
      for(let j=i+1;j<ora.length;j++){
        // Le schiene all’inizio sono ancora inserite nelle scanalature.
        if(k<4&&sovrapposti(inizio[i],inizio[j]))continue
        assert.ok(!sovrapposti(a,ora[j]),data.p.name+' · '+pannelli[i].id+' e '+pannelli[j].id+' · '+k+'/'+passi)
      }
      if(k===passi)for(const t of tasselli){
        assert.ok(!sovrapposti(a,t.box),data.p.name+' · DOMINO '+t.id+' dentro '+pannelli[i].id)
      }
    }
  }
}
