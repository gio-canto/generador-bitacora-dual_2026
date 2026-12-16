import {test} from "vitest";
import assert from "node:assert/strict";
import {extractExternalFields,analyzeExternalDocument,timesFromExternal,externalDaysToStatistics,externalReviewMetadata,suggestExternalStudent,resolveExternalCompany} from "../src/services/external-bitacora.js";
import {recoverPrintedDates,spatialDate,headerFields} from "../src/services/external-adaptive-ocr.js";
import {mergeExternalPageText} from "../src/services/external-merge.js";
import {makeExternalTableTranscript} from "../src/services/external-table-layout.js";
const row=(date,activity,time="10:00AM-03:00PM")=>date+"\n"+time+"\nActividades: "+activity+"\nÁrea: Laboratorio de prueba";
test("printed schedule must not count when the advisor prevented work",()=>{
 const doc=extractExternalFields(["08/09/26","09/09/26","10/09/26","11/09/26"].map(d=>row(d,"No laboré por temas del asesor de la empresa")).join("\n"));
 assert.equal(doc.recognized,4);
 for(const day of doc.days){assert.equal(day.status,"sin_labores");assert.equal(day.hours,"");assert.equal(day.reasonCode,"28");assert.deepEqual(day.timeBlocks,[]);}
 assert.ok(externalDaysToStatistics(doc.days));
});
test("no work for a school event is not a normal worked day",()=>{
 const d=extractExternalFields(row("02/12/26","No laboré por mi participación en el ENAC")).days[1];
 assert.equal(d.status,"evento");assert.equal(d.eventMode,"sin");assert.equal(d.hours,"");assert.equal(d.needsReview,true);
 const reviewed={...d,needsReview:false,eventPhase:"estatal"};
 assert.equal(externalDaysToStatistics(Array(4).fill(reviewed))[0].eventMode,"sin");
});
test("reduced attendance needs actual hours, not the printed default",()=>{
 const d=extractExternalFields(row("10/12/26","Jornada de evaluaciones / asistencia reducida")).days[2];
 assert.equal(d.hours,"");assert.equal(d.needsReview,true);
});
test("bare no-work note must be reviewed, not counted as work",()=>{
 const d=extractExternalFields(row("10/12/26","No laboré")).days[2];
 assert.equal(d.hours,"");assert.equal(d.needsReview,true);assert.equal(d.status,"");
});
test("recognizes closure for company vacation despite printed hours",()=>{
 const d=extractExternalFields(row("10/12/26","La empresa salió de vacaciones")).days[2];
 assert.equal(d.status,"sin_labores");assert.equal(d.hours,"");assert.equal(d.reasonCode,"17");
});
test("recognizes abbreviated month-day only against a unique calendar",()=>{
 const raw=["oct-20","oct-21","oct-22","oct-23"].map(d=>row(d,"Registro")).join("\n");
 const week={id:"8",startDate:"2026-10-20",endDate:"2026-10-23"};
 assert.equal(spatialDate("oct-20"),"20/10");
 assert.equal(analyzeExternalDocument(raw,[week]).weekId,"8");
 assert.equal(analyzeExternalDocument(raw,[week]).extracted.recognized,4);
 assert.equal(analyzeExternalDocument(raw,[]).weekId,"");
});
test("does not create a week based on an unexpected OCR year",()=>{
 const week={id:"1",startDate:"2026-12-01",endDate:"2026-12-04"};
 const a=analyzeExternalDocument(row("03/12/2024","Registro"),[week]);
 assert.equal(a.weekId,"");assert.equal(a.proposedWeek,null);assert.ok(a.extracted.days.some(d=>d.needsReview));
});
test("recovers a damaged year only with independent row anchors",()=>{
 const week={id:"5",startDate:"2026-09-29",endDate:"2026-10-02"};
 const rows=[{row:0,date:"2024-09-29",rawDates:["29/09/24"]},{row:1,date:"2026-09-30",rawDates:["30/09/26"]},{row:2,date:"2026-10-01",rawDates:["01/10/26"]},{row:3,date:"2026-10-02",rawDates:["02/10/26"]}];
 const recovered=recoverPrintedDates(rows,[week]);
 assert.equal(recovered[0].date,"2026-09-29");assert.equal(recovered[0].requiresReview,true);
 const transcript=makeExternalTableTranscript({rows:recovered.map(r=>({...r,activity:"Registro",time:"10:00-15:00"}))});
 assert.equal(extractExternalFields(transcript).days[0].needsReview,true);
});
test("rejects implausibly long shifts but supports isolated shorthand",()=>{
 assert.equal(timesFromExternal("09:00-22:00").hours,"");
 assert.equal(timesFromExternal("10 a 3").hours,"5");
 assert.equal(extractExternalFields(row("08/12/26","Facturas y cheques","10 a 3")).days[0].hours,"5");
});
test("recovers exact multi-token identities from a damaged header, never activities",()=>{
 const students=[{id:"a",name:"Persona Nombre Ejemplo Prueba",company:"Hotel de prueba"}];
 assert.equal(suggestExternalStudent({name:"Persona",text:"Nombre del alumno: Persona\nNombre Ejemplo Prueba\nFecha 01/12/26"},students),"a");
 assert.equal(suggestExternalStudent({name:"Persona",text:"Nombre del alumno: Persona\n01/12/26\nNombre Ejemplo Prueba"},students),"");
 assert.equal(headerFields(["Nombre del alumno: Persona\nNombre Ejemplo Prueba\nFecha 01/12/26"],students).name,students[0].name);
});
test("keeps observed company on a placement change and preserves the area",()=>{
 const students=[{id:"a",company:"Hotel de prueba"}];
 const company=resolveExternalCompany({company:"Laboratorio STEAM"},students,"a");
 assert.equal(company.company,"Laboratorio STEAM");assert.equal(company.needsReview,true);
 const d=extractExternalFields(row("08/12/26","Registro")).days[0];
 assert.equal(externalReviewMetadata({filename:"test.jpg"},[d]).days[0].area,"Laboratorio de prueba");
});
test("a second pass cannot recredit printed hours over an explicit no-work day",()=>{
 const a=row("08/09/26","No laboré por temas del asesor de la empresa"),b=row("08/09/26","Texto OCR largo sin relación");
 const d=extractExternalFields(mergeExternalPageText(b,a)).days[0];
 assert.equal(d.status,"sin_labores");assert.equal(d.hours,"");
});
test("verified printed rows with illegible dates remain available for review",()=>{
 const rows=Array.from({length:4},(_,i)=>({date:"",time:"10:00-15:00",activity:i<2?"No laboré por temas del asesor":"Registro",area:"Laboratorio de prueba"}));
 const t=makeExternalTableTranscript({rows,verifiedPrintedRows:true});
 const extracted=extractExternalFields(t);
 assert.equal(extracted.recognized,4);assert.ok(extracted.days.every(d=>!d.date&&d.needsReview));
 assert.equal(extracted.days[0].status,"sin_labores");
 assert.equal(externalDaysToStatistics(extracted.days),null);
 assert.equal(extractExternalFields(makeExternalTableTranscript({rows})).recognized,0);
});
test("damaged handwritten no-work note is flagged instead of crediting a shift",()=>{
 const d=extractExternalFields(row("09/09/26","Do labore eoY Temas del aseso de la empreso")).days[1];
 assert.equal(d.status,"sin_labores");assert.equal(d.hours,"");assert.equal(d.needsReview,true);
});
test("one OCR typo in a full header can be matched only with three exact tokens",()=>{
 const students=[{id:"a",name:"Persona Monserrat Apellido Ejemplo"}];
 const text="Nombre del alumno: Persona\nMontserrat Apellido Ejemplo\nFecha 01/12/26";
 assert.equal(suggestExternalStudent({name:"Persona",text},students),"a");
});
