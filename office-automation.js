import {getAuth} from 'https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js'
export function controls(parent,box){
 const panel=document.createElement('details')
 panel.style.cssText='padding:14px;background:#1c2b40;border:1px solid #617188;border-radius:14px;margin:12px 0'
 panel.innerHTML=`<summary style="cursor:pointer">CRM automation · Hourly</summary>
 <p>Only untouched website buyer, seller and landlord enquiries created after activation. Rotate among approved CRM staff. No calls or messages. Up to 20 records checked per run. Pausing skips new arrivals until re-enabled.</p>
 <label><input type="checkbox"> Automatic assignment</label>
 <label>Follow-up <select><option value="0">Today</option><option value="1">Next day</option><option value="2">In 2 days</option><option value="3">In 3 days</option></select></label>
 <textarea aria-label="Saved instruction" maxlength="250" placeholder="Owner note · saved for recall only. No customer details."></textarea>
 <div class="row"><button data-do="save">Save rules</button><button data-do="status">Refresh status</button><button data-do="run">Check now</button><button data-do="recall">Use note</button></div>
 <div role="status" style="padding-top:8px"></div>`
 parent.prepend(panel)
 let version=null,busy=false
 const find=s=>panel.querySelector(s),input=find('input'),days=find('select'),note=find('textarea'),output=find('[role=status]')
 async function call(action){
 if(busy)return
 if(action==='recall'){box.value=note.value;box.focus();return}
 if(action==='save'&&/@|https?:|(?:\d[\s()+.-]*){10}/i.test(note.value)){output.textContent='Remove contact details.';return}
 busy=true;output.textContent='Checking…'
 for(const e of panel.querySelectorAll('button,input,select,textarea'))e.disabled=true
 try{
 const user=getAuth().currentUser
 if(!user)throw Error('Sign in as owner.')
 const r=await fetch('https://jameenghar-lead-notifier.jameenghar-co.workers.dev/office',{method:'POST',headers:{Authorization:'Bearer '+await user.getIdToken(),'Content-Type':'application/json'},credentials:'omit',referrerPolicy:'no-referrer',body:JSON.stringify({action,version,enabled:input.checked,days:Number(days.value),note:note.value}),signal:AbortSignal.timeout(25000)})
 if(!r.ok)throw Error(r.status===409?'Rules changed. Refresh status.':r.status===401?'Verified owner sign-in required.':'Could not verify settings. Refresh status.')
 const data=await r.json()
 version=data.version;input.checked=data.enabled;days.value=String(data.days);note.value=data.note||''
 output.textContent=(data.enabled?'Enabled':'Paused')+' · Total assigned '+data.total+(data.lastRun?' · Last check '+new Date(data.lastRun).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST · Approved staff '+data.staffCount+' · Assigned '+data.lastCount:' · No run since activation')
 }catch(e){output.textContent=e.message}
 finally{busy=false;for(const e of panel.querySelectorAll('button,input,select,textarea'))e.disabled=false
 find('[data-do=save]').disabled=version===null;find('[data-do=run]').disabled=version===null||!input.checked}
 }
 panel.ontoggle=()=>{if(panel.open&&version===null)call('status')}
 panel.querySelectorAll('button').forEach(b=>b.onclick=()=>call(b.dataset.do))
}