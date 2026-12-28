import {isPublicListing} from './launch-safety.js'
export const roles=[
 ['Manager','Daily briefing','Summarise priorities and give a practical action plan.','◇','#f2cc91'],
 ['Sales','Leads & follow-ups','Draft sales follow-ups. Do not promise availability.','↗','#64d7cb'],
 ['Property Match','Verified listings','Clarify location, purpose, type and budget. Do not invent matches.','⌂','#aebfff'],
 ['Listing Review','Quality checks','Find missing listing details. Never certify title.','✓','#c0a7ff'],
 ['Site Visits','Visit coordination','Plan property visits, ask for confirmation. Never confirm bookings.','◷','#ffb388'],
 ['CRM','Pipeline report','Explain pipeline metrics. Never invent figures.','▥',`#94d8ee`],
 ['Marketing','Listing copy','Prepare a Jaipur property marketing draft. Use supplied facts only.','✧','#ffb7cb'],
 ['Technical','Website checks','Explain site health checks. Never claim access to servers.','⚙','#91dbff'],
 ['Finance','Income & expenses','Explain a supplied cash summary. Do not guess financial data.','₹','#b3e6ad'],
 ['Construction','Site Khata','Summarize construction site and material tracking tasks.','▤','#ffc780'],
 ['Assistant','Daily agenda','Organize tasks and give a prioritized daily agenda.','✦','#c3bbff']
]
export function tasks(q,n){
 if(n===roles.length||/meeting|मीटिंग|बैठक|team update|सभी एजेंट|पूरी टीम/i.test(q))return roles.map((_,i)=>i)
 const list=[]
 if(/report|summary|रिपोर्ट|सारांश|brief/i.test(q))list.push(0)
 if(/lead|लीड|follow|फॉलो|reply|जवाब/i.test(q))list.push(1)
 if(/match|ढूं|ढूँ|खोज|search|flat|plot|फ्लैट|प्लॉट/i.test(q))list.push(2)
 if(/review|audit|समीक्षा|जाँच|check listing/i.test(q))list.push(3)
 if(/visit|विजिट|विज़िट|दौरा/i.test(q))list.push(4)
 if(/marketing|विज्ञापन|मार्केटिंग|ad copy/i.test(q))list.push(6)
 if(/website|वेबसाइट|technical|तकनीकी/i.test(q))list.push(7)
 if(/finance|आय|खर्च|income|expense/i.test(q))list.push(8)
 if(/construction|site khata|निर्माण|साइट खाता/i.test(q))list.push(9)
 if(/agenda|assistant|आज के काम|दिनचर्या/i.test(q))list.push(10)
 if(/employee|कर्मचारी|consultant|pipeline|performance|conversion|बिक्री/i.test(q))list.push(5)
 return [...new Set([n,...list])]
}
export function work(n,q,rows,properties){
 if(n===2||n===3){
 const inventory=properties.filter(isPublicListing)
 const name=p=>[p.propertyType||p.kind||p.category,p.locality,p.city,Number(p.price)>0?'₹'+Number(p.price).toLocaleString('en-IN'):'Price missing'].filter(Boolean).join(' · ')
 if(n===3){
 const items=inventory.map(p=>[name(p),[!p.locality&&'locality',!p.city&&'city',!(Number(p.price)>0)&&'price',!p.photoUrls?.length&&'photos',!(p.propertyType||p.kind||p.category)&&'type'].filter(Boolean)]).filter(a=>a[1].length)
 return 'Published & verified: '+inventory.length+' · Missing fields: '+items.length+'\n'+items.slice(0,20).map(([s,f])=>s+' — '+f.join(', ')).join('\n')
 }
 const am=q.replaceAll(',','').match(/(\d+(?:\.\d+)?)\s*(lakh|lac|लाख|crore|करोड़|k\b|हजार|हज़ार|cr\b|रुपये|rs\b)|₹\s*(\d+)|\b(\d{4,})\b/i)
 const max=am?Number(am[1]||am[3]||am[4])*(/crore|करोड़|^cr$/i.test(am[2])?1e7:/lakh|lac|लाख/i.test(am[2])?1e5:/^k$|हजार|हज़ार/i.test(am[2])?1e3:1):0
 const kind=[/flat|apartment|residential|फ्लैट/i,/plot|land|प्लॉट/i,/villa|विला/i,/house|मकान/i,/commercial|दुकान/i].find(r=>r.test(q))
 const place=inventory.flatMap(p=>[p.locality,p.city]).filter(x=>typeof x==='string'&&x.trim().length>1).sort((a,b)=>b.length-a.length).find(x=>q.toLowerCase().includes(x.toLowerCase()))||(/जयपुर|jaipur/i.test(q)?'Jaipur':'')
 const rent=/rent|किरा/i.test(q),buy=/buy|खरीद/i.test(q)
 const items=inventory.filter(p=>(!place||[p.city,p.locality].some(v=>String(v||'').toLowerCase()===place.toLowerCase()))&&(!max||Number(p.price)>0&&Number(p.price)<=max)&&(!kind||kind.test(p.propertyType||p.kind||p.category||''))&&(!(rent||buy)||rent===/rent|lease/i.test(p.purpose||p.transactionType||'Buy')))
 return 'Only filters applied: '+[place||'All areas',max?'Up to ₹'+max.toLocaleString('en-IN'):'All budgets',kind?q.match(kind)[0]:'All types',rent?'Rent':buy?'Buy':'Buy + Rent'].join(' · ')+'\nVerified results: '+items.length+'\n'+items.slice(0,10).map(p=>name(p)+'\nhttps://jameenghar.com/?property='+encodeURIComponent(p.id)).join('\n')
 }
 if(n===6){
 const p=properties.filter(isPublicListing).find(p=>p.locality&&p.propertyType&&Number(p.price)>0)
 return p?'Draft · '+[p.locality,p.city,p.propertyType,p.purpose||p.transactionType,'₹'+Number(p.price).toLocaleString('en-IN')].filter(Boolean).join(' · ')+'\nविवरण और विज़िट के लिए https://jameenghar.com/?property='+encodeURIComponent(p.id):'No complete verified listing for a draft.'
 }
 if(n===8)return cash(q)
 if(!rows)return 'Leads not loaded. Refresh CRM and retry.'
 const count=f=>rows.filter(f).length,open=rows.filter(r=>!r.closed),due=open.filter(r=>r.due).sort((a,b)=>a.date.localeCompare(b.date))
 const line=r=>'#'+r.index+' · '+r.status+' · '+(r.date||'Date not set')
 if(n===10)return 'आज की प्राथमिकताएँ\n1. देय फ़ॉलो-अप: '+due.length+'\n2. नई लीड: '+count(r=>r.status==='new')+'\n3. विज़िट चरण: '+count(r=>r.status==='site-visit')+'\n4. बिना असाइन: '+open.filter(r=>!r.assigned).length
 if(n===0)return 'आज प्राप्त लीड: '+count(r=>r.today)+'\nTotal '+rows.length+' · Active '+open.length+' · New '+count(r=>r.status==='new')+'\nDue '+due.length+' · Overdue '+count(r=>r.late)+' · Unassigned active '+open.filter(r=>!r.assigned).length+'\n'+(due.length?'पहले पुराने फ़ॉलो-अप पूरे करें।':'नई लीड और बिना असाइन की गई लीड देखें।')
 if(n===1)return 'Due: '+due.length+' · New: '+count(r=>r.status==='new')+'\n'+[...new Set([...due,...open.filter(r=>r.status==='new')])].slice(0,12).map(line).join('\n')+'\nDraft · नमस्ते, आपकी प्रॉपर्टी की तलाश के सिलसिले में बात करनी थी। किस समय संपर्क करना ठीक रहेगा?'
 if(n===4){
 const visits=open.filter(r=>r.status==='site-visit')
 return 'Site visit stage: '+visits.length+' · Dates are follow-ups, not bookings.\n'+visits.slice(0,12).map(line).join('\n')+'\nDraft · विज़िट के लिए अपनी पसंद की तारीख और समय बताएं। उपलब्धता जाँचकर हम पुष्टि करेंगे।'
 }
 const won=count(r=>r.status==='closed-won'),lost=count(r=>r.status==='closed-lost')
 return (rows.staff||'')+'\nWon '+won+' · Lost '+lost+' · Negotiation '+count(r=>r.status==='negotiation')+'\nWin rate among closed leads: '+(won+lost?(100*won/(won+lost)).toFixed(1)+'%':'—')+'\nActive without follow-up date: '+open.filter(r=>!r.date).length
}
export function cash(q){
 const clean=q.replaceAll(',','')
 const read=re=>Array.from(clean.matchAll(re),m=>Math.round(Number(m[1])*100))
 const income=read(/(?:income|आय|कमाई)\s*[:=]?\s*₹?\s*(\d+(?:\.\d{1,2})?)/gi)
 const expense=read(/(?:expenses?|खर्चा?)\s*[:=]?\s*₹?\s*(\d+(?:\.\d{1,2})?)/gi)
 if(!income.length||!expense.length||/लाख|करोड़|हजार|हज़ार|lakh|crore|thousand|\d[kK]|-\s*\d|\.\d{3}/i.test(q))return 'रुपये में लिखें जैसे आय 50000 खर्च 12000 खर्च 3000। यह सिर्फ़ दी हुई रकम का हिसाब है।'
 const sum=a=>a.reduce((s,v)=>s+v,0)
 const fmt=a=>'₹'+(a/100).toLocaleString('en-IN')
 return 'Entered amounts only · Income '+fmt(sum(income))+' · Expense '+fmt(sum(expense))+' · Balance '+fmt(sum(income)-sum(expense))
}