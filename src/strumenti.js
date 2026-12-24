import {storage} from './runtime/storage.js'
import {studioDialog} from './render/studio.js'
import {workshopRevision} from './opzioni.js'
import {readProject,design,stockOf} from './mobile.js'
import {readKitchen,assemble} from './cucina.js'
import {plan} from './tagli.js'
import {encodeCSV} from './scambio.js'
import {jointDialog} from './giunti-locali-ui.js'
import {motionDialog,guideDialog} from './strumenti3d.js'
import {surveyDialog} from './rilievo.js'
import {matchingDialog,toleranceDialog,glueDialog} from './controlli.js'
import {substituteDialog} from './alternative.js'
import {programDialog} from './programma.js'

export function previewContext(next){
  if(next.format==='incastro-cucina'){
    const file=readKitchen(next)
    return {...assemble(file),file,combined:true}
  }
  const file=readProject(next),model=design(file),stock=stockOf(file)
  return {file,view:file,model,layout:plan(model.parts,stock),stock,units:[{q:file,model,id:'',index:0,x:0,y:0,top:file.h,end:file.w}],conflicts:[],combined:false}
}
// Le spunte sono locali alla revisione della lavorazione. Cambio materiale,
// quota, foro o modo di posa invalida i risultati precedenti.
function revision(ctx,key,extra){
  return 'incastro.officina.v1.'+key+'.'+workshopRevision(ctx.file,extra)
}
export function workTools(base){
  const api={...base,preview:previewContext,
    csv:(name,rows,project)=>base.saveFile(' - '+name+'.csv',encodeCSV(rows),'text/csv;charset=utf-8',project),
    progress(ctx,key,extra){
      const name=revision(ctx,key,extra)
      let value
      try{value=JSON.parse(storage.getItem(name))}catch{}
      return {value,save:v=>{
        try{storage.setItem(name,JSON.stringify(v))}catch{base.notify('Non riesco a salvare le spunte in questo browser.')}
      }}
    }
  }
  api.inspectKit=(kit,component)=>guideDialog(api,api.context(),kit,component)
  api.editJoints=(target={})=>jointDialog(api,api.context(),target)
  api.motion=c=>motionDialog(api,c)
  api.survey=c=>surveyDialog(api,c)
  api.glue=c=>glueDialog(api,c)
  const actions={
    studio:c=>studioDialog(api,c),collisions:api.motion,survey:api.survey,preGlue:api.glue,
    tolerances:c=>toleranceDialog(api,c),guided:c=>guideDialog(api,c),
    matching:c=>matchingDialog(api,c),substitute:c=>substituteDialog(api,c),
    production:c=>programDialog(api,c)
  }
  function openOptimizer(page){
    programDialog(api,api.context(),page)
  }
  return {openOptimizer,editJoints:b=>{
    try{api.editJoints(b?.dataset)}catch(e){base.notify(e.message);console.error(e)}
  },kitView:b=>api.inspectKit(b.dataset.kit||'first',b.dataset.component),...Object.fromEntries(Object.entries(actions).map(([key,fn])=>[key,()=>{
    try{fn(api.context())}catch(e){base.notify(e.message);console.error(e)}
  }]))}
}
