import * as T from 'three'
import {ombra} from './legno.js'

function texture(steps,w=512,h=512){
  const c=document.createElement('canvas')
  c.width=w;c.height=h;steps(c.getContext('2d'),w,h)
  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return map
}

export function salotto(scene,lab,b){
  const {mat,gruppo,forma,box,cilindro,tubo,vaso,pianta,pila,riempi,compatta,rand}=b
  const casa=gruppo(scene)
  const oggetti=gruppo(casa)
  riempi(oggetti)
  const arredi=gruppo(casa)
  const intonaco=0xeeeae2
  const fumo=0x2c3332
  // Tavolino monolitico in pietra ricomposta. Basamento rientrato e bordo
  // raggiato, entrambi ellittici, a 325 mm dal tappeto.
  const tavolo=gruppo(arredi,1170,14,1570,.08)
  const pietra=mat(0xc7bfae)
  const disco=(p,y,x,z,r,h,m,r2=r)=>{
    const oggetto=cilindro(p,m,x,y,z,r,h,r2,86)
    oggetto.scale.z=.68
    return oggetto
  }
  disco(tavolo,15,0,0,349,30,0x74736b)
  disco(tavolo,151,0,0,390,256,pietra,383)
  disco(tavolo,270,0,0,372,19,0x9e9583)
  disco(tavolo,292,0,0,534,31,pietra,516)
  disco(tavolo,314,0,0,534,16,pietra)
  disco(tavolo,322,0,0,529,6,0xded7c6,534)
  vaso(tavolo,-182,325,14,71,128,0x29302f,2)
  pila(tavolo,144,325,-36,2,286)
  // Sofà modulare, sedute profonde, zoccolo a scomparsa e cucitura continua.
  const divano=gruppo(arredi,3280,14,1490,-Math.PI/2)
  const tessile=0xe5e1d9,cucitura=0xb5aea0
  box(divano,0x555651,0,46,0,1952,92,767,22)
  box(divano,0xccc7bc,0,153,-16,2144,209,941,62)
  for(const ix of [-531,531]){
    box(divano,tessile,ix,287,73,1056,265,797,103)
    box(divano,tessile,ix,504,-311,1057,640,346,126).rotation.x=-.13
    box(divano,cucitura,ix,324,469,871,4,4,1.4)
    box(divano,cucitura,ix,710,-154,857,4,4,1.7)
  }
  box(divano,tessile,-947,402,25,263,409,828,100)
  box(divano,0xb2b1a4,-626,593,-24,469,393,189,86).rotation.set(-.21,-.09,.11)
  // Vetrata a tutta altezza. La spalla agganciata al pilastro e il battiscopa
  // sono in ombra, senza cornici ornamentali.
  const win=gruppo(arredi,-1428,0,-488)
  for(const dx of [-1120,-106,1120])box(win,fumo,dx,1510,0,30,3020,75)
  box(win,fumo,0,18,0,2256,36,84)
  box(arredi,0x999386,2930,15,-445,6470,28,11)
  box(arredi,intonaco,2930,40,-443,6470,38,15)
  compatta(oggetti);compatta(arredi)
  const sky=texture((c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h)
    grad.addColorStop(0,'#dde6e4');grad.addColorStop(.57,'#fffef0');grad.addColorStop(1,'#b1b595')
    c.fillStyle=grad;c.fillRect(0,0,w,h)
    for(let i=0;i<1350;i++){
      const x=rand()*w,y=rand()*h*.8+h*.21+Math.cos(x/40)*75
      c.fillStyle=rand()>.56?'#7a87481a':'#8794730e'
      c.beginPath();c.arc(x,y,rand()*16+5,0,2*Math.PI);c.fill()
    }
  })
  const pane=forma(casa,new T.PlaneGeometry(2360,3400),new T.MeshBasicMaterial({map:sky,toneMapped:false}),-1410,1500,-602)
  pane.castShadow=false
  const curtain=new T.PlaneGeometry(770,3000,148,16)
  const v=curtain.attributes.position
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i)
    v.setXYZ(i,x*(1-.04*y/1400),y,Math.sin(x/21+y/3200)*47+Math.cos(x/9)*3)
  }
  curtain.computeVertexNormals()
  const voile=forma(casa,curtain,new T.MeshStandardMaterial({color:0xfffef8,roughness:.98,emissive:0x564e43}),-627,1514,-339)
  voile.castShadow=false
  const wall=new T.MeshStandardMaterial({color:intonaco,roughness:.99})
  const parete=box(casa,wall,2850,1510,-490,6270,3140,80)
  parete.castShadow=false
  wall.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 sp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsp=(modelMatrix*vec4(position,1.)).xyz;')
    s.fragmentShader='varying vec3 sp;\n'+s.fragmentShader.replace('#include <opaque_fragment>',[
      'float d=sp.x+sp.y*1.48;',
      'float bands=(smoothstep(3180.,3280.,d)-smoothstep(4320.,4420.,d))+(smoothstep(4460.,4560.,d)-smoothstep(5600.,5700.,d));',
      'float edge=1.-smoothstep(0.,200.,max(max(-sp.x,sp.x-3000.),sp.y-1800.));',
      'outgoingLight *= 1.-.25*edge-.24*exp(-sp.y/200.);',
      'outgoingLight += vec3(.31,.24,.14)*bands*(1.-edge*.86);',
      '#include <opaque_fragment>'
    ].join('\n'))
  }
  const gres=texture((ctx,w,h)=>{
    ctx.fillStyle='#eae8e2';ctx.fillRect(0,0,w,h)
    for(let i=0;i<56000;i++){
      ctx.fillStyle=rand()>.6?'#61574610':'#fffefd50'
      ctx.fillRect(w*rand(),h*rand(),rand()*3,rand()*3)
    }
    ctx.lineWidth=1.1;ctx.strokeStyle='#a7a29790';ctx.strokeRect(0,0,w,h)
  })
  gres.repeat.set(12,8)
  const floor=forma(casa,new T.PlaneGeometry(14000,9600),new T.MeshStandardMaterial({map:gres,color:0xd4d1c7,roughness:.79}),1280,-.65,3150)
  floor.rotation.x=-Math.PI/2;floor.castShadow=false
  const tessuto=texture((c,w,h)=>{
    c.fillStyle='#cdcac0';c.fillRect(0,0,w,h)
    for(let i=0;i<40000;i++){
      c.fillStyle=rand()<.57?'#6c665632':'#fffdfa38'
      c.fillRect(w*rand(),h*rand(),2,5)
    }
    c.fillStyle='#4c49412e'
    for(let j=0;j<h;j+=6)c.fillRect(0,j,w,1)
  })
  tessuto.repeat.set(5,3)
  const tappeto=gruppo(casa,1740,0,1840)
  box(tappeto,new T.MeshStandardMaterial({map:tessuto,roughness:1}),0,7,0,3860,14,2690,7)
  ombra(casa,1170,1570,1310,797,14.5,true)
  ombra(casa,3280,1490,1336,2770,14.5,true)
  return casa
}
