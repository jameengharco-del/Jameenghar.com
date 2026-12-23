const panes=[
 ["review","Verification"],["publishing","Social delivery"],["drafts","Drafts & roles"],
 ["matches","Matches"],["interests","Interests"],["deals","Deals"],["invitations","Invitations"],
 ["legacy","Legacy leads"],["tools","Demo tools"]
];
export function mountOwnerTabs(root){
 if(!root||root.dataset.tabsMounted)return;root.dataset.tabsMounted="1";
 const nav=document.createElement("nav");nav.className="owner-smart-nav";nav.setAttribute("aria-label","Owner work areas");
 const links=new Map();
 for(const [id,label] of panes){
  const a=document.createElement("a");a.href="#owner-"+id;a.textContent=label;nav.append(a);links.set(id,a);
 }
 root.prepend(nav);
 function select(){
  const id=panes.find(([key])=>location.hash==="#owner-"+key)?.[0]||"review";
  for(const [key,a] of links){if(key===id)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");}
  for(const p of root.querySelectorAll("[data-owner-pane]"))p.hidden=p.dataset.ownerPane!==id;
 }
 window.addEventListener("hashchange",select);select();
}
