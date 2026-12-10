import {weekDates} from "../domain/records.js";
import reasons from "../data/absence-reasons.json";
import {blankManualDays} from "./manual-statistics.js";
export function hasCompleteWeek(entries){
 if(!Array.isArray(entries)||entries.length!==4)return false;
 const dates=entries.map(e=>e.date).sort(),expected=weekDates(dates[0]);
 return expected.length===4&&dates.every((date,i)=>date===expected[i]);
}
export function fillWeeklyAbsences(entries,reasonId,custom=""){
 if(!hasCompleteWeek(entries))throw Error("Primero genera las cuatro jornadas de la semana.");
 const reason=reasons.find(r=>r.id===reasonId),activity=reason?.text||String(custom).trim();
 if(!activity||activity.length>900)throw Error("Indica el motivo de la inasistencia.");
 if(!reason&&reasonId!=="other")throw Error("Selecciona un motivo.");
 if((activity.match(/\p{L}{2,}/gu)||[]).length<4)throw Error("Describe el motivo con al menos cuatro palabras.");
 return entries.map(e=>({date:e.date,status:"falta",reasonId:reason?.id||"",reasonMode:reason?"manual":"auto",start:"",end:"",area:"",activity}));
}
export function weeklyAbsenceDays(code){
 const n=Number(code);
 if(n!==63&&!reasons.some(r=>r.code===n))throw Error("Selecciona el motivo de la inasistencia.");
 return blankManualDays().map(d=>({...d,status:"falta",reasonCode:String(n)}));
}
