<?php
declare(strict_types=1);
// Adattatore CLI. Riusa la specifica e le verifiche di geometria della v1.
// Non inizializza il controller web e non accede alle credenziali.
if (PHP_SAPI !== 'cli') exit(1);
require __DIR__.'/../hosting/server/mcp.php';
function output(array|object $v): void {
    echo json_encode($v, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    exit;
}
if (($argv[1]??'')==='schema') {
    output(['schema'=>draftSchema(), 'instructions'=>MCP_GUIDE,
        'tools'=>array_values(array_filter(mcpTools(),fn($t)=>$t['name']!=='open_incastro'))]);
}
try {
    $request=json_decode(stream_get_contents(STDIN,32769),false,24,JSON_THROW_ON_ERROR);
    $name=$request->name;
    $args=$request->arguments;
    $defs=array_column(mcpTools(),'inputSchema','name');
    if (!in_array($name,['create_draft','update_draft','validate_draft','get_capabilities'],true)) exit(2);
    draftFields($args,$defs[$name]);
    if ($name==='get_capabilities') output(['units'=>'mm','schema'=>draftSchema()]);
    $spec=$name==='update_draft'?(object)array_replace((array)$args->spec,(array)$args->patch):$args;
    output(normalizeDraft($spec));
} catch (InvalidArgumentException $e) {
    output(['error'=>$e->getMessage()]);
}
