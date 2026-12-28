const target=document.querySelector('main,[role="main"]')||document.querySelector('form');
if(target){
 const jump=document.createElement('a');
 if(!target.id)target.id='jg-main-content';
 jump.href='#'+target.id;jump.className='jg-skip';jump.textContent='Skip to main content';
 jump.onclick=e=>{e.preventDefault();target.tabIndex=-1;target.focus();target.scrollIntoView()};
 document.body.prepend(jump);
}
for(const field of document.querySelectorAll('.field input,.field select,.field textarea')){
 const label=field.closest('.field').querySelector('label');
 if(label&&!field.labels?.length&&!field.hasAttribute('aria-label'))field.setAttribute('aria-label',label.textContent.trim());
}
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.defaultPrevented||document.querySelector('dialog[open]'))return;
 if(document.querySelector('#buyerEnquiryModal.show'))document.getElementById('closeBuyerEnquiry')?.click();
 else if(document.querySelector('#postModal.show'))document.getElementById('closeModal')?.click();
});

for(const form of document.forms){
 let busy=false;
 form.addEventListener('submit',event=>{
  if(busy){event.preventDefault();event.stopImmediatePropagation();return}
  busy=true;form.setAttribute('aria-busy','true');
  setTimeout(()=>{busy=false;form.removeAttribute('aria-busy')},900);
 },true);
}

if(document.querySelector('#sellerView,#ownerFollowupPanel,#consultantFollowupPanel'))import('./property-ai.js').catch(()=>{});
