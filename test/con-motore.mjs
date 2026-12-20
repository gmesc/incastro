// Carica il medesimo binario usato dal browser prima dei test del dominio.
import {readFile} from 'node:fs/promises'
import {installEngine} from '../src/engine/kernel.js'
await installEngine(await readFile(new URL('../src/engine/incastro.wasm',import.meta.url)))
