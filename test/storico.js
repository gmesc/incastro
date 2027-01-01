// Le prove nate con rovere 20 mm misurano quote, giunti e tagli, non il
// materiale di partenza. Dopo il passaggio del predefinito a betulla 18 mm
// prendono da qui il loro `newProject`, con il materiale storico dichiarato.
// Il predefinito ha le sue prove in predefinito.test.js.
import {newProject as create} from '../src/mobile.js'
import {wardrobe as tall} from '../src/scelta-mobile.js'
import {storico} from '../src/finiture.js'
export const newProject=(k,shop)=>create(k,shop,storico)
export const wardrobe=(current,width)=>tall(current,width,storico)
