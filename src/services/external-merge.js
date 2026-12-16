import {extractExternalFields} from "./external-bitacora.js";

const days=["Martes","Miércoles","Jueves","Viernes"];
const nonWork=new Set(["sin_labores","falta","inhabil"]);
function meaningfulActivity(value){
 const text=String(value||"").trim();
 return /^(?:\d|horarios|hora|fecha|firma del|nombre del|nombre de la|semana\b)/i.test(text)?"":text;
}
function comparableDates(a,b){
 return !a||!b||a===b;
}
export function externalTranscriptQuality(text){
 const parsed=extractExternalFields(text);
 return parsed.recognized*12+
   parsed.days.filter(d=>d.date).length*3+
   parsed.days.filter(d=>d.hours).length*9+
   parsed.days.filter(d=>nonWork.has(d.status)).length*7+
   parsed.days.filter(d=>meaningfulActivity(d.activity).length>=10).length*2+
   parsed.days.filter(d=>d.area).length*2+
   (parsed.name?7:0)+(parsed.company?4:0)-
   parsed.days.filter(d=>d.needsReview).length*5;
}
export function externalTextNeedsOcr(text){
 const parsed=extractExternalFields(text);
 if(parsed.recognized<4||!parsed.name)return true;
 return parsed.days.some(day=>day.detected&&
   !nonWork.has(day.status)&&(!day.hours||day.needsReview));
}
/** Combina campos de la misma página, nunca de semanas diferentes. */
export function mergeExternalPageText(primary,secondary,trace){
 const output=mergeExternalPageTextCore(primary,secondary);
 if(trace)trace("merge",{primary,secondary,output,primaryQuality:externalTranscriptQuality(primary),secondaryQuality:externalTranscriptQuality(secondary),outputQuality:externalTranscriptQuality(output)});
 return output;
}
function mergeExternalPageTextCore(primary,secondary){
 const base=String(primary||"").trim(),additional=String(secondary||"").trim();
 if(!base)return additional;
 if(!additional)return base;
 const first=extractExternalFields(base),second=extractExternalFields(additional);
 if(!second.recognized)return base;
 if(!first.recognized)return externalTranscriptQuality(additional)>externalTranscriptQuality(base)?additional:base;
 let conflicts=false;
 const rows=first.days.map((old,i)=>{
   const newer=second.days[i]||{};
   if(!comparableDates(old.date,newer.date)){conflicts=true;return old;}
   const oldNonwork=nonWork.has(old.status),newNonwork=nonWork.has(newer.status);
   const eventWithoutWork=old.status==="evento"&&old.eventMode==="sin"||newer.status==="evento"&&newer.eventMode==="sin";
   // Una ausencia explícita tiene prioridad sobre el horario impreso por defecto.
   const selectedStatus=old.status==="evento"||newer.status==="evento"?"evento":newNonwork?newer.status:oldNonwork?old.status:
     (old.status||newer.status||"");
   const preferredTime=old.hours&&!old.needsReview?old:
     newer.hours&&!newer.needsReview?newer:old;
   const oldActivity=meaningfulActivity(old.activity),
         newActivity=meaningfulActivity(newer.activity);
   const selectedActivity=selectedStatus==="evento"?(old.eventMode==="sin"?oldActivity:newer.eventMode==="sin"?newActivity:old.status==="evento"?oldActivity:newActivity)||oldActivity||newActivity:nonWork.has(selectedStatus)?(newNonwork?newActivity:oldActivity)||oldActivity||newActivity:newActivity.length>oldActivity.length+10?newActivity:oldActivity||newActivity;
   return {
     date:old.date||newer.date||"",
     detected:old.detected||newer.detected,
     start:(nonWork.has(selectedStatus)||eventWithoutWork)?"":preferredTime.start,
     end:(nonWork.has(selectedStatus)||eventWithoutWork)?"":preferredTime.end,
     timeBlocks:(nonWork.has(selectedStatus)||eventWithoutWork)?[]:preferredTime.timeBlocks||[],
     status:selectedStatus,
     activity:selectedActivity,
     area:old.area||newer.area||"",
     dateRecovered:old.date&&base.includes(old.date+"\nRevisión OCR: fecha recuperada")||newer.date&&additional.includes(newer.date+"\nRevisión OCR: fecha recuperada"),
   };
 });
 if(conflicts)return externalTranscriptQuality(additional)>externalTranscriptQuality(base)+20?additional:base;
 const lines=[];
 const name=first.name||second.name,company=first.company||second.company;
 if(name)lines.push("Nombre del alumno: "+name);
 if(company)lines.push("Empresa: "+company);
 const week=(base.match(/\bsemana\s*(?:n[uú]mero|n[úu]m\.?|no\.?)?\s*\d{1,3}\b/i)||
   additional.match(/\bsemana\s*(?:n[uú]mero|n[úu]m\.?|no\.?)?\s*\d{1,3}\b/i)||[])[0];
 if(week)lines.push(week);
 rows.forEach((day,i)=>{
   if(!day.detected)return;
   lines.push(day.date||days[i]);
   if(day.dateRecovered)lines.push("Revisión OCR: fecha recuperada");
   if(day.timeBlocks?.length>1&&day.timeBlocks.every(block=>block.start&&block.end&&block.hours)){
     lines.push(...day.timeBlocks.map(block=>block.start+"-"+block.end));
   }else if(day.start&&day.end)lines.push("Entrada: "+day.start+"\nSalida: "+day.end);
   if(day.status==="sin_labores"&&!/sin labores|no se labor|sin actividades|suspens|no hubo|no se realiz|no trabaj/i.test(day.activity))
     lines.push("Sin labores");
   else if(day.status==="inhabil"&&!/inh[aá]bil|feriado|festivo|asueto/i.test(day.activity))
     lines.push("Día inhábil");
   else if(day.status==="falta"&&!/inasistencia|falta|no asist/i.test(day.activity))
     lines.push("Inasistencia");
   if(day.activity)lines.push("Actividades: "+day.activity);
   if(day.area)lines.push("Área: "+day.area);
 });
 const merged=lines.join("\n");
 // Numeric hours score higher than a printed non-working notice in the generic quality metric.
 // Do not let that score undo an explicit no-work classification from the same dated row.
 const mergedDays=extractExternalFields(merged).days;
 if(rows.some((r,i)=>r.detected&&nonWork.has(r.status)&&mergedDays[i].status===r.status&&
   (first.days[i].status!==r.status||second.days[i].status!==r.status))&&
   rows.every((r,i)=>!r.detected||mergedDays[i].detected))return merged;
 if(rows.some((r,i)=>r.status==="evento"&&(first.days[i].eventMode==="sin"||second.days[i].eventMode==="sin")&&mergedDays[i].eventMode==="sin")&&
   rows.every((r,i)=>!r.detected||mergedDays[i].detected))return merged;
 return externalTranscriptQuality(merged)>=Math.max(
   externalTranscriptQuality(base),externalTranscriptQuality(additional))
   ?merged:externalTranscriptQuality(additional)>externalTranscriptQuality(base)?additional:base;
}
