import reasons from "../data/absence-reasons.json";
export const ABSENCE_DOCUMENTS=[["pending","Pendiente de presentar"],["not_required","No requerido"],["medical_certificate","Certificado médico"],["prescription","Receta médica"],["medical_visit","Constancia de atención médica"],["school","Justificante escolar"],["exam","Comprobante de examen"],["official","Oficio o documento oficial"],["company","Autorización de la empresa"],["statement","Declaración del alumno"],["other","Otro documento"]];
const decisions=["pending","justified","unjustified"];
const docs=new Set(ABSENCE_DOCUMENTS.map(d=>d[0]));
const clean=(v,n)=>String(v??"").trim().slice(0,n);
export const absenceDecision=day=>day?.status==="falta"&&decisions.includes(day.absenceReview?.decision)?day.absenceReview.decision:"pending";
export const absencePriority=code=>[1,2,3,4,5,6,15,16,17].includes(Number(code))?"alta":[7,8,9,10,11,12,13,14,20,21,22,23,24,25,26,27,28].includes(Number(code))?"media":"baja";
export const ABSENCE_REASON_OPTIONS=reasons.map(r=>[String(r.code),r.label]).concat([["0","Sin clasificar"],["63","Otro motivo"]]);
export const absenceReason=code=>reasons.find(r=>r.code===Number(code))?.label||"Motivo sin identificar";
function cleanReview(value={}){
 return {decision:decisions.includes(value?.decision)?value.decision:"pending",document:docs.has(value?.document)?value.document:"pending",folio:clean(value?.folio,80),documentDate:/^\d{4}-\d{2}-\d{2}$/.test(value?.documentDate||"")?value.documentDate:"",notes:clean(value?.notes,500),reviewedAt:clean(value?.reviewedAt,40)};
}
export function normalizeAbsenceReview(day){
 if(day?.status!=="falta")return {};
 return {absenceReview:{...cleanReview(day.absenceReview),history:(Array.isArray(day.absenceReview?.history)?day.absenceReview.history:[]).slice(-30).map(cleanReview)}};
}
export function absenceNeedsReview(day){return day?.status==="falta"&&(absenceDecision(day)==="pending"||(absenceDecision(day)==="justified"&&(!day.absenceReview?.document||day.absenceReview.document==="pending")));}
export function reviewAbsenceDays(statistics,indices,review,at=new Date().toISOString()){
 if(!Array.isArray(statistics?.entries)||!Array.isArray(indices)||!indices.length||indices.some(i=>!Number.isInteger(i)||statistics.entries[i]?.status!=="falta"))throw Error("Selecciona faltas válidas.");
 if(!decisions.includes(review?.decision))throw Error("Selecciona una clasificación.");
 if(review.decision==="justified"&&!docs.has(review.document))throw Error("Indica el documento presentado o pendiente.");
 const next=cleanReview({...review,reviewedAt:at});
 return {...statistics,entries:statistics.entries.map((d,i)=>{
   if(!indices.includes(i))return d;
   const old=normalizeAbsenceReview(d).absenceReview;
   return {...d,absenceReview:{...next,history:[...old.history,...(old.reviewedAt?[cleanReview(old)]:[])].slice(-30)}};
 })};
}
export function groupAbsences(statistics,{pendingOnly=false}={}){
 const groups=new Map();
 (statistics?.entries||[]).forEach((day,i)=>{
   if(day.status!=="falta"||(pendingOnly&&!absenceNeedsReview(day)))return;
   const review=normalizeAbsenceReview(day).absenceReview;
   const key=JSON.stringify([day.reasonCode,review.decision,review.document,review.folio,review.documentDate,review.notes]);
   if(!groups.has(key))groups.set(key,{key,indices:[],reasonCode:day.reasonCode,reason:absenceReason(day.reasonCode),priority:absencePriority(day.reasonCode),review});
   groups.get(key).indices.push(i);
 });
 return [...groups.values()];
}
export function pendingAbsenceReviews(state){
 const roster=new Map((state?.students||[]).map(s=>[s.id,s]));
 return (state?.weeks||[]).flatMap(w=>Object.entries(w.deliveries||{}).flatMap(([studentId,d])=>{
   const student=roster.get(studentId);
   if(!student||d.status==="no_aplica")return [];
   return groupAbsences(d.statistics,{pendingOnly:true}).map(g=>({...g,key:w.id+":"+studentId+":"+g.key,weekId:w.id,week:w.label,studentId,student:student.name}));
 }));
}
export function decideAbsenceReview(state,{weekId,studentId,indices,review}){
 const w=state.weeks.find(w=>w.id===weekId),d=w?.deliveries?.[studentId];
 if(!d||d.status==="no_aplica")throw Error("La jornada ya no está disponible.");
 const statistics=reviewAbsenceDays(d.statistics,indices,review);
 return {...state,weeks:state.weeks.map(week=>week.id!==weekId?week:{...week,deliveries:{...week.deliveries,[studentId]:{...d,statistics}}})};
}
export function generalizedAbsences(state,{period="all",weekId="",month="",specialty="",company="",studentId="",priority="",decision="",document="",reasonCode=""}={}){
 const roster=new Map((state?.students||[]).filter(s=>(!specialty||s.specialty===specialty)&&(!company||s.company===company)&&(!studentId||s.id===studentId)).map(s=>[s.id,s]));
 const result={total:0,justified:0,unjustified:0,pending:0,documentsPending:0};
 for(const w of state?.weeks||[]){
   if(period==="weekly"&&w.id!==weekId||period==="monthly"&&!w.startDate?.startsWith(month))continue;
   for(const [id,d] of Object.entries(w.deliveries||{})){
     if(!roster.has(id)||d.status==="no_aplica")continue;
     for(const day of d.statistics?.entries||[]){
       if(day.status!=="falta")continue;
       const status=absenceDecision(day),doc=day.absenceReview?.document||"pending";
       if(priority&&absencePriority(day.reasonCode)!==priority||decision&&status!==decision||document&&doc!==document||reasonCode!==""&&String(day.reasonCode)!==reasonCode)continue;
       result.total++;result[status]++;
       if(status==="justified"&&doc==="pending")result.documentsPending++;
     }
   }
 }
 return result;
}
