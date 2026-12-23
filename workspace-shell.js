import {addWorkspacePromos} from "./construction-promo.js?v=1";
const paths={
 overview:'<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
 home:'<path d="m3 10 9-7 9 7v11h-7v-7h-4v7H3z"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 file:'<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3-8 8-8s8 3 8 8"/>',
 leads:'<circle cx="8" cy="8" r="3"/><path d="M2 20v-2c0-4 3-6 6-6s6 2 6 6v2m2-15a3 3 0 0 1 0 6m1 2c3 1 5 3 5 7"/>',
 chart:'<path d="M4 20V4m0 16h17M8 16v-4m5 4V8m5 8V5"/>',
 link:'<path d="M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2m2 6a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2"/>',
 bookmark:'<path d="M6 3h12v18l-6-4-6 4z"/>'
};
export function workspaceIcon(name){const span=document.createElement("span");span.className="workspace-icon";span.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+(paths[name]||paths.overview)+'</svg>';return span;}
export function createWorkspace({label,items,onSelect}){
 const shell=document.createElement("div");shell.className="workspace-shell";
 const side=document.createElement("aside");side.className="workspace-side";
 const brand=document.createElement("a");brand.className="workspace-brand";brand.href="/?website=1";brand.target="_blank";brand.rel="noopener";
 const logo=document.createElement("img");logo.src="/jameenghar-logo.png";logo.alt="JameenGhar website";brand.append(logo);side.append(brand);
 const labelEl=document.createElement("div");labelEl.className="workspace-label";labelEl.textContent=label;side.append(labelEl);
 const nav=document.createElement("nav");nav.className="workspace-nav";nav.setAttribute("aria-label",label);
 const buttons=new Map();
 for(const item of items){
  if(item.group){const group=document.createElement("div");group.className="workspace-nav-group";group.textContent=item.group;nav.append(group);}
  const b=document.createElement(item.href?"a":"button");if(item.href){b.href=item.href;}else{b.type="button";b.onclick=()=>{select(item.id);onSelect(item.id);};}
  b.append(workspaceIcon(item.icon),document.createTextNode(item.label));nav.append(b);if(!item.href)buttons.set(item.id,b);
 }
 side.append(nav);const content=document.createElement("div");content.className="workspace-content";
 const top=document.createElement("div");top.className="workspace-top";
 const menu=document.createElement("button");menu.type="button";menu.className="workspace-menu";menu.textContent="☰ Menu";menu.setAttribute("aria-expanded","false");
 const title=document.createElement("strong");title.textContent=label;
 const left=document.createElement("div");left.append(menu,title);left.style.display="flex";left.style.alignItems="center";left.style.gap="10px";
 const actions=document.createElement("div");top.append(left,actions);content.append(top);
 const scrim=document.createElement("button");scrim.type="button";scrim.className="workspace-scrim";scrim.setAttribute("aria-label","Close menu");
 function close(){shell.classList.remove("menu-open");menu.setAttribute("aria-expanded","false");}
 menu.onclick=()=>{const open=shell.classList.toggle("menu-open");menu.setAttribute("aria-expanded",String(open));};scrim.onclick=close;
 function select(id){for(const [k,b] of buttons){if(k===id)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");}close();}
 addWorkspacePromos(side,content);shell.append(side,scrim,content);select(items[0].id);return {shell,side,content,top,actions,select};
}
