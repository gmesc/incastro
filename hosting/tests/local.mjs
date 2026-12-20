// Stack di prova effimero. Un'applicazione Apache isolata da quelle di sistema,
// PHP-FPM e un certificato locale per esercitare esattamente i cookie HTTPS.
import {execFileSync,spawn} from 'node:child_process'
import {mkdir,mkdtemp,readFile,writeFile,copyFile,cp,rename,rm,access} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createServer} from 'node:net'
import {once} from 'node:events'
import {tmpdir} from 'node:os'
import {setTimeout as delay} from 'node:timers/promises'
import {verify} from './verify.mjs'

const dir=await mkdtemp(join(tmpdir(),'inc-qa-'))
const doc=join(dir,'sites','incastro.insegnai.ch'),base=join(dir,'.incastro-private')
const release=join(base,'current'),data=join(base,'data')
const portSelector=createServer()
portSelector.listen(0,'127.0.0.1')
await once(portSelector,'listening')
const port=portSelector.address().port,host='127.0.0.1:'+port
await new Promise(done=>portSelector.close(done))
const processes=[]
let step='Configurazione'
try{
  await mkdir(doc,{recursive:true,mode:0o700})
  await mkdir(join(data,'sessions'),{recursive:true,mode:0o700})
  await cp(resolve('.build/sito-protetto'),release,{recursive:true})
  await copyFile(join(release,'server/index.php'),join(doc,'index.php'))
  await copyFile(join(release,'server/htaccess'),join(doc,'.htaccess'))
  const pass=execFileSync('php',['hosting/deploy/provision.php',data,host],{stdio:['ignore','pipe','ignore']})
  await rename(join(data,'pending.json'),join(data,'access.json'))
  execFileSync('openssl',['req','-new','-x509','-nodes','-newkey','rsa:2048','-days','1','-subj','/CN=127.0.0.1',
    '-addext','basicConstraints=critical,CA:FALSE','-addext','subjectAltName=IP:127.0.0.1','-keyout',join(dir,'local.key'),'-out',join(dir,'local.crt')],{stdio:'ignore'})
  const socket=join(dir,'php.sock')
  await writeFile(join(dir,'pool.conf'),[
    '[global]','daemonize = no','error_log = '+join(dir,'pool.log'),
    '[incastro]','listen = '+socket,'pm = static','pm.max_children = 4','catch_workers_output = yes',
    'php_admin_flag[zlib.output_compression] = on',
    'php_admin_flag[log_errors] = on','php_admin_flag[display_errors] = off','php_admin_value[error_log] = '+join(dir,'php.log')
  ].join('\n')+'\n')
  const mods=['mpm_prefork','unixd','authz_core','dir','mime','rewrite','ssl','socache_shmcb','proxy','proxy_fcgi','headers']
  const apache=join(dir,'httpd.conf')
  await writeFile(apache,[
    'ServerRoot "'+dir+'"','DefaultRuntimeDir "'+dir+'"','Mutex file:'+dir+' default','PidFile "'+join(dir,'qa.pid')+'"','ErrorLog "'+join(dir,'apache.log')+'"','LogLevel warn',
    'Listen '+host,'ServerName '+host,
    ...mods.map(m=>'LoadModule '+m+'_module /usr/libexec/apache2/mod_'+m+'.so'),
    'TypesConfig /etc/apache2/mime.types','SSLSessionCache none',
    'SSLEngine On','SSLCertificateFile "'+join(dir,'local.crt')+'"','SSLCertificateKeyFile "'+join(dir,'local.key')+'"',
    'DocumentRoot "'+doc+'"','<Directory "'+doc+'">','Options FollowSymLinks','AllowOverride All','Require all granted',
    '<FilesMatch "[.]php$">','SetHandler "proxy:unix:'+socket+'|fcgi://localhost/"','</FilesMatch>','</Directory>'
  ].join('\n')+'\n')
  step='Apache'
  execFileSync('/usr/sbin/httpd',['-t','-f',apache],{stdio:'inherit'})
  // Apache propaga SIGTERM al proprio gruppo. Tienilo separato dal collaudo.
  processes.push(spawn('php-fpm',['-F','-y',join(dir,'pool.conf')],{stdio:'inherit',detached:true}))
  processes.push(spawn('/usr/sbin/httpd',['-f',apache,'-DFOREGROUND'],{stdio:'inherit',detached:true}))
  for(let i=0;i<40;i++){
    try{await access(socket);await access(join(dir,'qa.pid'));break}catch{await delay(100)}
  }
  if(processes.some(p=>p.exitCode!==null))throw Error('Server locale non avviato.')
  step='Prova browser'
  await verify({origin:'https://'+host,pass,localData:data})
  pass.fill(0)
  console.log('Apache e PHP · accesso, limiti, logout e applicazione verificati')
}catch(e){
  console.error('Fase interrotta · '+step)
  for(const name of ['apache.log','pool.log','php.log']){
    const log=await readFile(join(dir,name),'utf8').catch(()=>'')
    if(log)console.error(log.replaceAll(dir,'[temporaneo]').replace(/[\w-]{24,}/g,'[…]')
      .split('\n').filter(line=>/error|fatal|warn|denied|invalid|alert/i.test(line)).slice(-4).map(v=>v.slice(0,200)).join('\n'))
  }
  if(step==='Prova browser')console.error(e.safeReason||e.name)
  process.exitCode=1
}finally{
  await Promise.all(processes.reverse().map(async p=>{
    if(p.exitCode!==null||p.signalCode!==null)return
    const closed=once(p,'exit')
    p.kill('SIGTERM')
    await closed
  }))
  await rm(dir,{recursive:true,force:true})
}
