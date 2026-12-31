import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{prepareRemoval} from './worker.js';
const env={META_ACCESS_TOKEN:'test',META_PAGE_ACCESS_TOKEN:'test',META_PAGE_ID:'123',META_INSTAGRAM_USER_ID:'123',YOUTUBE_CHANNEL_ID:'123'};
for(const platform of ['youtube','instagram','facebook']){
 test(platform+' verifies ownership before deletion',async()=>{
  let count=0;
  const id='12345678901';
  const send=async(url,opts)=>{
   if(url.endsWith('/me/permissions'))return Response.json({data:[{permission:"instagram_manage_contents",status:"granted"}]});
   if(opts.method==='POST')return Response.json({access_token:'test'});
   if(opts.method==='DELETE'){count++;return platform==='youtube'?new Response(null,{status:204}):Response.json({success:true})}
   return Response.json({id,owner:{id:'123'},from:{id:'123'},items:[{id,snippet:{channelId:'123'}}]});
  };
  await assert.rejects(prepareRemoval({...env,META_PAGE_ID:'x',META_INSTAGRAM_USER_ID:'x',YOUTUBE_CHANNEL_ID:'x'},platform,id,send));
  const remove=await prepareRemoval(env,platform,id,send);
  assert.equal(count,0);
  await remove();assert.equal(count,1);
 });
}
for(const action of ['delete','repost'])test(action+' fails closed without owner credentials',async()=>{
 const req=new Request('https://example.org/manage-post',{method:'POST',headers:{origin:'https://jameenghar.com'},body:JSON.stringify({action,platform:'facebook',marketplacePropertyId:'test',postId:'12345'})});
 assert.equal((await worker.fetch(req,{PUBLISHING_ENABLED:'true'})).status,401);
});

import {filmEligible} from './worker.js';
test('published film requires matching owner, listing, price, dimensions and separate non-automatic job',()=>{
 const id="vJZ3zmYeZTU1uXV3kufY",j={propertyId:"smart_"+id,marketplacePropertyId:id,websiteStatus:"published"};
 const l={sourceMarketplacePropertyId:id,approvedBy:"u",isPublished:true,price:3500000,plotLength:25,plotWidth:10,dimensionUnit:"ft",cornerPlot:true,roadWidth:"120 ft",area:"250 Sq Ft"};
 const m={reviewedBy:"u",proofStatus:"approved",status:"active"};
 assert.ok(filmEligible(id,j,l,m,"u"));
 assert.ok(!filmEligible(id,j,l,{...m,proofStatus:"rejected"},"u"));
 for(const patch of [{price:1},{plotWidth:1},{roadWidth:"60 ft"},{cornerPlot:false},{approvedBy:"x"},{isPublished:false}])assert.ok(!filmEligible(id,j,{...l,...patch},m,"u"));
 assert.ok(!filmEligible(id,{...j,autoPublishConsent:{}},l,m,"u"));
 assert.ok(!filmEligible(id,j,l,{...m,status:"sold"},"u"));
});

test('scoped Facebook Page post ownership verified before removal',async()=>{
 let urlUsed='';
 const remove=await prepareRemoval(env,'facebook','123456',async(url,o)=>{
  if(o.method==='DELETE'){urlUsed=url;return Response.json({success:true})}
  return Response.json({id:'123_123456',from:{id:'123'}});
 });
 assert.equal(urlUsed,'');await remove();assert.ok(urlUsed.endsWith('/123_123456'));
});
test('missing Instagram content management grant stops before any deletion',async()=>{
 await assert.rejects(prepareRemoval(env,'instagram','123456',async()=>Response.json({data:[]})),/instagram_manage_contents/);
});
