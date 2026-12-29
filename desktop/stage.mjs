import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {root,hash} from '../scripts/cpp.mjs'
export const desktopPackage=JSON.parse(await readFile(new URL('package.json',import.meta.url)))

export async function stageWeb(target){
  const source=resolve(root,'dist/web')
  const data=await readFile(resolve(source,'manifest.json'))
  const {product,edition,version,assets}=JSON.parse(data)
  if(product!=='Incastro'||edition!=='web'||version!==desktopPackage.version||!assets['index.html'])
    throw Error('Rigenera la versione web di Incastro.')
  await mkdir(resolve(target,'assets'),{recursive:true})
  for(const [path,meta] of Object.entries(assets)){
    if(path!=='index.html'&&!/^assets\/[a-z0-9-]+\.[a-f0-9]{16}\.(bin|webp|js|json|wasm|css)$/.test(path))throw Error('Risorsa non ammessa.')
    const content=await readFile(resolve(source,path))
    if(content.length!==meta.bytes||hash(content)!==meta.sha256)throw Error('Risorsa non integra.')
    await writeFile(resolve(target,path),content)
  }
  await writeFile(resolve(target,'manifest.json'),data)
}
