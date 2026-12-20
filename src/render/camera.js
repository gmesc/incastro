import {PerspectiveCamera,MathUtils} from 'three'

// Conserva la scala delle misure sul piano che passa per il punto di mira.
// L'orbita continua a usare i comandi della vista tecnica. Anteprima ed
// esportazione prendono la medesima inquadratura e lo stesso asse ottico.
export function studioCamera(view,target,perspective,lens){
  if(!perspective)return view
  const height=(view.top-view.bottom)/view.zoom
  const aspect=(view.right-view.left)/(view.top-view.bottom)
  const offset=view.position.clone().sub(target)
  const distance=Math.max(.55*offset.length(),height*1.2,1)
  const fov=MathUtils.radToDeg(2*Math.atan(.5*height/distance))
  lens??=new PerspectiveCamera()
  Object.assign(lens,{fov,aspect,near:Math.max(.05,distance*.0002),far:Math.max(view.far,4*distance)})
  lens.updateProjectionMatrix()
  lens.position.copy(target).addScaledVector(offset.normalize(),distance)
  lens.quaternion.copy(view.quaternion)
  lens.updateMatrixWorld()
  return lens
}
