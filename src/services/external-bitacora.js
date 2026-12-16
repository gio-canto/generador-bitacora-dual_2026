import companyCatalog from "../data/companies.json";
import {classifyReason} from "./reason-classifier.js";
import {eventsForSchool,specialEventByCode} from "./special-events.js";
/**
 * Extracción conservadora de campos de bitácoras externas.
 * No inventa jornadas ni fechas. El responsable valida todo antes de registrar.
 */
const DAYS=["martes","miercoles","jueves","viernes"];
const MONTHS={enero:1,febrero:2,marzo:3,abril:4,mayo:5,junio:6,julio:7,agosto:8,septiembre:9,setiembre:9,octubre:10,noviembre:11,diciembre:12};
export const EXTERNAL_MAX_FILES=24;
export const EXTERNAL_TEXT_LIMIT=20000;
export const externalClean=value=>String(value??"").replace(/\r/g,"").replace(/[ \t\u00a0]+/g," ").trim();
export const externalKey=value=>externalClean(value).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
function iso(y,m,d){
 const result=new Date(Date.UTC(+y,+m-1,+d));
 return +y>=2000&&+y<=2100&&result.getUTCFullYear()===+y&&result.getUTCMonth()+1===+m&&result.getUTCDate()===+d
   ?result.toISOString().slice(0,10):"";
}
const MONTH_PATTERN="(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)";
const MONTH_SHORT={ene:1,feb:2,mar:3,abr:4,may:5,jun:6,jul:7,ago:8,sep:9,sept:9,oct:10,nov:11,dic:12};
const ABBREV_DATE=/^(ene|feb|mar|abr|may|jun|jul|ago|sep|sept|oct|nov|dic)[-/.](\d{1,2})(?=\s|$)/i;
const SEP="[-/.*°º]";
const DATE_SOURCE="(?:20\\d{2}"+SEP+"\\d{1,2}"+SEP+"\\d{1,2}|\\d{1,2}"+SEP+"\\d{1,2}"+SEP+"(?:20\\d{2}|\\d{2})|\\d{1,2}(?:\\s*[/.-]\\s*|\\s+de\\s+)"+MONTH_PATTERN+"(?:\\s*[/.-]\\s*|\\s+de(?:l)?\\s+)(?:20\\d{2}|\\d{2}))";
export const DATE_GLOBAL=new RegExp("\\b"+DATE_SOURCE+"\\b","gi");
const PARTIAL_DATE=/^(\d{1,2})[-/.*°º](\d{1,2})(?=\s|$)/;
const expandedYear=value=>Number(value)<100?2000+Number(value):Number(value);
export function dateFromExternal(value,contextYear=null){
 const clean=String(value??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim()
  .replace(/^(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)\s*[,.:;-]?\s*/,"")
  .replace(/^(?:fecha|dia|jornada)\s*[:\-]?\s*/,"");
 let match=clean.match(/^(20\d{2})[-/.*°º](\d{1,2})[-/.*°º](\d{1,2})$/);
 if(match)return iso(match[1],match[2],match[3]);
 match=clean.match(/^(\d{1,2})[-/.*°º](\d{1,2})[-/.*°º](\d{2}|20\d{2})$/);
 if(match)return iso(expandedYear(match[3]),match[2],match[1]);
 match=clean.match(new RegExp("^(\\d{1,2})(?:\\s*[/.-]\\s*|\\s+de\\s+)("+MONTH_PATTERN+")(?:\\s*[/.-]\\s*|\\s+de(?:l)?\\s+)(\\d{2}|20\\d{2})$","i"));
 if(match)return iso(expandedYear(match[3]),MONTHS[match[2]],match[1]);
 const abbreviated=clean.match(ABBREV_DATE);
 if(abbreviated&&Number.isInteger(contextYear))return iso(contextYear,MONTH_SHORT[abbreviated[1]],abbreviated[2]);
 match=clean.match(/^(\d{1,2})[-/.*°º](\d{1,2})$/);
 return match&&Number.isInteger(contextYear)&&contextYear>=2000&&contextYear<=2100
   ?iso(contextYear,match[2],match[1]):"";
}
function datesIn(value){
 return [...String(value).matchAll(DATE_GLOBAL)].map(match=>dateFromExternal(match[0])).filter(Boolean);
}
// Reconocimiento de horarios del lote 01 y 02, incluidos segmentos múltiples.
const CLOCK_TOKEN="\\d{1,2}(?:(?:[:.]\\d{2})(?:\\s*[ap]\\.?\\s*m\\.?)?|\\s*[ap]\\.?\\s*m\\.?)";
const CLOCK_GLOBAL=new RegExp("(^|[^0-9a-z])("+CLOCK_TOKEN+")","gi");
const CLOCK_RANGE=new RegExp("("+CLOCK_TOKEN+")\\s*(?:-|–|—|\\ba\\b|\\bal\\b)\\s*("+CLOCK_TOKEN+")","gi");
function timeFromPart(value){
 const match=String(value||"").trim().match(/^(\d{1,2})(?:[:.](\d{2}))?\s*([ap])?\.?\s*(m)?\.?$/i);
 if(!match)return "";
 const meridian=match[3]&&match[4]?match[3].toLowerCase():"";
 if(!match[2]&&!meridian)return "";
 let h=+match[1],minutes=+(match[2]||0);
 if(minutes>59||h>23||(meridian&&(h<1||h>12)))return "";
 if(meridian==="p"&&h!==12)h+=12;
 if(meridian==="a"&&h===12)h=0;
 return String(h).padStart(2,"0")+":"+String(minutes).padStart(2,"0");
}
function minuteOf(value){
 if(!value)return NaN;
 return Number(value.slice(0,2))*60+Number(value.slice(3));
}
export function timeBlocksFromExternal(value){
 const text=String(value||"");
 return [...text.matchAll(CLOCK_RANGE)].map(match=>{
   const start=timeFromPart(match[1]),end=timeFromPart(match[2]);
   const minutes=minuteOf(end)-minuteOf(start);
   return {start,end,hours:start&&end&&minutes>0?String(minutes/60):"",raw:match[0]};
 }).slice(0,16);
}
export function timesFromExternal(value){
 const text=String(value||"");
 const blocks=timeBlocksFromExternal(text);
 if(blocks.length){
   const safe=blocks.every((block,index)=>
     block.hours!==""&&Number(block.hours)<=12&&(!index||minuteOf(block.start)>=minuteOf(blocks[index-1].end)));
   if(!safe)return {start:blocks[0].start,end:"",hours:"",blocks,ambiguous:true};
   const minutes=blocks.reduce((total,block)=>total+Number(block.hours)*60,0);
   if(minutes>720||minuteOf(blocks.at(-1).end)-minuteOf(blocks[0].start)>720)return {start:blocks[0].start,end:"",hours:"",blocks,ambiguous:true};
   return {start:blocks[0].start,end:blocks.at(-1).end,hours:String(minutes/60),blocks,ambiguous:false};
 }
 // Compact handwritten schedule: accept only an isolated, uniquely resolvable daytime range.
 const simple=text.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(?:-|–|—|a|al)\s*(\d{1,2})(?::(\d{2}))?$/i);
 if(simple){
   const variants=(h,m)=>+h>23||+(m||0)>59?[]:+h>12||+h===0?[+h*60+ +(m||0)]:[(+h%12)*60+ +(m||0),(+h%12+12)*60+ +(m||0)];
   const options=variants(simple[1],simple[2]).flatMap(a=>variants(simple[3],simple[4]).filter(b=>b>a&&b-a<=720).map(b=>[a,b]));
   if(options.length===1){
     const fmt=n=>String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
     const [a,b]=options[0];return {start:fmt(a),end:fmt(b),hours:String((b-a)/60),blocks:[],ambiguous:false};
   }
 }
 const startMatch=text.match(new RegExp("(?:entrada|ingreso|inicio)\\s*[:\\-]?\\s*("+CLOCK_TOKEN+")","i"));
 const endMatch=text.match(new RegExp("(?:salida|egreso|termino|término|fin)\\s*[:\\-]?\\s*("+CLOCK_TOKEN+")","i"));
 const all=[...text.matchAll(CLOCK_GLOBAL)].map(match=>timeFromPart(match[2])).filter(Boolean);
 const start=timeFromPart(startMatch?.[1])||all[0]||"";
 const end=timeFromPart(endMatch?.[1])||all[1]||"";
 if(!start||!end||end<=start||minuteOf(end)-minuteOf(start)>720)return {start,end:"",hours:"",blocks:[],ambiguous:true};
 return {start,end,hours:String((minuteOf(end)-minuteOf(start))/60),blocks:[],ambiguous:false};
}
function dayIndexFromLine(line){
 const key=externalKey(line);
 const match=key.match(/^(?:(?:dia|fecha|jornada)\s*)?(martes|miercoles|jueves|viernes)\b/);
 return match?DAYS.indexOf(match[1]):-1;
}
function dateAtLineStart(line,contextYear=null){
 const lead=String(line||"").replace(/^(?:fecha|dia|día|jornada)\s*[:\-]?\s*/i,"")
   .replace(/^(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\s*[,.:;-]?\s*/i,"").trim();
 const match=[...lead.matchAll(DATE_GLOBAL)][0];
 if(match?.index===0)return dateFromExternal(match[0]);
 const partial=lead.match(PARTIAL_DATE)||lead.match(ABBREV_DATE);
 return partial?dateFromExternal(partial[0],contextYear):"";
}
function lineField(lines,label){
 const reg=new RegExp("^(?:"+label+")(?:\\s*[:\\-–]\\s*|\\s+)(.+)$","i");
 return lines.map(x=>String(x).match(reg)?.[1]?.trim()).find(Boolean)||"";
}
function getName(lines){
 const labeled=lines.map(line=>String(line).match(/\bnombre\s*(?:completo\s*)?del\s*(?:alumno|estudiante)\s*[:\-]?\s*(.+)$/i)?.[1]).find(Boolean);
 const header=lines.slice(0,35).filter(line=>!/\b(?:firma|actividades realizadas)\b/i.test(line));
 const damagedLabel=header.map(line=>String(line).match(/^\s*(?:[\W\d]{0,5})(?:[a-záéíóúñ]{1,8}\s+){0,3}(?:del|de)\s*(?:alumno|estudiante)\s*:\s*([^\s].+)$/i)?.[1]).find(Boolean);
 const splitLabel=header.some(line=>/\bnombre\s+del\s+alumn\s*$/i.test(line))?header.map(line=>line.match(/^\s*o\s*:\s*(\S.+)$/i)?.[1]).find(Boolean):"";
 const found=labeled||damagedLabel||splitLabel||lineField(lines.filter(line=>!/\bnombre\s*de\s*la\s*empresa\b/i.test(line)),"(?:nombre(?: completo)?(?: del (?:alumno|estudiante))?|alumno\\s*\\(a\\)|alumno|estudiante|aprendiz)");
 if(!found||/^(?:del alumn(?:o)?\s*:?\s*$|de la empresa\s*:|empresa\s*:|de empresa\s*:)/i.test(found))return "";
 const clean=found.replace(/\s+(?:grupo|semestre|especialidad)\s*:.*/i,"").replace(/^[:\s]+/,"").trim();
 return /[a-záéíóúñ]/i.test(clean)?clean.slice(0,120):"";
}
function getCompany(lines){
 const labeled=lines.map(line=>String(line).match(/\bnombre\s*de\s*la\s*empresa\s*[:\-]?\s*(.+)$/i)?.[1]).find(Boolean);
 const damaged=lines.slice(0,35).map(line=>String(line).match(/^\s*(?:[\W\d]{0,5})(?:[a-záéíóúñ]{1,8}\s+){1,3}empresa\s*:\s*(\S.+)$/i)?.[1]).find(Boolean);
 const splitLabel=lines.slice(0,35).some(line=>/\bnombre\s+de\s+la\s+emp\W*$/i.test(line))?lines.slice(0,35).map(line=>line.match(/^\s*resa\s*:\s*(\S.+)$/i)?.[1]).find(Boolean):"";
 return (labeled||damaged||splitLabel||lineField(lines,"(?:empresa|instituci[oó]n receptora|unidad econ[oó]mica|centro de trabajo|raz[oó]n social)")).trim().slice(0,160);
}
/** Solo toma horas de celdas/etiquetas de horario, no de frases sobre actividades. */
export function timeTextFromExternalSegment(lines){
 const clock=new RegExp(CLOCK_RANGE.source,"i");
 const explicit=lines.filter(line=>/\b(?:horario(?:s)?|hora(?:s)?|entrada|salida|ingreso|egreso|inicio de jornada|fin de jornada)\s*[:\-]?\s*\d{1,2}/i.test(line));
 if(explicit.length)return explicit.join("\n");
 const ranges=lines.filter(line=>{
   if(!clock.test(line)&&!/^\s*\d{1,2}\s+(?:a|al)\s+\d{1,2}\s*$/i.test(line))return false;
   // Fecha o nombre del día seguido de horario, o línea que solo contiene tramos.
   const clean=line.replace(DATE_GLOBAL,"")
     .replace(/^(?:martes|mi[eé]rcoles|jueves|viernes|fecha|d[ií]a)\b[\s,:\-]*/i,"").trim();
   return /^[\d\s:.,apmlAPML\-–—/]+$/.test(clean)||
      /^(?:de|desde|turno|horario|jornada)\s+/i.test(clean);
 });
 return ranges.join("\n");
}
function activityFromChunk(lines){
 const idx=lines.findIndex(l=>/^\s*(?:actividad(?:es)?(?: realizadas)?|descripci[oó]n|labores)\s*[:\-]/i.test(l));
 if(idx>=0){
   const first=lines[idx].replace(/^[^:\-]+[:\-]\s*/,"");
   return externalClean([first,...lines.slice(idx+1).filter(line=>!/^\s*(?:[aá]rea|departamento|secci[oó]n|horarios?|entrada|salida|firma|revisi[oó]n OCR)\s*:/i.test(line))].join(" ")).slice(0,900);
 }
 return externalClean(lines.filter(line=>!/(?:nombre|empresa|fecha|entrada|salida|hora|semestre|grupo|firma|área|area|depto)\s*:/i.test(line))
    .map(line=>line.replace(DATE_GLOBAL,"").replace(/\b\d{1,2}[:.]\d{2}(?:\s*[ap]\.?m\.?)?/gi,""))
    .join(" ")).slice(0,900);
}
/** Estados normalizados de escritos impresos o manuscritos (sin distinguir acentos). */
function inferBasicExternalStatus(text,times={hours:""},activity=""){
 const key=externalKey(text),work=externalKey(activity);
 if(/\b(?:no asisti|no me presente|inasistencia|falta(?:\s+(?:justificada|injustificada))?)\b/.test(key)&&
   !/\bfalta de\b/.test(key))return "falta";
 if(/\b(?:dia inhabil|dia festivo|descanso oficial|asueto|feriado)\b/.test(key))return "inhabil";
 const closed=/\b(?:sin labores|no hubo labores|no hay labores|sin actividad laboral|sin actividades laborales|suspension (?:de|por) (?:las )?(?:labores|actividades)|labores suspendidas|actividades suspendidas|se suspendieron (?:las )?(?:labores|actividades)|se cancelaron (?:las )?(?:labores|actividades)|no se laboro|no laboramos|no hubo jornada|no se trabajo|no trabajamos|no tuvimos labores|sin trabajo por calendario)\b/.test(key);
 if(closed)return "sin_labores";
 const nothing=/\b(?:no se realizaron actividades|no se realizo ninguna actividad|no se llevaron a cabo actividades|no se llevo a cabo actividad alguna|no hubo actividades|sin actividades asignadas|no se realizaron labores|no se realizo actividad alguna)\b/.test(key);
 // "En el laboratorio no se realizaron actividades" puede referirse solo al área.
 const local=/\b(?:en el laboratorio|en la sala|en el area|en el departamento|en el salon)\b/.test(key);
 if(nothing)return local&&times?.hours?"":"sin_labores";
 if(times?.hours||/\b(?:actividades realizadas|realizamos|trabajamos|elaboracion|captura|registro|archivo|organizacion|revision|participamos|desarrollamos|asistimos|preparamos|realice|realizo)\b/.test(work))return "laboral";
 return "";
}
const EVENT_ALIASES={
 festival:["festival academico","festival academico dgeti","festival academico dgti"],
 prototipos:["festival academico de prototipos","concurso nacional de prototipos","concurso de prototipos","prototipos y proyectos de emprendimiento","cnpype"],
 enac:["enac","encuentro nacional de arte y cultura","encuentro de arte y cultura"],
 civico:["encuentro nacional civico","encuentro civico"],
 deportivo:["encuentro nacional deportivo","encuentro deportivo"],
 olimpiada_matematicas:["olimpiada mexicana de matematicas"],
 olimpiada_informatica:["olimpiada mexicana de informatica"],
 feria_ciencia:["feria cientifica y tecnologica","feria de ciencias"],
 acto_civico:["ceremonia civica","acto civico institucional"],
 representacion:["comision institucional","representacion institucional","representacion del plantel"],
 externo:["actividad academica externa"],
 otros:["evento especial","dia especial","concurso de conocimientos"]
};
const containsPhrase=(text,phrase)=>(" "+text+" ").includes(" "+externalKey(phrase)+" ");
const explicitEventParticipation=/\b(?:participe|participamos|participar|asisti|asistimos|asistir|acudi|acudimos|acudir|represente|representamos|representar|competi|competimos|competir|participacion|asistencia|representacion|concursante|competidor|competidora|evento especial|dia especial)\b/;
const notParticipation=/\b(?:no participe|no participamos|no participar|no (?:asisti|asistimos|acudi|acudimos) (?:al|a la|a los|a las|en el|en la) (?:evento|festival|concurso|encuentro|olimpiada|enac|feria|ceremonia)|no asisti a enac|evento cancelado|se cancelo el evento|no se llevo a cabo|no hubo evento|se suspendio el evento|no hubo participacion)\b/;
export function classifyExternalDay(text,times={hours:""},activity="",{school=""}={}){
 const source=String(text||""),work=externalKey(activity);
 // Calendar dates themselves are not evidence for an absence, holiday or event.
 const key=externalKey(source.replace(DATE_GLOBAL,"").replace(/^\s*(?:actividades(?: realizadas)?|estado|motivo|justificaci[oó]n)\s*:\s*/gim,"").replace(/^(?:fecha|dia|jornada)?\s*(?:martes|mi[eé]rcoles|jueves|viernes)\s*[,:\-]?\s*/gim,""));
 const hasHours=Number(times?.hours)>0&&!times?.ambiguous;
 const evidence=[];
 const explicitAbsence=/\b(?:no asisti|no pude asistir|no me presente|no acudi|no pude acudir|falte|inasistencia|ausencia del alumno|permiso (?:a|de|para) faltar|dia otorgado con permiso|falta justificada|falta injustificada|no fui a (?:la empresa|trabajar|laborar))\b/.test(key)||/^(?:falta|ausencia)$/.test(key);
 const explicitVacationClosure=/\b(?:la empresa (?:salio|se fue|esta|estuvo|entro) (?:de|en) vacaciones|cierre por vacaciones|cierre vacacional)\b/.test(key)&&classifyReason("sin_labores","motivo "+key)?.id==="collective_vacation";
 const exactNoWork=/\b(?:no (?:labore|trabaje|laboro|trabajo)|no pude (?:laborar|trabajar))\b/.test(key);
 const advisorContext=/\b(?:temas|temos|motivos|asuntos|situacion|problemas) (?:del|de|de la) (?:asesor|aseso|asesoy|aseson|instructor|supervisor|encargado)\b/.test(key);
 const damagedNoWork=advisorContext&&/\b(?:no|do|o) labor(?:e|es)\b/.test(key);
 const personalNoWork=exactNoWork||damagedNoWork;
 const advisorCause=personalNoWork&&(advisorContext||/\b(?:por|debido a|a causa de) (?:[a-z]+ ){0,5}(?:asesor|instructor|supervisor|encargado)\b/.test(key));
 const reducedAttendance=/\b(?:asistencia reducida|jornada reducida|horario reducido|jornada parcial)\b/.test(key)||
   /\basistencia\b/.test(key)&&/\b(?:evalua[csv][a-z]*|eualva[a-z]*|evalva[a-z]*)\b/.test(key);
 const suspension=advisorCause||explicitVacationClosure||/\b(?:empresa cerrada|la empresa (?:cerro|no abrio|suspendio|cancelo)|no abrio la empresa|nos (?:indicaron|pidieron|dijeron) (?:que )?no (?:asistir|asistieramos|ir|fueramos|presentarnos)|nos dieron (?:el dia libre|descanso)|no (?:nos )?asignaron (?:trabajo|actividades)|no habia actividades programadas|no se programaron actividades|sin actividades asignadas)\b/.test(key);
 const local=/\b(?:en el laboratorio|en la sala|en el area|en el departamento|en el salon)\b/.test(key);
 const internalHoliday=/\b(?:dia festivo de la empresa|festivo interno|descanso de la empresa|descanso del calendario laboral)\b/.test(key);
 const base=inferBasicExternalStatus(source,times,activity);
 const prototypePresentation=/\b(?:fuimos|acudimos|nos presentamos|me presente|fui) (?:al cbtis|a la escuela|al plantel|en el cbtis)(?: \d+)? (?:a|para) presentar (?:[a-z]+ ){0,4}prototipos?\b|\bpresentamos (?:[a-z]+ ){0,4}prototipos? (?:en el cbtis|en la escuela|en el plantel)\b/.test(key);
 const prototypeEvent=prototypePresentation||containsPhrase(key,"festival academico de prototipos");
 const candidates=eventsForSchool(school).filter(ev=>ev.id!=="otros"&&
   (prototypeEvent?ev.id==="prototipos":[ev.label,...(EVENT_ALIASES[ev.id]||[])].some(a=>containsPhrase(key,a))));
 const attendanceContext=explicitEventParticipation.test(key.replace(/\bno (?:asisti|asistimos|acudi|acudimos|participe|participamos)\b/g,""));
 const eventContext=prototypePresentation||attendanceContext||(!hasHours&&/^(?:festival academico|concurso (?:nacional de prototipos|de prototipos|de conocimientos)|enac|encuentro (?:nacional )?(?:de arte y cultura|civico|deportivo)|olimpiada mexicana de (?:matematicas|informatica))\b/.test(key));
 const explicitOther=EVENT_ALIASES.otros.some(a=>containsPhrase(key,a));
 const reportedWork=/\b(?:realice|realizamos|trabaje|trabajamos|lleve a cabo|elabore|elaboramos|archive|archivamos|controle|capturamos|registre|registramos|control de inventario|envio de correos|orden de expedientes|limpieza de almacen|facturas|conciliacion de cortes|clasificar y ordenar|captura de datos|atencion a clientes)\b/.test(work);
 let status="",event=null,needsReview=false,rule="insufficient_evidence";
 if(!notParticipation.test(key)&&eventContext&&(candidates.length||explicitOther)){
   if(candidates.length>1){needsReview=true;rule="ambiguous_event";}
   else {
     event=candidates[0]||specialEventByCode(63);
     status="evento";rule="event_participation";evidence.push(event.label);
   }
 }else if((base==="sin_labores"||suspension||internalHoliday)&&(suspension||!local||!hasHours)){
   status="sin_labores";rule="operational_suspension";
   if(explicitAbsence&&!suspension&&!internalHoliday){status="";needsReview=true;rule="conflicting_absence_and_suspension";}
 }else if(base==="inhabil"&&!internalHoliday){
   status="inhabil";rule="explicit_nonworking_day";
 }else if(explicitAbsence||base==="falta"&&/\bfalta\b/.test(key)&&!/\bfalta de\b/.test(key)&&!/\b(?:falto|falta) (?:el|la|un|una) (?:supervisor|encargado|responsable|personal)\b/.test(key)){
   status="falta";rule="explicit_absence";
 }else if(personalNoWork){
   status="";needsReview=true;rule="no_work_cause_requires_review";
 }else if(local&&/\b(?:no se realizaron actividades|no hubo actividades)\b/.test(key)){
   needsReview=true;rule="localized_suspension";
 }else if(hasHours||base==="laboral"||reportedWork||/^(?:con labores|dia laboral|jornada laboral|labores normales|actividades normales|se realizaron labores|se laboro|si hubo labores|si se trabajo)$/.test(key)){
   status="laboral";rule=hasHours?"valid_work_hours":"reported_work";
   if(hasHours)evidence.push("Horario válido");else if(work)evidence.push(activity.slice(0,200));
 }else if(!hasHours){
   // A standalone personal reason can establish absence only with a personal causal statement.
   const reason=classifyReason("falta","motivo "+key);
   if(reason&&/^(?:cita medica|consulta medica|enfermedad|incapacidad medica|motivos personales|asuntos familiares|emergencia familiar|examen de admision|examen extraordinario|problemas de transporte)\b/.test(key)){
     status="falta";rule="standalone_absence_reason";
   }
 }
 if(["falta","sin_labores","inhabil"].includes(status)&&hasHours&&reportedWork){
   status="";needsReview=true;rule="conflicting_work_and_nonworking_evidence";
 }
 let reasonCode="0",eventPhase="no_aplica",eventDiscipline="No aplica",eventResult="";
 if(status==="falta"||status==="sin_labores"){
   // The causal clause is affirmative even when the attendance statement is negative.
   const cause=key.match(/\b(?:por|debido a|a causa de|con motivo de)\s+(.+)$/)?.[1];
   const reason=(cause&&classifyReason(status,"motivo "+cause))||classifyReason(status,"motivo "+key);
   if(reason){reasonCode=String(reason.code);evidence.push(reason.label);}
   else if(status==="sin_labores"&&advisorCause){reasonCode="28";needsReview=true;evidence.push("Posible situación del asesor (texto OCR incompleto)");}
 }
 if(status==="evento"&&event){
   reasonCode=String(event.code);
   const phases=["local","regional","estatal","nacional","internacional"].filter(phase=>new RegExp("\\b(?:fase|etapa|nivel)\\s+"+phase+"\\b").test(key)||[event.label,...(EVENT_ALIASES[event.id]||[])].some(alias=>containsPhrase(key,externalKey(alias)+" "+phase)));
   // "Nacional" in the official event name is not an event phase.
   if(phases.length===1&&event.phases.includes(phases[0]))eventPhase=phases[0];
   else if(!event.phases.includes("no_aplica")){needsReview=true;eventPhase="no_aplica";}
   else if(phases.length)needsReview=true;
   const disciplines=event.disciplines.filter(x=>x!=="No aplica"&&(containsPhrase(key,x)||(externalKey(x)==="desarrollo de software"&&containsPhrase(key,"desarrollo software"))));
   if(disciplines.length===1)eventDiscipline=disciplines[0];
   else if(disciplines.length>1)needsReview=true;
   eventResult=(source.match(/(?:resultado(?: obtenido)?|puesto obtenido|lugar obtenido)\s*:\s*([^\n]+)/i)?.[1]||source.match(/\b(?:primer|primero|segundo|tercer|tercero|cuarto|quinto|\d+(?:er|ro|do|to|[.º°])?)\s+lugar\b/i)?.[0]||"").trim().slice(0,120);
 }
 if(damagedNoWork&&!exactNoWork)needsReview=true;
 const eventMode=status==="evento"&&personalNoWork?"sin":"con";
 if(status==="laboral"||status==="evento"&&eventMode==="con")needsReview=needsReview||!hasHours||reducedAttendance;
 if(reducedAttendance){needsReview=true;rule="reduced_attendance_requires_actual_hours";}
 if(!evidence.length&&key)evidence.push(key.slice(0,200));
 if(!status)needsReview=true;
 return {status,reasonCode,eventPhase,eventDiscipline,eventMode,eventResult,needsReview,rule,evidence};
}
export function inferExternalStatus(text,times={hours:""},activity=""){
 return classifyExternalDay(text,times,activity).status;
}
function emptyDay(){return {status:"",hours:"",timeBlocks:[],needsReview:false,reasonCode:"0",eventPhase:"no_aplica",eventDiscipline:"No aplica",eventMode:"con",eventResult:"",date:"",start:"",end:"",area:"",activity:"",detected:false};}
/** Año de contexto: solo cuando lo sustenta una semana identificada; no se deduce del reloj del equipo. */
export function extractExternalFields(raw,{referenceYear=null,trace,school=""}={}){
 const text=String(raw||"").replace(/\r/g,"").slice(0,EXTERNAL_TEXT_LIMIT);
 const lines=text.split(/\n/).map(externalClean).filter(Boolean);
 const days=Array.from({length:4},emptyDay);
 const explicitDates=datesIn(text);
 const candidateYears=[...new Set(explicitDates.map(date=>Number(date.slice(0,4))))];
 const contextYear=candidateYears.length===1?candidateYears[0]:
   candidateYears.length===0&&Number.isInteger(referenceYear)&&referenceYear>=2000&&referenceYear<=2100?referenceYear:null;
 const allDates=[...explicitDates];
 const uncertainShortDates=[];
 const segments=[];let current=null;
 for(const line of lines){
   let index=dayIndexFromLine(line);
   const date=dateAtLineStart(line,contextYear);
   if(!date&&(ABBREV_DATE.test(line)||/^\s*\d{1,2}[-/.*°º]\d{1,2}(?=\s|$)/.test(line)))
     uncertainShortDates.push(line);
   if(date&&!allDates.includes(date))allDates.push(date);
   if(index<0&&date){
     const dow=new Date(date+"T12:00:00Z").getUTCDay();
     index=dow>=2&&dow<=5?dow-2:-1;
   } else if(index>=0&&date){
     const dow=new Date(date+"T12:00:00Z").getUTCDay();
     if(dow!==index+2){uncertainShortDates.push("Día y fecha no coinciden: "+line);index=-1;}
   }
   if(date&&index<0){
     // Una fecha visible fuera de martes-viernes no debe mezclarse con otra jornada.
     if(current)segments.push(current);
     current=null;
     continue;
   }
   if(/^\s*(?:firma del|firma de vinculaci[oó]n|firma del asesor)/i.test(line)){
     if(current)segments.push(current);
     current=null;
     continue;
   }
   if(index>=0){
     if(current)segments.push(current);
     current={index,lines:[line],date};
   }else if(current) current.lines.push(line);
 }
 if(current)segments.push(current);
 for(const seg of segments){
   if(days[seg.index].detected){trace?.("parser.discarded_segment",{reason:"duplicate_day",segment:seg});continue;}
   const all=seg.lines.join("\n");
   const dates=datesIn(all);
   const date=seg.date||dates[0]||"";
   const timeText=timeTextFromExternalSegment(seg.lines);
   const times=timesFromExternal(timeText);
   const area=lineField(seg.lines,"(?:[aá]rea|departamento|secci[oó]n)");
   const activity=activityFromChunk(seg.lines);
   const classification=classifyExternalDay(all,times,activity,{school});
   if(seg.lines.some(line=>/^Revisión OCR: fecha (?:recuperada|ilegible)$/i.test(line)))classification.needsReview=true;
   const {status}=classification;
   const nonWorking=["falta","sin_labores","inhabil"].includes(status)||status==="evento"&&classification.eventMode==="sin"||classification.rule==="no_work_cause_requires_review";
   const uncertainHours=classification.rule==="reduced_attendance_requires_actual_hours";
   days[seg.index]={...days[seg.index],date,
     start:nonWorking||uncertainHours?"":times.start,end:nonWorking||uncertainHours?"":times.end,
     hours:nonWorking||uncertainHours?"":times.hours,area,activity,
     timeBlocks:nonWorking||uncertainHours?[]:times.blocks,...classification,
     status,detected:true};
   trace?.("parser.day",{segment:seg,timeText,times,status,classification,output:days[seg.index]});
 }
 trace?.("parser.context",{referenceYear,contextYear,candidateYears,explicitDates,uncertainShortDates,segments});
 const recognized=days.filter(day=>day.detected).length;
 const warnings=[];
 if(uncertainShortDates.length||days.some(d=>d.detected&&!d.date))
   warnings.push("Hay fechas abreviadas sin año verificable o que no coinciden con el día: revisa las fechas.");
 if(allDates.some(date=>{const day=new Date(date+"T12:00:00Z").getUTCDay();return day<2||day>5;}))
   warnings.push("Hay fechas fuera de martes a viernes. Revisa el periodo antes de asignar la semana.");
 if(!getName(lines))warnings.push("No se encontró un nombre identificable.");
 if(recognized===0)warnings.push("No se identificaron jornadas; revisa la transcripción y captura las fechas manualmente.");
 if(recognized>0&&recognized<4)warnings.push("Se detectaron "+recognized+" de cuatro jornadas. Completa o deja sin estadísticas las restantes.");
 if(days.some(day=>day.detected&&!day.hours&&day.status!=="inhabil"&&day.status!=="falta"&&day.status!=="sin_labores"&&!(day.status==="evento"&&day.eventMode==="sin")))
   warnings.push("Algunas jornadas no tienen horarios legibles.");
 if(days.some(day=>day.needsReview))
   warnings.push("Hay jornadas con estado, motivo, evento u horario pendiente de revisión.");
 return {name:getName(lines),company:getCompany(lines),dates:[...new Set(allDates)],days,warnings,recognized,text};
}

/** Catálogo sugerido desde las empresas ya registradas, sin diferencias por acento o caja. */
export function externalCompanyOptions(students=[]){
 const seen=new Set();
 return students.map(student=>externalClean(student.company||"")).filter(company=>{
   const key=externalKey(company);
   if(!key||seen.has(key))return false;
   seen.add(key);return true;
 }).sort((a,b)=>a.localeCompare(b,"es",{sensitivity:"base"}));
}
const companyKey=value=>externalKey(String(value||"").replace(/\b100\s*(?:%|7|\/)\s*/gi,"100 "));
const companyAliases=company=>{
 const raw=String(company||"");
 const aliases=[raw,...Array.from(raw.matchAll(/\(([^)]+)\)/g),m=>m[1])];
 const key=companyKey(raw);
 for(const entry of companyCatalog){
   if([entry.name,entry.shortName].some(n=>companyKey(n)===key)){
     aliases.push(entry.name,entry.shortName);
     if(entry.id==="company-7")aliases.push("Chevrolet","Chevrolet Chilpancingo");
     if(entry.id==="company-8")aliases.push("Museo La Avispa","Museo Interactivo La Avispa","La Avispa");
     if(entry.id==="company-4")aliases.push("100% Natural","100 Natural");
     if(entry.id==="company-5")aliases.push("Holiday Inn","Hotel Holiday Inn");
     if(entry.id==="company-2")aliases.push("Tecnológico de Chilpancingo","Tec de Chilpancingo","ITCH");
     if(entry.id==="company-1")aliases.push("COCYTEG","COCYTIEG");
   }
 }
 return [...new Set(aliases.map(companyKey).filter(Boolean))];
};
function companyScore(observed,alias){
 if(observed===alias)return 100;
 if(alias.length<5)return 0;
 if((" "+observed+" ").includes(" "+alias+" "))return 94;
 const a=alias.replace(/\s/g,"");
 const tokens=observed.split(" ");
 const count=alias.split(" ").length;
 let best=0;
 for(let i=0;i<tokens.length;i++)for(let n=Math.max(1,count-1);n<=count+1&&i+n<=tokens.length;n++){
   const candidate=tokens.slice(i,i+n).join("");
   const limit=a.length>=12?2:a.length>=6?1:0;
   if(!limit)continue;
   const dist=limitedDistance(a,candidate,limit);
   if(dist<=limit)best=Math.max(best,dist===0?96:88-dist*4);
 }
 return best;
}
export function resolveExternalCompany(extracted,students=[],studentId=""){
 const observed=externalClean(extracted?.company||"");
 const key=companyKey(observed);
 const options=externalCompanyOptions(students);
 const assigned=externalClean(students.find(x=>x.id===studentId)?.company||"");
 const ranked=options.map(company=>({company,score:Math.max(0,...companyAliases(company).map(alias=>companyScore(key,alias)))})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
 const top=ranked[0],second=ranked[1];
 if(top&&(!second||top.score-second.score>=5)){
   const conflict=!!assigned&&companyKey(top.company)!==companyKey(assigned);
   return {observed,company:top.company,method:top.score===100?"exact":"alias_or_ocr",needsReview:conflict,conflict,assigned,candidates:ranked.slice(0,5)};
 }
 if(assigned&&!top&&!observed)return {observed,company:assigned,method:"student_assignment",needsReview:false,conflict:false,assigned,candidates:[]};
 if(assigned&&!top&&observed)return {observed,company:observed,method:"unresolved",needsReview:true,conflict:true,assigned,candidates:[]};
 return {observed,company:observed,method:top?"ambiguous":"unresolved",needsReview:true,conflict:false,assigned,candidates:ranked.slice(0,5)};
}
export function suggestExternalCompany(extracted,students=[],studentId=""){
 return resolveExternalCompany(extracted,students,studentId).company;
}
function limitedDistance(a,b,limit){
 if(Math.abs(a.length-b.length)>limit)return limit+1;
 let previous=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){
   const current=[i];
   for(let j=1;j<=b.length;j++)
     current[j]=Math.min(current[j-1]+1,previous[j]+1,
       previous[j-1]+(a[i-1]===b[j-1]?0:1));
   if(Math.min(...current)>limit)return limit+1;
   previous=current;
 }
 return previous[b.length];
}
/** Compara nombres OCR de forma conservadora: un único candidato separado del segundo. */
export function suggestExternalStudent(extracted,students=[],trace){
 const name=externalKey(extracted?.name).replace(/^(?:del al umno|del alumno|al umno|alumno)\s+/,"");
 const headerLines=String(extracted?.text||"").split(/\n/).slice(0,35);
 const headerEnd=headerLines.findIndex(line=>ABBREV_DATE.test(line.trim())||/^\s*(?:firma|actividades(?: realizadas)?|fecha|martes|mi[eé]rcoles|jueves|viernes|\d{1,2}[/.-]\d{1,2}|20\d{2}-\d{2}-\d{2})\b/i.test(line));
 const doc=externalKey(headerLines.slice(0,headerEnd<0?headerLines.length:headerEnd).join(" "));
 if(name){
   const known=students.flatMap(student=>
     [student.name,...(student.aliases||[])].map(alias=>({student,key:externalKey(alias)})));
   const exact=known.filter(c=>c.key===name);
   trace?.("student.exact",{normalizedName:name,matches:exact.map(c=>({id:c.student.id,alias:c.key}))});
   if(exact.length&&new Set(exact.map(c=>c.student.id)).size===1)return exact[0].student.id;
   if(exact.length)return "";
   // Solo una o dos letras OCR alteradas: nunca adivinar entre nombres cercanos.
   if(name.length>=12){
     const simple=name.replace(/\s+/g,"");
     const limit=Math.min(3,Math.max(1,Math.floor(simple.length*.12)));
     const ranked=students.map(student=>{
       const options=[student.name,...(student.aliases||[])];
       const distances=options.map(alias=>{
         const key=externalKey(alias).replace(/\s+/g,"");
         if(!key)return limit+1;
         const direct=limitedDistance(simple,key,limit);
         const sorted=limitedDistance(name.split(" ").sort().join(""),
           externalKey(alias).split(" ").sort().join(""),limit);
         return Math.min(direct,sorted);
       });
       return {id:student.id,distance:Math.min(...distances)};
     }).sort((a,b)=>a.distance-b.distance);
     trace?.("student.fuzzy",{limit,ranked});
     if(ranked.length&&ranked[0].distance<=limit&&
       (!ranked[1]||ranked[1].distance-ranked[0].distance>=2))
       return ranked[0].id;
   }
   // A complete roster name in the header may repair a cropped or damaged name label.
   // Never use a match outside the header or override an unrelated, plausible name.
   if(name.split(" ").length>=3&&!students.some(student=>[student.name,...(student.aliases||[])].some(alias=>{const a=externalKey(alias).split(" ");return a.filter(t=>name.split(" ").includes(t)).length>=2;})))return "";
 }
 const matches=students.filter(student=>
   [student.name,...(student.aliases||[])].map(externalKey)
     .filter(key=>key.length>=12&&key.split(" ").length>=3).some(key=>{
       const tokens=key.split(" "),words=doc.split(" ");
       const exact=tokens.filter(token=>words.includes(token)).length;
       return exact===tokens.length||tokens.length>=4&&exact===tokens.length-1&&
         tokens.filter(t=>!words.includes(t)).every(t=>t.length>=5&&words.some(word=>limitedDistance(t,word,1)<=1));
     }));
 trace?.("student.document_matches",{ids:matches.map(x=>x.id)});
 return matches.length===1?matches[0].id:"";
}
function externalWeekNumber(value){
 const found=externalKey(value).match(/\bsemana(?:l)?\s*(?:numero|num|no|n)?\s*(\d{1,3})\b/);
 return found?Number(found[1]):null;
}
function shortDatesWithoutYear(text){
 return String(text||"").split(/\n/).map(line=>{
   const lead=line.replace(/^(?:fecha|d[ií]a|jornada)\s*[:\-]?\s*/i,"")
     .replace(/^(?:martes|mi[eé]rcoles|jueves|viernes)\s*[,.:;\-]?\s*/i,"").trim();
   const abbreviated=lead.match(ABBREV_DATE);
   if(abbreviated)return {day:Number(abbreviated[2]),month:MONTH_SHORT[abbreviated[1].toLowerCase()]};
   const match=lead.match(PARTIAL_DATE);
   return match?{day:Number(match[1]),month:Number(match[2])}:null;
 }).filter(Boolean);
}
export function suggestExternalWeek(extracted,weeks=[]){
 const dates=[...new Set(extracted?.dates||[])].filter(Boolean);
 if(dates.length){
   const period=suggestExternalWeekPeriod(extracted);
   if(!period)return "";
   const matched=weeks.filter(week=>week.startDate===period.startDate&&
     dates.every(date=>date>=week.startDate&&date<=week.endDate));
   return matched.length===1?matched[0].id:"";
 }
 const shortDates=shortDatesWithoutYear(extracted?.text);
 const hint=externalWeekNumber(extracted?.text||"");
 // Fechas breves sin año son válidas SOLO si señalan inequívocamente un periodo del padrón.
 if(shortDates.length){
   const matches=weeks.filter(week=>{
     const start=new Date(week.startDate+"T12:00:00Z");
     if(!Number.isFinite(+start)||start.getUTCDay()!==2)return false;
     const expected=Array.from({length:4},(_,i)=>{
       const day=new Date(start);day.setUTCDate(day.getUTCDate()+i);
       return {day:day.getUTCDate(),month:day.getUTCMonth()+1};
     });
     return shortDates.every(short=>expected.some(date=>date.day===short.day&&date.month===short.month));
   });
   const unique=matches.length===1?matches:
     hint===null?[]:matches.filter(week=>externalWeekNumber(week.label)===hint);
   return unique.length===1?unique[0].id:"";
 }
 if(hint===null)return "";
 const matched=weeks.filter(week=>externalWeekNumber(week.label)===hint);
 return matched.length===1?matched[0].id:"";
}
/** Una misma lectura se evalúa primero sin hipótesis y después con el año de una semana única. */
export function analyzeExternalDocument(raw,weeks=[],trace,{school=""}={}){
 const preliminary=extractExternalFields(raw,{trace,school});
 const suggestedWeek=suggestExternalWeek(preliminary,weeks);
 const week=weeks.find(candidate=>candidate.id===suggestedWeek);
 const year=week?Number(week.startDate.slice(0,4)):null;
 const extracted=year?extractExternalFields(raw,{referenceYear:year,trace,school}):preliminary;
 // Do not propose a new school week in a year absent from the supplied calendar.
 const knownYears=new Set(weeks.flatMap(w=>[w.startDate?.slice(0,4),w.endDate?.slice(0,4)]).filter(Boolean));
 const unexpectedYear=knownYears.size>0&&extracted.dates.some(d=>!knownYears.has(d.slice(0,4)));
 if(unexpectedYear){
   extracted.warnings.push("El año leído no pertenece al calendario registrado. Confirma las fechas manualmente.");
   extracted.days=extracted.days.map(d=>d.detected?{...d,needsReview:true}:d);
 }
 const verified=suggestExternalWeek(extracted,weeks);
 trace?.("week.selection",{dates:extracted.dates,suggestedWeek,verified,year,candidates:weeks.filter(w=>w.id===suggestedWeek||w.id===verified||extracted.dates.some(d=>d>=w.startDate&&d<=w.endDate)).map(w=>({id:w.id,label:w.label,startDate:w.startDate,endDate:w.endDate}))});
 return {extracted,weekId:verified||(!extracted.dates.length?suggestedWeek:""),
   proposedWeek:unexpectedYear?null:suggestExternalWeekPeriod(extracted)};
}
/** Completa solo fechas vacías; no modifica fechas leídas ni horarios. */
export function alignExternalDaysToWeek(days,week,{replace=false}={}){
 if(!Array.isArray(days)||days.length!==4||!week?.startDate||
   !/^\d{4}-\d{2}-\d{2}$/.test(week.startDate))return days;
 const start=new Date(week.startDate+"T12:00:00Z");
 if(!Number.isFinite(+start)||start.toISOString().slice(0,10)!==week.startDate||
   start.getUTCDay()!==2)return days;
 return days.map((day,i)=>{
   if(day.date&&!replace)return day;
   // Un día totalmente ausente del documento no debe inventarse como jornada capturada.
   if(!day.detected&&!day.date&&!day.status&&!day.activity)return day;
   const date=new Date(start);
   date.setUTCDate(date.getUTCDate()+i);
   return {...day,date:date.toISOString().slice(0,10)};
 });
}
export function externalDaysToStatistics(days){
 if(!Array.isArray(days)||days.length!==4)return null;
 if(days.every(day=>!day.status))return null;
 if(days.some(day=>!day.status))return null;
 if(days.some(day=>day.needsReview||((day.status==="laboral"||day.status==="evento"&&day.eventMode!=="sin")&&
   (!Number.isFinite(Number(day.hours))||Number(day.hours)<=0))))return null;
 return days.map(day=>({status:day.status,hours:day.status==="evento"&&day.eventMode==="sin"?"":day.hours,reasonCode:day.reasonCode||"0",
    eventPhase:day.eventPhase||"no_aplica",eventDiscipline:day.eventDiscipline||"No aplica",
    eventMode:day.eventMode==="sin"?"sin":"con",eventResult:day.eventResult||""}));
}
export function externalReviewMetadata(item,days){
 const keep=value=>externalClean(value).slice(0,900);
 return {
   filename:keep(item.filename).slice(0,180),
   method:["pdf-text","docx-text","ocr","mixed","manual"].includes(item.method)?item.method:"ocr",
   pages:Math.min(16,Math.max(1,Number(item.pages)||1)),
   reviewedAt:new Date().toISOString(),
   name:keep(item.name).slice(0,120),
   company:keep(item.company).slice(0,160),
   days:days.map(d=>({date:keep(d.date).slice(0,10),status:d.status||"",
     start:keep(d.start).slice(0,5),end:keep(d.end).slice(0,5),hours:keep(d.hours).slice(0,16),
     activity:keep(d.activity).slice(0,900),area:keep(d.area).slice(0,150),
     timeBlocks:Array.isArray(d.timeBlocks)?d.timeBlocks.slice(0,12).map(block=>({
       start:keep(block.start).slice(0,5),end:keep(block.end).slice(0,5),
       hours:keep(block.hours).slice(0,16),raw:keep(block.raw).slice(0,80)
     })):[]})),
 };
}
/** Propone martes-viernes solamente cuando las fechas legibles pertenecen a un mismo periodo. */
export function suggestExternalWeekPeriod(extracted) {
 const dates=[...new Set(extracted?.dates||[])].sort();
 if(!dates.length)return null;
 const starts=dates.map(value=>{
   if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return "";
   const date=new Date(value+"T12:00:00Z");
   if(date.toISOString().slice(0,10)!==value)return "";
   const dow=date.getUTCDay();
   if(dow<2||dow>5)return "";
   date.setUTCDate(date.getUTCDate()-(dow-2));
   return date.toISOString().slice(0,10);
 });
 if(starts.some(value=>!value)||new Set(starts).size!==1)return null;
 const end=new Date(starts[0]+"T12:00:00Z");
 end.setUTCDate(end.getUTCDate()+3);
 return {startDate:starts[0],endDate:end.toISOString().slice(0,10)};
}

/** Aplica únicamente correcciones únicas confirmadas; nunca sustituye nombres ambiguos. */
export function applyExternalLearning(extracted,examples=[],studentId="") {
 const rawCompany=externalKey(extracted?.company);
 if(!rawCompany||!Array.isArray(examples))return extracted;
 const applicable=examples.filter(example=>
   externalKey(example.observedCompany)===rawCompany &&
   (!studentId||example.studentId===studentId));
 const options=[...new Set(applicable.map(example=>externalClean(example.confirmedCompany)).filter(Boolean))];
 return options.length===1?{...extracted,company:options[0]}:extracted;
}

/** Same student and week require review; different photographs may be corrections. */
export function possibleExternalDuplicate(form,other){
 return Boolean(form?.studentId&&form?.weekId&&other?.studentId&&other?.weekId&&
   form.studentId===other.studentId&&form.weekId===other.weekId);
}
