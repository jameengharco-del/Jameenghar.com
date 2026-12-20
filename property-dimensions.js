export function readDimensions(data){
 const l=String(data.plotLength||"").trim(),w=String(data.plotWidth||"").trim();
 if(!l&&!w)return {};
 const length=Number(l),width=Number(w),unit=data.dimensionUnit;
 if(!l||!w||!Number.isFinite(length)||!Number.isFinite(width)||length<=0||width<=0||length>100000||width>100000||!["ft","m"].includes(unit))throw Error("Enter both length and width with a valid unit, or leave both blank.");
 return {plotLength:length,plotWidth:width,dimensionUnit:unit};
}
export function dimensionText(p){
 return p.plotLength>0&&p.plotWidth>0&&["ft","m"].includes(p.dimensionUnit)?"Length × width · "+p.plotLength+" × "+p.plotWidth+" "+p.dimensionUnit:"";
}
export function mountDimensionHelp(form){
 const b=form.querySelector("[data-calculate-area]");if(!b)return;
 const status=form.querySelector("[data-dimension-status]");
 b.onclick=()=>{
  try{
   const d=readDimensions(Object.fromEntries(new FormData(form)));
   if(!d.plotLength)throw Error("Enter length and width first.");
   const ft=d.plotLength*d.plotWidth*(d.dimensionUnit==="m"?10.7639104167:1);
   const unit=form.elements.areaUnit.value;
   if(unit==="Bigha")throw Error("Bigha varies by region. Enter the verified total area manually.");
   const value=unit==="Gaj"?ft/9:unit==="Sq Meter"?ft/10.7639104167:ft;
   form.elements.area.value=Number(value.toFixed(2));form.elements.area.dispatchEvent(new Event("input",{bubbles:true}));
   status.textContent="Calculated for a rectangular plot. Check the total area before submitting.";
  }catch(e){status.textContent=e.message;}
 };
}
