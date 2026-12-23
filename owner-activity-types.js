export const ACTIVITY_ACTIONS = {
 buyer:["open_section","view_property","save_property","remove_saved_property","compare_property","remove_compared_property","open_conversation","send_message"],
 seller:["open_section","view_lead","save_lead","remove_saved_lead","check_match","open_conversation","send_message","draft_saved","submit_property","create_enquiry","create_visit","update_enquiry","update_visit","complete_enquiry","complete_visit","remove_enquiry","remove_visit"]
};
export const ACTIVITY_LABELS={
 open_section:"Opened dashboard section",view_property:"Viewed property",save_property:"Saved property",remove_saved_property:"Removed saved property",
 compare_property:"Compared property",remove_compared_property:"Removed compared property",view_lead:"Viewed lead",
 save_lead:"Saved lead",remove_saved_lead:"Removed saved lead",check_match:"Checked property matches",open_conversation:"Opened conversation",
 send_message:"Sent a message",draft_saved:"Saved an unfinished listing",submit_property:"Submitted property",
 create_enquiry:"Recorded enquiry",create_visit:"Scheduled visit",update_enquiry:"Updated enquiry",update_visit:"Updated visit",
 complete_enquiry:"Completed enquiry",complete_visit:"Completed visit",remove_enquiry:"Removed enquiry",remove_visit:"Removed visit"
};
export const SECTIONS=["overview","browse","planet","saved","compare","recent","requirement","chat","account","leads","savedLeads","matches","workspace","properties","drafts","post","enquiries","visits","buyerForm","analytics","videos","settings"];
export function validActivityTarget(action,id){
 return typeof id==="string"&&(action==="open_section"?SECTIONS.includes(id):id===""||/^[A-Za-z0-9_-]{20,150}$/.test(id));
}
