// L'edizione principale usa WebKit di sistema su macOS. Per le altre
// piattaforme la build di sviluppo resta separata dalla distribuzione.
if(process.platform==='darwin')await import('../desktop/macos.mjs')
else await import('../desktop/package.mjs')
