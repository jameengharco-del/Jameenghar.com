import {openListingWizard} from "./listing-wizard.js";
import {replyFor, destinations, whatsappLink} from "./core.js";

export function mountAssistant() {
  if (document.getElementById("jgh-assistant")) return;
  const root=document.createElement("div");root.id="jgh-assistant";
  const launcher=document.createElement("button");launcher.type="button";launcher.className="jgh-launch";
  launcher.textContent="✦  JameenGhar Help";launcher.setAttribute("aria-haspopup","dialog");
  const dialog=document.createElement("dialog");dialog.className="jgh-dialog";dialog.setAttribute("aria-labelledby","jgh-title");
  dialog.innerHTML='<header><div><small>JAMEENGHAR SUPPORT</small><h2 id="jgh-title">Smart Help Assistant</h2></div><button type="button" class="jgh-close" aria-label="Close assistant">×</button></header><p class="jgh-sub">Guided help for buyers and sellers. Choose a topic or type your question.</p><div class="jgh-messages" role="log" aria-live="polite"></div><div class="jgh-topics"></div><form class="jgh-form"><label class="jgh-sr" for="jgh-question">Your question</label><input id="jgh-question" maxlength="500" placeholder="Ask in Hindi or English"><button type="submit">Ask</button></form><p class="jgh-privacy">Never share passwords, OTPs or private documents here.</p><a class="jgh-wa" target="_blank" rel="noopener noreferrer">Continue on WhatsApp ↗</a>';
  const log=dialog.querySelector(".jgh-messages"), topics=dialog.querySelector(".jgh-topics"), input=dialog.querySelector("input"), wa=dialog.querySelector(".jgh-wa");
  let current="menu";
  function bubble(text,who){const p=document.createElement("p");p.className="jgh-bubble "+who;p.textContent=text;log.append(p);log.scrollTop=log.scrollHeight;}
  function answer(question, chosen){
    if(question)bubble(question,"user");
    const r=replyFor(chosen||question);current=r.intent;bubble(r.text,"assistant");
    topics.replaceChildren();
    for(const a of r.actions){const link=document.createElement("a");link.href=a.path;link.textContent=a.label;topics.append(link);}
    if(r.intent==="menu") quick();
    if(r.intent==="sell"){const b=document.createElement("button");b.type="button";b.textContent="Prepare listing step by step";b.onclick=()=>{topics.replaceChildren();openListingWizard(topics,()=>{});};topics.append(b);}
    if(r.intent!=="menu"){const b=document.createElement("button");b.type="button";b.textContent="Back to help menu";b.onclick=()=>answer("","menu");topics.append(b);}
    wa.href=whatsappLink(current);
  }
  function quick(){
    for(const key of ["buy","sell","buyer","seller","update","support"]){
      const b=document.createElement("button");b.type="button";b.textContent=key==="update"?"Update listing":destinations[key].label;
      b.onclick=()=>answer(b.textContent,key==="update"?"5":key);topics.append(b);
    }
  }
  launcher.onclick=()=>{dialog.showModal();};
  dialog.querySelector(".jgh-close").onclick=()=>dialog.close();
  dialog.addEventListener("close",()=>launcher.focus());
  dialog.querySelector("form").onsubmit=e=>{e.preventDefault();const q=input.value.trim();if(q){input.value="";answer(q);}};
  root.append(launcher,dialog);document.body.append(root);answer("", "menu");
}
mountAssistant();
