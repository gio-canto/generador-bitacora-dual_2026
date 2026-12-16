import {VERSION} from "../domain/records.js";
import {externalDaysToStatistics,externalReviewMetadata} from "./external-bitacora.js";
import {buildManualStatistics} from "./manual-statistics.js";
import {saveExternalDelivery} from "./delivery-registry.js";
const copy=value=>JSON.parse(JSON.stringify(value));
export async function fileDebugIdentity(file){
 let sha256=null;
 try{const digest=await globalThis.crypto.subtle.digest("SHA-256",await file.arrayBuffer());sha256=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");}catch{}
 return {id:globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random(),filename:file.name,size:file.size,type:file.type,lastModified:file.lastModified,sha256};
}
export function buildExternalDebugDocument(item,students=[],weeks=[]){
 const common={id:item.key,source:item.identity||{filename:item.filename},filename:item.filename,page:item.pageNumber||1,kind:item.kind,method:item.method||null,truncated:!!item.truncated,state:item.state,persisted:false};
 if(item.state!=="ready")return copy({...common,error:item.message||"Lectura incompleta",trace:item.trace||[],decisions:[{action:"REGISTER_DELIVERY",status:"blocked",reason:"READ_ERROR"}]});
 const {studentId,weekId,days,name,company}=item.form;
 const student=students.find(s=>s.id===studentId),week=weeks.find(w=>w.id===weekId);
 const blockers=[],decisions=[];
 if(!student)blockers.push("STUDENT_NOT_IDENTIFIED");
 if(item.companyResolution?.needsReview&&company===item.companyResolution.company)blockers.push("COMPANY_REQUIRES_REVIEW");
 if(!week){blockers.push("WEEK_NOT_IDENTIFIED");if(item.proposedWeek)decisions.push({action:"CREATE_WEEK",status:"requires_confirmation",period:item.proposedWeek,persisted:false});}
 if(week?.closedAt)blockers.push("WEEK_CLOSED");
 if(days.length!==4||days.some(day=>!day.detected||!day.date||!day.status||day.needsReview||((day.status==="laboral"||day.status==="evento"&&day.eventMode!=="sin")&&!(Number(day.hours)>0))))blockers.push("INCOMPLETE_JOURNALS");
 if(item.trace?.some(t=>t.stage==="adaptive.date_recovered"&&(!t.details?.page||t.details.page===common.page)&&days.some(day=>day.date===t.details.date)))blockers.push("INFERRED_DATE_REQUIRES_REVIEW");
 if(week&&days.some((day,i)=>{if(!day.date)return false;const d=new Date(week.startDate+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+i);return !Number.isFinite(+d)||day.date!==d.toISOString().slice(0,10);}))blockers.push("DATE_CONFLICT");
 let statistics=null,metadata=null,simulatedDelivery=null;
 const duplicate=!!week?.deliveries?.[studentId];
 try{
   const captured=externalDaysToStatistics(days);
   statistics=captured?buildManualStatistics(captured):null;
   metadata=externalReviewMetadata({...item,name,company},days);
   if(duplicate)decisions.push({action:"REPLACE_DELIVERY",status:"requires_confirmation"});
   if(!blockers.length)simulatedDelivery=saveExternalDelivery(copy(week),studentId,{statistics,metadata}).deliveries?.[studentId]||null;
 }catch(error){blockers.push("SIMULATION_ERROR");decisions.push({action:"VALIDATE",error:String(error?.message||error)});}
 decisions.push({action:"REGISTER_DELIVERY",status:"blocked",reason:"DEBUG_MODE",wouldExecute:!blockers.length&&!duplicate,blockers});
 return copy({...common,transcript:item.text,trace:item.trace||[],analysisTrace:item.documentTrace||[],extracted:item.extracted||null,learned:item.learned||null,companyResolution:item.companyResolution||null,review:{step:item.reviewStep||0,confirmedAt:item.reviewConfirmedAt||null,remaining:item.reviewRemaining||[]},detected:item.form,student:student?{id:student.id,name:student.name,company:student.company}:null,week:week?{id:week.id,label:week.label,startDate:week.startDate,endDate:week.endDate,closedAt:week.closedAt||null}:null,proposedWeek:item.proposedWeek||null,warnings:item.warnings||[],decisions,statistics,metadata,simulatedDelivery,duplicate});
}
function recognitionSummary(items,students,weeks){
 const automatic=items.map(i=>i.automatic||buildExternalDebugDocument(i,students,weeks));
 const days=automatic.flatMap(d=>d.detected?.days||[]);
 return {detectedDays:days.filter(d=>d.detected).length,datedDays:days.filter(d=>d.date).length,hoursDays:days.filter(d=>Number(d.hours)>0).length,classifiedDays:days.filter(d=>d.status).length,statusCounts:Object.fromEntries(["laboral","falta","sin_labores","inhabil","evento","sin_clasificar"].map(status=>[status,days.filter(d=>status==="sin_clasificar"?!d.status:d.status===status).length])),pendingReviewDays:days.filter(d=>d.needsReview||!d.status).length,matchedStudents:automatic.filter(d=>d.student).length,matchedWeeks:automatic.filter(d=>d.week).length,spatialTables:automatic.filter(d=>d.trace?.some(t=>(t.stage==="table.grid"||t.stage==="adaptive.grid")&&t.details?.grid)).length};
}
export function buildExternalDebugReport(items,students,weeks){
 return {schemaVersion:1,appVersion:VERSION,mode:"debug",dryRun:true,createdAt:new Date().toISOString(),summary:{documents:items.length,ready:items.filter(i=>i.state==="ready").length,errors:items.filter(i=>i.state!=="ready").length,persisted:0,...recognitionSummary(items,students,weeks)},documents:items.map(i=>{const automatic=i.automatic||buildExternalDebugDocument(i,students,weeks);const reviewed=buildExternalDebugDocument(i,students,weeks);return {automatic,reviewed:{...reviewed,trace:undefined,analysisTrace:undefined}};})};
}
export function downloadExternalDebug(items,students,weeks){
 const report=buildExternalDebugReport(items,students,weeks);
 const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));
 const link=document.createElement("a");link.href=url;link.download="bitacoras-externas-debug-"+report.createdAt.replace(/[:.]/g,"-")+".json";
 document.body.appendChild(link);
 try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
 return report;
}
