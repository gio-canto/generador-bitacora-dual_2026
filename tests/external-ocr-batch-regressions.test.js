import {test} from "vitest";
import assert from "node:assert/strict";
import {EXTERNAL_MAX_FILES,extractExternalFields,classifyExternalDay,suggestExternalStudent,possibleExternalDuplicate} from "../src/services/external-bitacora.js";
import {spatialHours} from "../src/services/external-adaptive-ocr.js";
import {mergeExternalPageText} from "../src/services/external-merge.js";

test("accepts an 18-photo batch",()=>assert.ok(EXTERNAL_MAX_FILES>=18));
test("recovers separately labeled entrance and exit",()=>{
 assert.equal(spatialHours("Entrada:9:00 am\nSalida:3:00 pm"),"09:00-15:00");
 assert.equal(spatialHours("Entrada:9:00 am\nEntrada:10:00 am\nSalida:3:00 pm"),"");
});
test("recovers split header labels and preserves area",()=>{
 const p=extractExternalFields("NOMBRE DEL ALUMN\nNOMBRE DE LA EMP)\nESPECIALIDAD Y GR\nO : Persona Ejemplo Prueba\nRESA: Empresa de prueba\n01/12/26\nEntrada:09:00\nSalida:15:00\nActividades: Pruebas del sistema\nÁrea: Sala de cómputo");
 assert.equal(p.name,"Persona Ejemplo Prueba");
 assert.equal(p.company,"Empresa de prueba");
 assert.equal(p.days[0].hours,"6");
 assert.equal(p.days[0].activity,"Pruebas del sistema");
 assert.equal(p.days[0].area,"Sala de cómputo");
});
test("keeps distinct areas attached to their own dates during merge",()=>{
 const a="Nombre del alumno: Persona Ejemplo Prueba\nFecha: 01/12/26\n09:00-15:00\nActividades: Revisamos el sistema\nFecha: 02/12/26\n09:00-15:00\nActividades: Revisamos datos";
 const b="Fecha: 01/12/26\nÁrea: Sala norte\nFecha: 02/12/26\nÁrea: Sala sur";
 const p=extractExternalFields(mergeExternalPageText(a,b));
 assert.equal(p.days[0].area,"Sala norte");
 assert.equal(p.days[1].area,"Sala sur");
 assert.equal(p.days[0].hours,"6");
});
test("classifies affirmative school prototype presentations but not suspensions",()=>{
 const classify=s=>classifyExternalDay(s,{hours:""},s);
 assert.equal(classify("Fuimos a la escuela a presentar nuestros prototipos").status,"evento");
 const c=classify("Participé en el festival académico de prototipos; primer lugar en desarrollo software");
 assert.equal(c.status,"evento");
 assert.equal(c.reasonCode,"2");
 assert.equal(c.eventDiscipline,"Desarrollo de software");
 assert.equal(c.eventResult,"primer lugar");
 assert.equal(classify("Sin labores por el concurso de prototipos").status,"sin_labores");
 assert.notEqual(classify("Avanzamos el prototipo para presentarlo después").status,"evento");
});
test("recognizes permission to be absent without inventing hours",()=>{
 for(const s of ["Permiso a faltar","Día otorgado con permiso"]){
   const p=extractExternalFields("01/12/26\nActividades: "+s);
   assert.equal(p.days[0].status,"falta");
   assert.equal(p.days[0].hours,"");
 }
});
test("does not infer student from an activity mentioned after the header",()=>{
 const roster=[{id:"1",name:"Persona Ejemplo Prueba"}];
 assert.equal(suggestExternalStudent({text:"BITACORA SEMANAL\n01/12/26\nTrabajé con Persona Ejemplo Prueba"},roster),"");
 assert.equal(suggestExternalStudent({name:"DEL AL UMNO Persona Ejemplo Prueba"},roster),"1");
});

test("flags same student and week without conflating different weeks or unknown identities",()=>{
 const item={studentId:"1",weekId:"13"};
 assert.equal(possibleExternalDuplicate(item,{studentId:"1",weekId:"13"}),true);
 assert.equal(possibleExternalDuplicate(item,{studentId:"1",weekId:"14"}),false);
 assert.equal(possibleExternalDuplicate(item,{studentId:"2",weekId:"13"}),false);
 assert.equal(possibleExternalDuplicate({studentId:"",weekId:"13"},{studentId:"",weekId:"13"}),false);
});
