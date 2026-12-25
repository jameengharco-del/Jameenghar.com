import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
const read = path => readFileSync(new URL('../'+path, import.meta.url), 'utf8');
test('homepage and all workspaces mount construction promotions', () => {
  assert.match(read('index.html'), /construction-promo\.js/);
  assert.match(read('seller-dashboard.html'), /construction-promo\.js/);
  assert.match(read('workspace-shell.js'), /addWorkspacePromos\(side,content\)/);
  assert.match(read('admin-workspace.js'), /workspace-shell\.js\?v=construction-1/);
  assert.match(read('buyer-workspace.js'), /workspace-shell\.js\?v=construction-1/);
});
test('catalogue category images and workspace entry exist', () => {
  for (const name of ['cement','steel','bricks','tiles','plumbing','electrical','paint','tools','doors','other'])
    assert.ok(existsSync(new URL('../construction-assets/'+name+'.jpg', import.meta.url)), name);
  assert.match(read('construction.html'), /construction\.js/);
  assert.match(read('construction.js'), /constructionEnquiries/);
  assert.match(read('construction.html'), /construction-khata\.html/);
  assert.match(read('construction-promo.js'), /construction-khata\.html/);
  assert.ok(existsSync(new URL('../construction-khata.html', import.meta.url)));
});
test('construction rules retain private participant and approval checks', () => {
  const rules=read('firestore.rules');
  for (const marker of ['jcVerified()', 'jcProductMatchesMerchant', 'jcParticipant()', 'd.quantity <= p.stock','khOwner(uid)','khLinkedPayment()'])
    assert.ok(rules.includes(marker), marker);
});

// Exercise both startup orders without network calls or real accounts.
test('public promotions leave the dashboard Firebase app independent', async () => {
  const source = read('construction-promo.js');
  const start = source.indexOf('let featuredPromise;');
  const end = source.indexOf('async function enrichBanners', start);
  assert.ok(start >= 0 && end > start);
  const code = source.slice(start,end).replace(/import\('[^']+firebase-app.js'\)/g,'appStub').replace(/import\('[^']+firebase-firestore.js'\)/g,'dbStub');
  assert.ok(!code.includes('import('));
  for (const first of ['dashboard','promo']) {
    const apps = new Map();
    const appStub = {
      getApps:()=>Array.from(apps.values()),
      initializeApp(options,name='[DEFAULT]'){
        assert.ok(!apps.has(name),'duplicate Firebase instance');
        const instance={name, options};
        apps.set(name,instance);
        return instance;
      }
    };
    const dbStub = {getFirestore:a=>{assert.notEqual(a.name,'[DEFAULT]');return a;},
      query:()=>{},collection:()=>{},where:()=>{},limit:()=>{},getDocs:async()=>({docs:[]})};
    const load = new Function('appStub','dbStub',code+';return featuredProducts;')(appStub,dbStub);
    const dashboard = ()=>appStub.initializeApp({dashboard:true});
    if(first==='dashboard')dashboard();
    await load();
    if(first==='promo')dashboard();
    assert.equal(apps.get('[DEFAULT]').options.dashboard,true);
    assert.equal(apps.size,2);
  }
});