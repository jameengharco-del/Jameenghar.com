export const categories=['Steel & iron','Cement','Bricks & blocks','Sand & aggregate','Labour','Tiles & stone','Plumbing','Electrical','Transport','Equipment','Other'];
export const methods=['Cash','Online','Cheque','Unpaid'];
export function paise(value){
  const s=String(value).trim();
  if(!/^\d{1,11}(\.\d{1,2})?$/.test(s))throw Error('Enter a valid amount with up to 2 decimal places.');
  const [a,b='']=s.split('.');return Number(a)*100+Number(b.padEnd(2,'0'));
}
export function totals(entries,budget=0){
  const active=entries.filter(e=>!e.voided);
  const amount=active.reduce((n,e)=>n+e.amount,0), paid=active.reduce((n,e)=>n+e.paid,0);
  const accounts={};
  for(const e of active){const a=accounts[e.category]||={amount:0,paid:0,count:0};a.amount+=e.amount;a.paid+=e.paid;a.count++;}
  return {amount,paid,pending:amount-paid,remaining:budget?budget-amount:null,accounts};
}
export function validateExpense(e){
  if(!categories.includes(e.category)||!e.description.trim()||e.description.length>200||e.supplier.length>120||
    !Number.isFinite(e.occurredAt)||!Number.isSafeInteger(e.amount)||e.amount<=0||
    !Number.isSafeInteger(e.paid)||e.paid<0||e.paid>e.amount||!methods.includes(e.method)||
    (e.paid>0&&e.method==='Unpaid')||(e.paid===0&&e.method!=='Unpaid'))throw Error('Check the category, amounts and payment method.');
  return e;
}
export function validatePayment(amount,entry,method){
  if(entry.voided||!Number.isSafeInteger(amount)||amount<=0||amount>entry.amount-entry.paid||!methods.slice(0,3).includes(method))
    throw Error('Payment must be positive and within the pending amount.');
}
