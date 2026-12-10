import {weekDates} from "../domain/records.js";
import {blankManualDays,reasonsForStatus} from "./manual-statistics.js";

export const WEEKLY_JOURNEY_OPTIONS = [
 {status:"falta",title:"Falté toda la semana",manualTitle:"Faltó toda la semana",
  description:"La empresa sí realizó labores.",question:"¿Por qué faltaste?",manualQuestion:"¿Por qué faltó?",icon:"absence"},
 {status:"sin_labores",title:"No laboré toda la semana",manualTitle:"No laboró toda la semana",
  description:"La empresa suspendió sus actividades.",question:"¿Por qué no hubo labores?",manualQuestion:"¿Por qué no hubo labores?",icon:"closed"},
];
export function hasCompleteWeek(entries){
 if(!Array.isArray(entries)||entries.length!==4)return false;
 const dates=entries.map(e=>e.date).sort(),expected=weekDates(dates[0]);
 return expected.length===4&&dates.every((date,i)=>date===expected[i]);
}
function weeklyCatalog(status){
 if(!WEEKLY_JOURNEY_OPTIONS.some(option=>option.status===status))throw Error("Selecciona el tipo de jornada.");
 return reasonsForStatus(status);
}
export function fillWeeklyJourneys(entries,status,reasonId,custom=""){
 if(!hasCompleteWeek(entries))throw Error("Primero genera las cuatro jornadas de la semana.");
 const reason=weeklyCatalog(status).find(r=>r.id===reasonId),activity=reason?.text||String(custom).trim();
 if(!activity||activity.length>900)throw Error("Indica el motivo de las jornadas.");
 if(!reason&&reasonId!=="other")throw Error("Selecciona un motivo.");
 if((activity.match(/\p{L}{2,}/gu)||[]).length<4)throw Error("Describe el motivo con al menos cuatro palabras.");
 return entries.map(e=>({date:e.date,status,reasonId:reason?.id||"",reasonMode:reason?"manual":"auto",start:"",end:"",area:"",activity}));
}
export function weeklyJourneyDays(status,code){
 const reasons=weeklyCatalog(status),n=Number(code);
 if(n!==63&&!reasons.some(r=>r.code===n))throw Error("Selecciona el motivo de las jornadas.");
 return blankManualDays().map(d=>({...d,status,reasonCode:String(n)}));
}
export const fillWeeklyAbsences=(entries,reasonId,custom="")=>fillWeeklyJourneys(entries,"falta",reasonId,custom);
export const weeklyAbsenceDays=code=>weeklyJourneyDays("falta",code);
