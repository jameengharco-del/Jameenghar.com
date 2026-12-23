import test, {before} from 'node:test';
import assert from 'node:assert/strict';
// Only the local emulator is accepted. No production credentials are used.
const host=process.env.FIRESTORE_EMULATOR_HOST||'127.0.0.1:8789';
if(!/^127\.0\.0\.1:\d+$/.test(host))throw Error('Loopback emulator required.');
const project='demo-jameenghar', root='projects/'+project+'/databases/(default)/documents';
const url='http://'+host+'/v1/'+root;
before(async()=>{
  const r=await fetch('http://'+host+'/emulator/v1/projects/'+project+'/databases/(default)/documents',{method:'DELETE'});
  assert.equal(r.status,200,'Could not reset the isolated demo emulator.');
});
const owner='P46WrdzpVWVHVC4t6vqIOYcZfxC3';
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
function token(uid,verified=true){
  if(!uid)return '';
  const now=Math.floor(Date.now()/1000);
  return b64({alg:'none',typ:'JWT'})+'.'+b64({aud:project,iss:'https://securetoken.google.com/'+project,
    sub:uid,user_id:uid,email:uid+'@example.test',email_verified:verified,iat:now,exp:now+3600,
    firebase:{sign_in_provider:'password'}})+'.';
}
function value(v){
  if(v instanceof Date)return {timestampValue:v.toISOString()};
  if(typeof v==='string')return {stringValue:v};
  if(typeof v==='boolean')return {booleanValue:v};
  if(Number.isInteger(v))return {integerValue:String(v)};
  if(typeof v==='number')return {doubleValue:v};
  throw Error('Unsupported value');
}
const fields=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,value(v)]));
function write(path,data,{mask,stamp=[]}={}){
  const name=root+'/'+path, w={update:{name,fields:fields(data)}};
  if(mask)w.updateMask={fieldPaths:mask};
  if(stamp.length)w.updateTransforms=stamp.map(fieldPath=>({fieldPath,setToServerValue:'REQUEST_TIME'}));
  return w;
}
async function request(method,path,uid,body,verified=true){
  const t=token(uid,verified),headers={'content-type':'application/json'};
  if(t)headers.authorization='Bearer '+t;
  const r=await fetch(url+path,{method,headers,...(body?{body:JSON.stringify(body)}:{})});
  return {status:r.status,body:await r.text()};
}
async function commit(uid,writes,allowed=true,verified=true){
  const r=await request('POST',':commit',uid,{writes},verified);
  assert.equal(r.status,allowed?200:403,r.body.slice(0,700));
}
async function read(uid,path,allowed=true,verified=true){
  const r=await request('GET','/'+path,uid,null,verified);
  assert.equal(r.status,allowed?200:403,r.body.slice(0,700));
}
test('merchant, product and enquiry access boundaries',async()=>{
  const merchant={uid:'merchant',businessName:'Sample shop',kind:'Shop',city:'Jaipur',area:'Sanganer',address:'Private address',status:'pending'};
  const mp='constructionMerchants/merchant';
  await commit('merchant',[write(mp,merchant,{stamp:['createdAt']})],false,false);
  await commit('merchant',[write(mp,merchant,{stamp:['createdAt']})]);
  await read('other',mp,false);await read(owner,mp);
  await commit('merchant',[write(mp,{status:'approved'},{mask:['status']})],false);
  await commit(owner,[write(mp,{status:'approved'},{mask:['status']})]);
  const pp='constructionProducts/product', p={merchantUid:'merchant',merchantName:'Sample shop',city:'Jaipur',area:'Sanganer',
    title:'Cement',category:'Cement & concrete',price:420,unit:'bag',description:'OPC',image:'',stock:100,status:'pending'};
  await commit('merchant',[write(pp,p,{stamp:['createdAt','updatedAt']})]);
  await read('',pp,false);await read('other',pp,false);await read('merchant',pp);
  await commit('merchant',[write(pp,{status:'published'},{mask:['status'],stamp:['updatedAt']})],false);
  await commit(owner,[write(pp,{status:'published'},{mask:['status'],stamp:['updatedAt']})]);
  await read('',pp);
  const ep='constructionEnquiries/enquiry', e={buyerUid:'buyer',merchantUid:'merchant',productId:'product',productTitle:'Cement',quantity:5,message:'Need quote',response:''};
  await commit('buyer',[write(ep,{...e,quantity:101},{stamp:['createdAt','updatedAt']})],false);
  await commit('buyer',[write(ep,e,{stamp:['createdAt','updatedAt']})]);
  await read('buyer',ep);await read('merchant',ep);await read('other',ep,false);
  const msg='constructionEnquiries/enquiry/messages/message';
  await commit('other',[write(msg,{senderUid:'other',text:'hello',offerPrice:0},{stamp:['createdAt']})],false);
  await commit('buyer',[write(msg,{senderUid:'buyer',text:'Quote please',offerPrice:400},{stamp:['createdAt']}),
    write(ep,{}, {mask:[],stamp:['updatedAt']})]);
  await read('merchant',msg);await read('other',msg,false);
});
test('private site ledger, linked payments and voiding',async()=>{
  const base='constructionKhatas/buyer/sites/site', entry=base+'/entries/entry123456789012345', pay=base+'/payments/abcdefghijklmnopqrst';
  await commit('buyer',[write(base,{name:'Site A',budget:1000000},{stamp:['createdAt']})]);
  await read('buyer',base);await read('other',base,false);await read(owner,base,false);await read('buyer',base,false,false);
  const e={category:'Steel & iron',description:'TMT',supplier:'Shop',amount:50000,paid:0,method:'Unpaid',
    occurredAt:new Date(),voided:false,voidReason:'',lastPaymentId:''};
  await commit('buyer',[write(entry,e,{stamp:['createdAt']})]);
  await read('other',entry,false);
  const p={entryId:'entry123456789012345',amount:20000,method:'Cash',occurredAt:new Date()};
  await commit('other',[write(entry,{paid:20000},{mask:['paid']})],false);
  await commit('buyer',[write(entry,{amount:90000},{mask:['amount']})],false);
  await commit('buyer',[write(pay,p,{stamp:['createdAt']})],false);
  await commit('buyer',[write(pay,{...p,amount:60000},{stamp:['createdAt']}),
    write(entry,{paid:60000,lastPaymentId:'abcdefghijklmnopqrst'},{mask:['paid','lastPaymentId']})],false);
  await commit('buyer',[write(entry,{paid:20000,lastPaymentId:'abcdefghijklmnopqrst'},{mask:['paid','lastPaymentId']})],false);
  await commit('buyer',[write(pay,p,{stamp:['createdAt']}),
    write(entry,{paid:20000,lastPaymentId:'abcdefghijklmnopqrst'},{mask:['paid','lastPaymentId']})]);
  await read('buyer',pay);await read('other',pay,false);
  await commit('buyer',[write(entry,{voided:true,voidReason:'Duplicate'},{mask:['voided','voidReason']})]);
  await commit('buyer',[write(entry,{voided:false,voidReason:''},{mask:['voided','voidReason']})],false);
  await commit('other',[write(base,{name:'Stolen'},{mask:['name']})],false);
});
