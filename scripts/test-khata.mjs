import test from 'node:test';
import assert from 'node:assert/strict';
import {paise,totals,validateExpense,validatePayment} from '../khata-core.js';
test('currency uses integer paise and rejects invalid values',()=>{
  assert.equal(paise('123.45'),12345);assert.equal(paise('0.1'),10);
  for(const x of ['-1','1.234','NaN','1e6',''])assert.throws(()=>paise(x));
});
test('totals group accounts, exclude voids and track budget',()=>{
  const es=[{category:'Labour',amount:10000,paid:6000},{category:'Cement',amount:5000,paid:5000},
    {category:'Labour',amount:2000,paid:0,voided:true}];
  const t=totals(es,20000);assert.equal(t.amount,15000);assert.equal(t.paid,11000);
  assert.equal(t.pending,4000);assert.equal(t.remaining,5000);assert.equal(t.accounts.Labour.count,1);
  assert.equal(totals(es).remaining,null);
});
test('expense and payment validation protects balances',()=>{
  const e={category:'Labour',description:'Masonry',supplier:'Team',amount:10000,paid:5000,method:'Cash',occurredAt:Date.now()};
  assert.equal(validateExpense(e),e);validatePayment(5000,e,'Online');
  assert.throws(()=>validateExpense({...e,paid:10001}));
  assert.throws(()=>validateExpense({...e,method:'Unpaid'}));
  assert.throws(()=>validatePayment(5001,e,'Cash'));
  assert.throws(()=>validatePayment(1,{...e,voided:true},'Cash'));
});
