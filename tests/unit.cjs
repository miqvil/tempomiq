// Comprueba las funciones puras del código real sin conexión ni credenciales.
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const source=html.split('<script type="module">')[1].split('</script>')[0];
new vm.Script('(async()=>{' + source.replace(/^import[\s\S]*?;\s*$/gm,'') + '})');
const fragment=(begin,end)=>source.slice(source.indexOf(begin),source.indexOf(end,source.indexOf(begin)));
const code=[
"const SCHEMA=1; const uid=()=> 'generated-id';",
fragment('const esc =','const pad ='),
fragment('const META_FIELDS =','let db ='),
fragment('function validateBackup','// Reemplazar TODOS'),
"const client=()=>null, project=()=>null, task=()=>null, effRate=e=>e.rate||0, dateStr=()=> '2026-01-01', timeStr=()=> '12:00';",
fragment('function toCsv','$(\'#rCsv\')'),
'({validateBackup,esc,safeColor,toCsv})'
].join('\n');
const s=vm.runInNewContext(code,{TextEncoder});
assert.equal(s.esc('"><img>'),'&quot;&gt;&lt;img&gt;');
assert.equal(s.safeColor('#aAbB22'),'#aAbB22');
assert.equal(s.safeColor('red;background:url(example)'),'#888888');
const base={clients:[],entries:[]};
assert.equal(s.validateBackup(base).schema,1);
assert.equal(s.validateBackup({clients:[],entries:[{id:'x',start:1,end:2}]}).entries[0].clientId,null);
for(const bad of [{id:'a/b',start:1,end:2},{id:'x',start:2,end:1},{id:'x',start:'1',end:2},{id:'x',start:1,end:2,note:123}]){
 assert.throws(()=>s.validateBackup({clients:[],entries:[bad]}));
}
assert.throws(()=>s.validateBackup({clients:[],entries:[{id:'x',start:1,end:2},{id:'x',start:1,end:2}]}));
for(const note of ['=1+1','+SUM(1)','  @abc','-foo']){
 assert.ok(s.toCsv([{start:1,end:3600001,note,rate:1}]).includes('"\''+note+'"'));
}
assert.ok(s.toCsv([{start:1,end:3600001,note:'texto normal',rate:-5}]).includes('"-5"'));
assert.ok(!source.includes('connectAuthEmulator'));
assert.ok(!source.includes('__testLogin'));
console.log('OK: sintaxis, validación JSON, XSS (escape y color), CSV y ausencia de emulador.');
