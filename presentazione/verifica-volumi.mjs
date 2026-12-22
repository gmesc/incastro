import {chromium} from 'playwright'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {resolve,dirname} from 'node:path'
import assert from 'node:assert/strict'
import {Vector3,Mesh,MeshBasicMaterial,DoubleSide,BufferGeometry,Float32BufferAttribute,Raycaster} from 'three'
import {idFianco,istanti} from './lavorazione.js'
import {mobili,tappeShowroom} from './regia.js'

// La prova interroga i triangoli del pezzo mandato a video. In questo modo si
// scopre anche una geometria rimasta in cache con la lavorazione precedente.
async function profondita(page,t){
  const {vertici,indice,matrice,centri,piano}=await page.evaluate(({t,id})=>{
    prova.disegna(t)
    const {parts,banco}=prova.controller
    const {mesh,o}=parts.get(id)
    const {geometry:geo}=mesh
    const {canale,fori,gruppi}=banco
    const cava=[canale.start+canale.length/2,o.b/2-canale.offset-canale.width/2]
    return {
      vertici:Array.from(geo.attributes.position.array),indice:geo.index&&Array.from(geo.index.array),
      matrice:mesh.matrixWorld.toArray(),piano:o.t,
      centri:[cava,...fori.map(h=>[h.v,h.u-o.b/2]),...gruppi.flatMap(g=>g.centers.map(c=>[g.at,c.z-o.b/2]))]
    }
  },{t,id:idFianco})
  const geo=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(vertici,3))
  if(indice)geo.setIndex(indice)
  const pezzo=new Mesh(geo,new MeshBasicMaterial({side:DoubleSide}))
  pezzo.matrixWorld.fromArray(matrice)
  const misure=centri.map(([x,z])=>{
    const raggio=new Raycaster(new Vector3(x,piano+10,z),new Vector3(0,-1,0))
    const impatto=raggio.intersectObject(pezzo,false)[0]
    assert.ok(impatto,'Superficie mancante in '+x+', '+z+' alla posa '+t)
    return Math.round((piano-impatto.point.y)*1000)/1000||0
  })
  geo.dispose();pezzo.material.dispose()
  return misure
}

async function controllaBanco(page){
  const grezzo=n=>Array(n).fill(0),fatto=(n,d)=>Array(n).fill(d)
  const fasi=[[36.13,grezzo(21)],[36.8,[8,...grezzo(20)]],[37.41,[...fatto(5,8),...grezzo(16)]]]
  const preparato=fatto(9,8)
  fasi.push([38.18,[...preparato,...grezzo(12)]])
  for(const [i,t] of istanti.entries()){
    // G13 è la seconda delle quattro file, dopo quella del fondo.
    fasi.push([t,[...preparato,...grezzo(3),...fatto(i+1,20),...grezzo(8-i)]])
  }
  fasi.push([41.96,[...preparato,...fatto(12,20)]])
  for(const [t,attese] of [...fasi,...fasi.slice(0,-1).reverse()]){
    assert.deepEqual(await profondita(page,t),attese,'Profondità sul fianco alla posa '+t)
  }
  console.log('Verificate sul solido la cava, le otto forature e le dodici mortase in entrambi i sensi di scorrimento.')
}

async function controllaFerramenta(page){
  for(const [i,nome] of mobili.entries()){
    const {visibili,attesi}=await page.evaluate(i=>{
      prova.mostraModello(i+1,0,1)
      const modello=prova.models[i]
      const attesi=[modello,modello.ritorno].filter(Boolean).map(({m})=>
        [...m.hinges,...m.slides].map(h=>h.group).sort())
      const visibili=[]
      prova.controller.scene.traverseVisible(o=>{
        if(o.name!=='Ferramenta in esploso')return
        const gruppi=new Set()
        o.traverseVisible(mesh=>{
          const parti=mesh.userData.hardware
          if(!parti||!mesh.material.visible||mesh.material.opacity<=0)return
          for(const p of parti.slice(0,mesh.count))gruppi.add(p.group)
        })
        visibili.push([...gruppi].sort())
      })
      return {attesi,visibili}
    },i)
    assert.ok(attesi.every(g=>g.length),nome)
    assert.deepEqual(visibili,attesi,'Cerniere e guide in esploso di '+nome)
    console.log(nome+' · '+visibili.map(g=>g.length).join(' + ')+' gruppi di ferramenta visibili')
  }
  for(const [inizio,fine,id,zoom] of tappeShowroom){
    if(!zoom)continue
    for(const t of [inizio+4.5,fine-4.5]){
      const presa=await page.evaluate(t=>{
        prova.finale(t)
        return [...document.querySelectorAll('#schema button')].findIndex(b=>b.getAttribute('aria-pressed')==='true')
      },t)
      assert.equal(presa,zoom,'Primo piano di '+mobili[id-1]+' al secondo '+t)
    }
  }
}

const repo=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const errori=[]
  page.on('pageerror',e=>errori.push(e.message))
  await page.route(/^https?:/,request=>request.abort())
  await page.goto(pathToFileURL(resolve(repo,'.build/regia/prove.html')).href)
  await page.waitForFunction(()=>window.prova?.controller?.renderer)
  await controllaBanco(page)
  await controllaFerramenta(page)
  assert.deepEqual(errori,[])
}finally{await browser.close()}
