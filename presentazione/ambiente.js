import * as T from 'three'
import {motions} from '../src/ferramenta3d.js'
import {centro as baricentro} from './pezzi.js'
import {bottega} from './arredi.js'
import {salotto} from './interni.js'
import {vistaCostruttiva} from './esploso.js'
import {ombra} from './legno.js'
import {inquadratura,mix,step} from './regia.js'

// Three.js sceglie la variante opaca dello shader alla prima inquadratura.
// Ricompila solo al passaggio fra i due stati, anche se si apre lo showroom
// direttamente e si torna al soggiorno a ritroso.
export function sfuma(m,alpha,blend=false){
  const trasparente=blend||alpha<.99999
  if(m.transparent!==trasparente){
    m.transparent=trasparente
    m.needsUpdate=true
  }
  m.opacity=alpha
}
function visibilita(group){
  const materiali=new Map(),ombre=[]
  group.traverse(o=>{
    if(o.castShadow&&o.isMesh)ombre.push(o)
    if(!o.material||materiali.has(o.material))return
    materiali.set(o.material,{alpha:o.material.opacity,blend:o.material.transparent})
  })
  let last
  return opacity=>{
    if(opacity===last)return
    last=opacity
    group.visible=opacity>.001
    if(!group.visible)return
    for(const [m,orig] of materiali)sfuma(m,orig.alpha*opacity,orig.blend)
    for(const o of ombre)o.castShadow=opacity>.52
  }
}

export function scenografia(scene,models,lab,hero){
  const b=bottega(lab.maps)
  const home=salotto(scene,lab,b)
  const casa=visibilita(home)
  const sala=b.gruppo(scene)
  const lati=[]
  const schemi=[[],[vistaCostruttiva(models[0],hero,lab)]]
  const ombre=[]
  let dettaglio,baseH,accessorio,richiami,esploso=0
  let riferimento,quota=0
  const sedi=[[1500,-200,0],[-945,2080,.42],[2730,2650,-.29],[-855,-155,.38],[4450,80,.66]]
  const vetrina=models.slice(1).map((data,i)=>{
    const {p,angolo,ritorno}=data,[x,z,yaw]=sedi[i+1]
    const handle=b.gruppo(sala,x,0,z,yaw)
    const corpi=[]
    schemi.push(corpi)
    if(angolo){
      const corner=b.gruppo(handle,-angolo.w/2,0,angolo.d/2)
      for(const [corpo,sede] of [[data,angolo.a],[ritorno,angolo.b]]){
        const centro=b.gruppo(corner,...sede)
        if(corpo===data)riferimento=centro
        const mobile=lab.costruisci(corpo),{root,pezzi,posa}=mobile
        corpi.push(vistaCostruttiva(corpo,mobile,lab,corpo===ritorno))
        centro.add(root)
        // Un solo valore con segno. Per passare da un'anta all'altra si
        // ritorna sempre dalla posizione di chiusura, anche invertendo il gesto.
        const segno=corpo===data?-1:1,m=corpo.m
        const anta=segno===-1?'A3.1':'A1.1'
        const punti=m.parts.filter(o=>o.id===anta||o.drawer).map(o=>[o.id,baricentro(o),pezzi.get(o.id)])
        lati.push(({angolo=0,cassetti=0})=>{
          const frazioni=new Map([[anta,Math.max(0,segno*angolo)]])
          for(const [i,c] of (m.drawers||[]).entries())frazioni.set(c.face,cassetti*(i?1:.62))
          const mov=motions(m,frazioni)
          for(const [id,pivot,mesh] of punti){
            const tr=mov.get(id)
            if(!tr)continue
            mesh.position.copy(pivot).applyMatrix4(tr)
            mesh.quaternion.setFromRotationMatrix(tr)
          }
          posa(mov)
        })
        ombre.push(ombra(centro,corpo.p.w/2,-corpo.p.d/2,corpo.p.w,corpo.p.d))
      }
    }else{
      const mobile=lab.costruisci(data),{root}=mobile
      corpi.push(vistaCostruttiva(data,mobile,lab))
      root.position.set(-p.w/2,0,p.d/2)
      handle.add(root)
      ombre.push(ombra(handle,0,0,p.w,p.d*.96,0,i===1))
    }
    return handle
  })
  const base=b.gruppo(sala)
  const floor=b.box(base,0xe6e1d7,1320,-43,140,24600,83,20500)
  floor.castShadow=false
  // Un fondale continuo lascia leggere le sagome, anche nelle viste vicine.
  const parete=b.box(base,0xeeeae1,1320,4690,-1850,24600,9460,180)
  parete.castShadow=false
  const mostra=visibilita(base)
  const vedi=vetrina.map(visibilita)
  const protagonista=visibilita(hero.root)
  let isolato=false,alpha=1
  const intero=inquadratura(65)
  const viste=[intero,[1540,950,-200,17,11,7200,3480,2380],
    [-945,376,2080,47,13,5470,2390,1640],
    [2730,560,2650,18,26,5620,3090,2070],
    [-855,1000,-155,-10,8,5780,2560,2600],
    [4320,870,-45,3,19,6780,3100,2460]]
  const avvicina=(da,a,f)=>da.map((v,i)=>i<5?mix(v,a[i],1-(1-f)**2):v*(a[i]/v)**f)
  const aperti=[intero,
    [1500,1210,-160,26,19,10400,5570,3440],
    [-945,773,2080,49,21,7750,3720,2160],
    [2580,855,2680,5,21,11300,5030,3780],
    [-855,1450,-155,31,15,7500,2510,3380],
    [4450,1200,80,1,26,10900,6070,3780]]
  // Chiudere l’esploso prima di applicare di nuovo le pose di montaggio.
  const uscita=pan=>pan&&pan.f<.86&&pan.precedente?.esploso&&pan.from!==pan.to
  function ripristina(focus,island,pan){
    for(const [id,gruppo] of schemi.entries()){
      for(const corpo of gruppo)corpo.ripristinaMateriali()
      if((id===focus&&island.esploso)||(uscita(pan)&&id===pan.from))continue
      for(const corpo of gruppo)corpo.posa(0)
    }
  }
  function posa(h,g,focus,pan,island){
    quota=(island.zoccolo||0)*g
    esploso=focus?(island.esploso||0)*g:0
    dettaglio=baseH=accessorio=richiami=null
    casa(h)
    const inUscita=uscita(pan)?pan.precedente.esploso*(1-step(pan.f,0,.86)):0
    mostra(g*(1-step(Math.max(esploso,inUscita),0,.84)))
    for(const ombra of ombre)ombra.visible=esploso<.04
    sala.visible=g>.001
    if(g<=.001)return
    const accento=i=>{
      if(!pan)return 1
      const value=key=>key===0||key===i?1:0
      return mix(value(pan.from),value(pan.to),step(pan.f,0,.86))
    }
    for(const [i,handle] of vetrina.entries()){
      vedi[i](g*accento(i+2))
      const [x,z]=sedi[i+1],v=step(g,i*.085,.79+i*.07)
      if(i===1)handle.rotation.y=sedi[i+1][2]+island.retro*Math.PI
      handle.position.set(x+(1-v)*(i===0||i===2?-1300:900),0,z+(1-v)*720)
    }
    for(const aggiorna of lati)aggiorna(island)
    const zoomGiunto=island.giunto||0,piedi=island.baseH||0
    const cup=island.cerniera||0,runner=island.guida||0
    if(inUscita){
      const prec=pan.precedente
      for(const corpo of schemi[pan.from])corpo.posa(prec.esploso,prec.giunto,prec.baseH,prec.cerniera,prec.guida)
    }
    if(esploso){
      for(const corpo of schemi[focus])corpo.posa(esploso,zoomGiunto,piedi,cup,runner)
    }
    if(!pan||g<.999)return
    const before=pan.origine||viste[pan.from],after=viste[pan.to]
    const view=after.map((v,i)=>mix(v,aperti[pan.to][i],esploso))
    const macro=[2775,960,2800,30,35,2890,1490,1080]
    const mano=island.angolo||0
    const lente=[4330,796,100,3-22*mano,28,5540,2910,2330]
    const accosta=Math.max(Math.abs(island.angolo||0),island.cassetti||0)
    const spigolo=riferimento.localToWorld(new T.Vector3(110,77,-42))
    const piede=[...spigolo.toArray(),-17,5,944,515,319]
    let dest=view.map((v,i)=>mix(mix(mix(v,macro[i],island.macro),lente[i],accosta),piede[i],quota))
    if(esploso&&zoomGiunto){
      dettaglio=schemi[focus][0].dettaglio()
      dettaglio.f=zoomGiunto
      const yaw=T.MathUtils.radToDeg(sedi[focus-1][2])
      const primoPiano=[...dettaglio.target.toArray(),yaw+1.8,32,1250,533,356]
      dest=avvicina(dest,primoPiano,zoomGiunto)
    }
    if(esploso>.86&&pan.f>.91&&Math.max(zoomGiunto,piedi,cup,runner)<.11){
      richiami={punti:schemi[focus][0].accessori.richiami(),opacita:
        step(esploso,.86,1)*step(pan.f,.91,1)*(1-step(Math.max(zoomGiunto,piedi,cup,runner),0,.11))}
    }
    if(esploso&&(cup||runner)){
      accessorio=schemi[focus][0].accessori.fuoco(runner>cup)
      if(accessorio){
        accessorio.f=Math.max(cup,runner)
        dest=avvicina(dest,accessorio.vista,accessorio.f)
      }
    }
    if(esploso&&piedi){
      const root=schemi[4][0].root
      baseH={root,f:piedi}
      const centro=root.localToWorld(new T.Vector3(325,15,-194))
      const base=[...centro.toArray(),-2,49,1610,963,607]
      dest=avvicina(dest,base,piedi)
    }
    return before.map((v,i)=>mix(v,dest[i],pan.f))
  }
  function isola(t,pan){
    if(t>=61&&pan){
      const selected=key=>key===0||key===1?1:0
      alpha=mix(selected(pan.from),selected(pan.to),step(pan.f,0,.86))
      protagonista(alpha)
      isolato=alpha<1
    }else if(isolato){
      alpha=1;protagonista(1);isolato=false
    }
    return alpha
  }
  return {posa,ripristina,sedi,isola,riferimento,get quota(){return quota},
    get richiami(){return richiami},get accessorio(){return accessorio},get dettaglio(){return dettaglio},get baseH(){return baseH},get esploso(){return esploso}}
}
