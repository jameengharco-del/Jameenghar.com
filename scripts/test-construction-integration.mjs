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
