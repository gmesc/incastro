<?php
declare(strict_types=1);

// Il client interpreta la foto. Il servizio accetta solo dati geometrici
// e scelte di catalogo, senza nomi, allegati o indirizzi da recuperare.
const MCP_VERSIONS = ['2025-11-25','2025-06-18','2025-03-26'];
const MCP_GUIDE = 'Leggi la foto in chat. Chiedi le dimensioni esterne mancanti e le scelte ambigue, indica le quote stimate. Invia solo parametri in mm, senza dati personali. Origine in basso a sinistra. Moduli lordi, ogni pannello comune conta in entrambi i moduli. Con spessore 18 e altezza 320 la fila sopra parte da y=302. Per 3 vani indica solo le prime due luci nette. Per le aperture a pressione indica openers solo se richiesto, un codice per vano. Le ante sono a filo se manca doorFit. Controlla la bozza in Incastro prima della lavorazione.';

function draftSchema(): array {
    $mm = fn(int $min, int $max) => ['type'=>'integer','minimum'=>$min,'maximum'=>$max];
    $module = [
        'type'=>'object','additionalProperties'=>false,'required'=>['x','y','w','h'],
        'properties'=>[
            'x'=>$mm(0,6000)+['description'=>'Quota da sinistra, mm'],
            'y'=>$mm(0,3800)+['description'=>'Quota dal basso, mm'],
            'w'=>$mm(200,6000)+['description'=>'Larghezza lorda, mm'],
            'h'=>$mm(200,4000)+['description'=>'Altezza lorda, mm'],
            'clear'=>['type'=>'array','items'=>$mm(100,6000),'maxItems'=>5,
                'description'=>'Luci nette da sinistra esclusa l’ultima, calcolata per differenza. [] per un solo vano.'],
            'fronts'=>['type'=>'string','pattern'=>'^[-LR]{1,6}$',
                'description'=>'Un carattere per vano. - aperto, L anta con cerniera sinistra, R destra. Esempio -L-.'],
            'doorFit'=>['type'=>'string','enum'=>['inset','overlay'],
                'description'=>'Ante a filo (inset, se omesso) o a sormonto (overlay). Conferma la posa se ambigua.'],
            'openers'=>['type'=>'array','minItems'=>1,'maxItems'=>6,
                'items'=>['type'=>'string','enum'=>['-','956.1004','956A1004','9089631','9089632','DPMSNG','802.302.24','006.300.37']],
                'description'=>'Un codice per vano o - per lasciare la presa di progetto. Blum 956.1004 corto o 956A1004 lungo, Hettich 9089631 corto o 9089632 lungo, Salice DPMSNG, IKEA UTRUSTA 802.302.24 o KOMPLEMENT 006.300.37 per PAX da 50 cm. Per le ante a filo scegli Blum lungo con supporto o IKEA con dima.'],
            'backs'=>['type'=>'array','maxItems'=>6,'uniqueItems'=>true,'items'=>$mm(1,6),
                'description'=>'Vani con schiena interna DOMINO, numerati da 1 da sinistra.']
        ]
    ];
    return [
        'type'=>'object','additionalProperties'=>false,'required'=>['width','height','depth'],
        'properties'=>[
            'width'=>$mm(200,6000),'height'=>$mm(200,4000),'depth'=>$mm(200,1200),
            'thickness'=>$mm(18,22)+['default'=>18],
            'finish'=>['type'=>'string','enum'=>['birch','black'],'default'=>'birch'],
            'fullTop'=>['type'=>'boolean','default'=>false,'description'=>'Estendi il cielo continuo alla larghezza totale.'],
            'grip'=>['type'=>'string','enum'=>['round','lip','none'],'default'=>'round'],
            'fastening'=>['type'=>'string','enum'=>['mixed','mixedD8','cam34','d8','domino'],'default'=>'mixed',
                'description'=>'M6 + eccentrici, M6 + KV/MSV, eccentrici, KV/MSV o solo DOMINO, rispettivamente.'],
            'pattern'=>['type'=>'string','pattern'=>'^[DS]{2,32}$','description'=>'Schema con D DOMINO e S serraggio, es. DSD. Ometti per automatico.'],
            'modules'=>['type'=>'array','minItems'=>1,'maxItems'=>24,'items'=>$module,
                'description'=>'Moduli con spessore condiviso. Ometti per una cassa aperta unica.']
        ]
    ];
}

function mcpTools(): array {
    $spec = draftSchema();
    $patch = $spec;
    unset($patch['required']);
    $items = [
        'get_capabilities'=>['Spiega i parametri e i limiti delle bozze da foto.',
            ['type'=>'object','properties'=>(object)[],'additionalProperties'=>false]],
        'validate_draft'=>['Verifica ingombri, vani e contatti della bozza in mm. Restituisce la specifica normalizzata.', $spec],
        'create_draft'=>['Crea una bozza parametrica da misure e moduli letti nella foto. Restituisci all’utente il link cifrato per Incastro.', $spec],
        'update_draft'=>['Crea una variante senza modificare la precedente. Passa spec e patch dei campi da sostituire. Se cambi i moduli invia la lista completa.',
            ['type'=>'object','additionalProperties'=>false,'required'=>['spec','patch'],'properties'=>['spec'=>$spec,'patch'=>$patch]]],
        'open_incastro'=>['Genera un link di apertura in Incastro dalla specifica di una bozza.', $spec],
    ];
    $result = [];
    foreach ($items as $name=>[$description,$schema]) {
        $result[] = ['name'=>$name,'description'=>$description,'inputSchema'=>$schema,
            'annotations'=>['readOnlyHint'=>true,'destructiveHint'=>false,'openWorldHint'=>false,'idempotentHint'=>true]];
    }
    return $result;
}

function draftCheck(bool $valid, string $reason): void {
    if (!$valid) throw new InvalidArgumentException($reason);
}

// Le stesse regole usate per tools/list si applicano anche ai client HTTP diretti.
function draftFields($v, array $schema, string $path='spec'): void {
    $valid = match ($schema['type']) {
        'integer'=>is_int($v) && $v >= $schema['minimum'] && $v <= $schema['maximum'],
        'boolean'=>is_bool($v),
        'string'=>is_string($v) && (isset($schema['enum']) ? in_array($v,$schema['enum'],true) : preg_match('/'.$schema['pattern'].'/D',$v)===1),
        'object'=>is_object($v),
        'array'=>is_array($v) && count($v) >= ($schema['minItems']??0) && count($v) <= $schema['maxItems']
    };
    draftCheck($valid, $path.' fuori dai limiti o formato errato.');
    if (is_object($v)) {
        $props = (array)$schema['properties'];
        foreach ($schema['required']??[] as $key) draftCheck(property_exists($v,$key),'Manca '.$path.'.'.$key.'.');
        foreach ($v as $key=>$value) {
            draftCheck(isset($props[$key]),'Campo non ammesso in '.$path.'.');
            draftFields($value,$props[$key],$path.'.'.$key);
        }
    } elseif (is_array($v)) {
        foreach ($v as $i=>$value) draftFields($value,$schema['items'],$path.'['.$i.']');
        if (!empty($schema['uniqueItems'])) draftCheck(count(array_unique($v))===count($v),'Valori ripetuti in '.$path.'.');
    }
}

function normalizeDraft(object $spec): object {
    foreach (draftSchema()['properties'] as $name=>$prop) {
        if (isset($prop['default'])) $spec->$name ??= $prop['default'];
    }
    $t = $spec->thickness;
    if (isset($spec->pattern)) {
        draftCheck($spec->fastening!=='domino' && str_contains($spec->pattern,'D') && str_contains($spec->pattern,'S'),
            'Uno schema richiede un serraggio e almeno una D e una S.');
    }
    $spec->modules ??= [(object)['x'=>0,'y'=>0,'w'=>$spec->width,'h'=>$spec->height]];
    $rows = $spec->modules;
    usort($rows,fn($a,$b)=>[$a->y,$a->x]<=>[$b->y,$b->x]);
    $maxX = $maxY = $bays = $doors = $backs = 0;
    $minX = $spec->width;
    $top = [];
    foreach ($rows as $i=>$m) {
        $label = 'Modulo '.($i+1).' · ';
        $m->clear ??= [];
        $n = count($m->clear)+1;
        $m->fronts ??= str_repeat('-',$n);
        $m->backs ??= [];
        draftCheck(strlen($m->fronts)===$n && max([0,...$m->backs])<=$n, $label.'controlla frontali e indici delle schiene per '.$n.' vani.');
        if (isset($m->openers)) {
            draftCheck(count($m->openers)===$n, $label.'indica un codice per vano in openers, oppure - per mantenere la presa prevista.');
            foreach ($m->openers as $j=>$code) {
                if ($code==='-') continue;
                $where=$label.'vano '.($j+1).' · ';
                draftCheck($m->fronts[$j]!=='-', $where.'il vano è aperto. Scegli un’anta o usa - in openers.');
                draftCheck(($m->doorFit??'inset')==='overlay' || in_array($code,['956A1004','802.302.24','006.300.37'],true),
                    $where.'per questo inserto serve il sormonto. Con anta a filo valuta Blum 956A1004 o un modello IKEA compatibile.');
            }
        }
        $last = $m->w-($n+1)*$t-array_sum($m->clear);
        draftCheck($last>=100, $label.'ultimo vano di '.$last.' mm. Servono almeno 100 mm netti.');
        $bays += $n;
        $doors += $n-substr_count($m->fronts,'-');
        $backs += count($m->backs);
        $minX = min($minX,$m->x);
        $maxX = max($maxX,$m->x+$m->w);
        $maxY = max($maxY,$m->y+$m->h);
        if ($m->y+$m->h===$spec->height) $top[] = $m;
        for ($j=0; $j<$i; $j++) {
            $p = $rows[$j];
            $dx = min($m->x+$m->w,$p->x+$p->w)-max($m->x,$p->x);
            $dy = min($m->y+$m->h,$p->y+$p->h)-$m->y;
            if ($dx<0 || $dy<0 || ($dx===0 && $dy===0)) continue;
            $pair = 'Moduli '.($j+1).' e '.($i+1).' · ';
            draftCheck($dx!==0, $pair.'doppio fianco. Condividi '.$t.' mm.');
            draftCheck($dy!==0, $pair.'doppio ripiano. Usa y='.($p->y+$p->h-$t).' mm.');
            draftCheck($dx===$t || $dy===$t, $pair.'sovrapposizione. Il pannello comune misura '.$t.' mm.');
        }
    }
    draftCheck(!$minX && !$rows[0]->y && $maxX===$spec->width && $maxY===$spec->height,
        'I moduli devono partire da terra e dal margine sinistro e coprire l’ingombro esterno. Estremi attuali '.$maxX.' × '.$maxY.' mm.');
    if ($spec->fullTop) {
        usort($top,fn($a,$b)=>$a->x<=>$b->x);
        foreach ($top as $i=>$m) {
            if ($i) draftCheck($top[$i-1]->x+$top[$i-1]->w >= $m->x,'Per il cielo continuo unisci la fila superiore.');
        }
    }
    $spec->modules = $rows;
    return (object)['spec'=>$spec,'summary'=>['modules'=>count($rows),'bays'=>$bays,'doors'=>$doors,'backs'=>$backs]];
}

// Chiave e impronta della credenziale risiedono fuori dalla release e dalla web root.
function mcpSettings(string $state): array {
    $path = $state.'/mcp.json';
    if (!is_file($path) || is_link($path) || (fileperms($path)&0077)) finish(503);
    $s = config($path);
    foreach (['key','digest'] as $name) {
        if (!preg_match('/^[a-f0-9]{64}$/D',$s[$name]??'')) finish(503);
    }
    return $s;
}

function draftLink(object $spec, string $key, string $authority): string {
    $nonce = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
    $json = json_encode($spec,JSON_THROW_ON_ERROR);
    $box = sodium_crypto_secretbox($json,$nonce,hex2bin($key));
    return 'https://'.$authority.'/app#bozza=1.'.sodium_bin2base64($nonce.$box,SODIUM_BASE64_VARIANT_URLSAFE_NO_PADDING);
}

// Solo la sessione web autenticata apre il frammento. Nessun identificativo
// della bozza è scritto nell'URL della richiesta, nei log di accesso o su disco.
function readDraft(string $state): void {
    if (($_SERVER['HTTP_X_INCASTRO_AZIONE']??'')!=='bozza') finish(403);
    $text = file_get_contents('php://input',false,null,0,8193);
    if (!preg_match('/^1\.[a-zA-Z0-9_-]{54,8190}$/D',$text)) finish(400);
    $s = mcpSettings($state);
    try {
        $body = sodium_base642bin(substr($text,2),SODIUM_BASE64_VARIANT_URLSAFE_NO_PADDING);
        $n = SODIUM_CRYPTO_SECRETBOX_NONCEBYTES;
        $json = sodium_crypto_secretbox_open(substr($body,$n),substr($body,0,$n),hex2bin($s['key']));
    } catch (SodiumException $e) { finish(400); }
    if ($json===false) finish(400);
    header('Content-Type: application/json; charset=utf-8');
    echo $json;
    exit;
}

function mcpResponse($id, array $payload, int $code=200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['jsonrpc'=>'2.0','id'=>$id]+$payload,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
    exit;
}

function mcpRequest(string $state,string $authority,string $method): void {
    if (($_SERVER['HTTP_ORIGIN']??'https://'.$authority)!=='https://'.$authority) finish(403);
    $credential = $_SERVER['HTTP_X_INCASTRO_MCP']??'';
    $auth = $_SERVER['HTTP_AUTHORIZATION']??$_SERVER['REDIRECT_HTTP_AUTHORIZATION']??'';
    if (preg_match('/^Bearer ([a-f0-9]{64})$/iD',$auth,$match)) $credential = $match[1];
    if (!preg_match('/^[a-f0-9]{64}$/D',$credential) ||
        !hash_equals(($settings=mcpSettings($state))['digest'],hash('sha256',$credential))) {
        header('WWW-Authenticate: Bearer realm="Incastro MCP"');
        finish(401);
    }
    if ($method!=='POST') { header('Allow: POST'); finish(405); }
    if (isset($_SERVER['HTTP_MCP_PROTOCOL_VERSION']) && !in_array($_SERVER['HTTP_MCP_PROTOCOL_VERSION'],MCP_VERSIONS,true)) finish(400);
    if (strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]))!=='application/json') finish(415);
    if (($_SERVER['CONTENT_LENGTH']??0)>32768) finish(413);
    $raw = file_get_contents('php://input',false,null,0,32769);
    if (strlen($raw)>32768) finish(413);
    try { $rpc = json_decode($raw,false,24,JSON_THROW_ON_ERROR); }
    catch (JsonException $e) { mcpResponse(null,['error'=>['code'=>-32700,'message'=>'JSON non valido']],400); }
    $id = $rpc->id??null;
    if (($rpc->jsonrpc??null)!=='2.0' || !is_string($rpc->method??null) ||
        (property_exists($rpc,'id') && !is_string($id) && !is_int($id)) ||
        (property_exists($rpc,'params') && !is_object($rpc->params))) {
        mcpResponse(null,['error'=>['code'=>-32600,'message'=>'Richiesta non valida']],400);
    }
    if ($id===null) finish(202);
    $params = $rpc->params??(object)[];
    $ok = fn($value)=>mcpResponse($id,['result'=>$value]);
    switch ($rpc->method) {
        case 'initialize':
            $version = $params->protocolVersion??null;
            $ok(['protocolVersion'=>in_array($version,MCP_VERSIONS,true)?$version:MCP_VERSIONS[0],
                'capabilities'=>['tools'=>(object)[]],'serverInfo'=>['name'=>'incastro','version'=>'1.0.0'],'instructions'=>MCP_GUIDE]);
            break;
        case 'ping': $ok((object)[]); break;
        case 'tools/list': $ok(['tools'=>mcpTools()]); break;
        case 'tools/call':
            $name = $params->name??null;
            $defs = array_column(mcpTools(),'inputSchema','name');
            if (!is_string($name) || !isset($defs[$name])) mcpResponse($id,['error'=>['code'=>-32602,'message'=>'Strumento sconosciuto']]);
            try {
                $args = $params->arguments??(object)[];
                draftFields($args,$defs[$name]);
                if ($name==='get_capabilities') {
                    $ok(['content'=>[['type'=>'text','text'=>MCP_GUIDE]],'structuredContent'=>['units'=>'mm','schema'=>draftSchema()]]);
                }
                $spec = $name==='update_draft'?(object)array_replace((array)$args->spec,(array)$args->patch):$args;
                $draft = normalizeDraft($spec);
                $text = sprintf('%d × %d × %d mm (L × H × P), %d moduli, %d vani, %d ante, %d schiene. Verifica gli incastri e le quote stimate nel modello 3D.',
                    $spec->width,$spec->height,$spec->depth,...array_values($draft->summary));
                if ($name!=='validate_draft') {
                    $draft->url = draftLink($spec,$settings['key'],$authority);
                    $text .= "\n[Apri la bozza in Incastro](".$draft->url.')';
                }
                $ok(['content'=>[['type'=>'text','text'=>$text]],'structuredContent'=>$draft]);
            } catch (InvalidArgumentException $e) {
                $ok(['isError'=>true,'content'=>[['type'=>'text','text'=>$e->getMessage()]]]);
            }
            break;
        default: mcpResponse($id,['error'=>['code'=>-32601,'message'=>'Metodo non disponibile']]);
    }
}
