// Solo per il branch demo. Chiavi proprie per i dati del browser: la demo
// non legge e non riscrive i progetti dell'app originale.
const prefix='demo-percorso.'
for(const name of ['getItem','setItem','removeItem']){
  const native=Storage.prototype[name]
  Storage.prototype[name]=function(key,...rest){
    key=String(key)
    return native.call(this,key.startsWith(prefix)?key:prefix+key,...rest)
  }
}
