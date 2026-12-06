// Pruebas locales contra la interfaz real con Firebase simulado; jamás conectan a producción.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const { chromium } = require('playwright');
const html = fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const app = html.replace(/<\/script>\s*<\/body>/, 'window.securityTest = { validateBackup, esc, safeColor, toCsv };\n</script></body>');
const server = http.createServer((req,res)=>{
  if(req.url==='/firebase-config.js'){res.setHeader('Content-Type','text/javascript'); return res.end('export const firebaseConfig={apiKey:"mock"};');}
  res.setHeader('Content-Type','text/html');res.end(app);
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  try{
    const page=await browser.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const mock={
      'firebase-app.js':'export const initializeApp=()=>({});',
      'firebase-auth.js':`
        export const getAuth=()=>({});
        export const onAuthStateChanged=(a,cb)=>{window.changeAccount=cb;queueMicrotask(()=>cb(null));};
        export const GoogleAuthProvider=class {};
        export const signInWithPopup=async()=>window.changeAccount({uid:'A',email:'a@example.test',emailVerified:true,providerData:[{providerId:'google.com'}]});
        export const signInWithRedirect=signInWithPopup;
        export const signOut=async()=>window.changeAccount(null);
      `,
      'firebase-firestore.js':`
        export const initializeFirestore=()=>({}),persistentLocalCache=()=>({}),persistentMultipleTabManager=()=>({});
        export const doc=(r,...p)=>({path:[...(r.path||[]),...p]}),collection=doc;
        export const query=r=>r,where=()=>null,limit=()=>null;
        export const onSnapshot=(r,o,cb)=>{
          const uid=r.path[1], entry=r.path.length>2;
          let payload=entry?{docs:[{data:()=>({id:'entry1',clientId:'c1',start:Date.now()-120000,end:Date.now()-60000,note:'NOTE_'+uid,rate:0})}]}:
             {exists:()=>true,data:()=>({schema:1,clients:[{id:'c1',name:'CLIENT_'+uid,color:'#112233',rate:0}],projects:[],tasks:[],running:null,lastSel:null,lastBackup:null})};
          queueMicrotask(()=>cb({...payload,metadata:{hasPendingWrites:false,fromCache:false}}));
          return ()=>{};
        };
        export const setDoc=async()=>{},deleteDoc=async()=>{},writeBatch=()=>({set(){},delete(){},commit:async()=>{}});
        export const getDocs=()=>new Promise(resolve=>{window.pendingHistory=()=>resolve({docs:[{id:'old',data:()=>({id:'old',start:1,end:2,note:'OLD_SECRET'})}]});});
        export const getDocsFromServer=async()=>({docs:[]});
      `
    };
    await page.route('https://**/*',route=>{
      const key=route.request().url().split('/').pop();
      return mock[key]?route.fulfill({contentType:'text/javascript',body:mock[key]}):route.abort();
    });
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.waitForFunction(()=>window.securityTest && window.changeAccount);
    assert.match(await page.locator('#gateMsg').innerText(),/Entra con tu cuenta/);
    await page.locator('#loginBtn').click();
    await page.waitForFunction(()=>document.querySelector('#gate').hidden);
    assert.match(await page.locator('#todayList').innerText(),/CLIENT_A/);
    await page.locator('#tNote').fill('PRIVATE_DRAFT');
    const result=await page.evaluate(()=>{
      const s=window.securityTest;
      let bad=0;
      for(const entry of [{id:'a/b',start:1,end:2},{id:'x',start:2,end:1},{id:'x',start:'1',end:2}]){
        try{s.validateBackup({clients:[],entries:[entry]});}catch{bad++;}
      }
      const csv=s.toCsv([{id:'x',start:1,end:3600001,note:'=1+1',rate:1}]);
      return {bad,csv,escaped:s.esc('"><img src=x>'),color:s.safeColor('red;background:url(https://example.test)')};
    });
    assert.equal(result.bad,3);assert.match(result.csv,/"'=1\+1"/);assert.equal(result.escaped,'&quot;&gt;&lt;img src=x&gt;');assert.equal(result.color,'#888888');
    await page.evaluate(()=>window.changeAccount(null));
    await page.waitForFunction(()=>!document.querySelector('#gate').hidden);
    assert.equal(await page.locator('#tNote').inputValue(),'');
    assert.doesNotMatch(await page.locator('main').innerText(),/CLIENT_A|NOTE_A/);
    await page.evaluate(()=>window.changeAccount({uid:'B',email:'b@example.test',emailVerified:true,providerData:[{providerId:'google.com'}]}));
    await page.waitForFunction(()=>document.querySelector('#gate').hidden);
    assert.match(await page.locator('#todayList').innerText(),/CLIENT_B/);
    assert.doesNotMatch(await page.locator('main').innerText(),/CLIENT_A|NOTE_A|PRIVATE_DRAFT/);
    assert.deepEqual(errors,[]);
    console.log('OK: login, aislamiento de interfaz A/B, cierre de sesión, validación de JSON, CSV y escape HTML/CSS.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
