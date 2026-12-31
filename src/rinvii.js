// I pannelli di verifica mostrano le quote correnti. Per cambiarle aprono
// l'editor che possiede il parametro e spostano il focus sul campo.
export const settingLink=(act,place,field,title)=>act('goSetting',title,'edit','link','data-place="'+place+'" data-setting="'+field+'"')
export const constructionLink=(p,act)=>settingLink(act,'build','',
  p.family?'Modifica struttura':'Cielo, fondo e montaggio')
