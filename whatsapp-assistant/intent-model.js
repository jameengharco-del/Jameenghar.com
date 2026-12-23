// Small local multinomial Naive Bayes intent model. No network or customer training data.
const examples={
 buy:["looking for a house to purchase","find a flat within my budget","I want a residential plot","need rental accommodation","ghar kharidna hai","mujhe makan chahiye","kiraye par flat chahiye","buy apartment near Jaipur"],
 sell:["I want to sell my house","upload my property photos","create a new property listing","register as a property seller","apni property bechni hai","makaan post karna hai","list my plot for sale"],
 buyer:["open buyer dashboard","where are my saved properties","show my property matches","buyer account kholna hai"],
 seller:["open seller dashboard","show leads universe","where are my seller enquiries","broker dashboard kaise khole"],
 update:["edit my existing listing","change property price","update my property details","resume my draft","meri listing badalni hai"],
 visit:["book a site visit","schedule an appointment","property dekhne jana hai","visit ka time chahiye"],
 password:["forgot my password","reset login password","password bhool gaya","sign in problem"],
 privacy:["is my location private","where upload ownership proof","can I share my documents","my contact details privacy"],
 support:["speak to a human agent","customer support please","I need help with an issue","insani madad chahiye"],
 browse:["show available properties","browse all listings","search property catalogue","available houses dikhao"]
};
function tokens(s){const w=String(s).toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];return [...w,...w.slice(1).map((x,i)=>w[i]+"_"+x)];}
const vocab=new Set(), model={};
for(const [label,rows] of Object.entries(examples)){
 const counts=new Map();let total=0;
 for(const row of rows)for(const token of tokens(row)){vocab.add(token);counts.set(token,(counts.get(token)||0)+1);total++;}
 model[label]={counts,total,prior:rows.length};
}
export function predictIntent(text){
 const words=tokens(text).filter(w=>vocab.has(w));if(words.length<2)return null;
 const ranked=Object.entries(model).map(([label,m])=>({label,score:Math.log(m.prior)+words.reduce((sum,w)=>sum+Math.log(((m.counts.get(w)||0)+1)/(m.total+vocab.size)),0)})).sort((a,b)=>b.score-a.score);
 return ranked[0].score-ranked[1].score>=1.5?ranked[0].label:null;
}
