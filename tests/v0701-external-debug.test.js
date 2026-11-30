import {describe,it,expect} from "vitest";
import {buildExternalDebugDocument,buildExternalDebugReport} from "../src/services/external-debug.js";
import {createStudent,createWeek} from "../src/services/delivery-registry.js";
import {extractExternalFields} from "../src/services/external-bitacora.js";
describe("0.70.1",()=>{
 it("simula una entrega y conserva intacta la semana",()=>{
   const student=createStudent({id:"A",name:"Alumno de prueba"});
   const week=createWeek({id:"W",startDate:"2026-11-17"});
   const text=["Nombre del alumno: Alumno de prueba",...["17","18","19","20"].flatMap(d=>[d+"/11/2026","Entrada: 09:00","Salida: 13:00"])].join("\n");
   const extracted=extractExternalFields(text);
   const item={key:"D",filename:"prueba.jpg",state:"ready",method:"ocr",text,form:{studentId:"A",weekId:"W",name:student.name,company:"",days:extracted.days}};
   const before=JSON.stringify(week),result=buildExternalDebugDocument(item,[student],[week]);
   expect(result.persisted).toBe(false);
   expect(result.statistics.entries).toHaveLength(4);
   expect(result.decisions.at(-1).status).toBe("blocked");
   expect(JSON.stringify(week)).toBe(before);
   item.automatic=result;item.form.name="Corrección";
   const report=buildExternalDebugReport([item,{key:"E",state:"error",filename:"error.jpg",message:"OCR"}],[student],[week]);
   expect(report.summary).toMatchObject({documents:2,errors:1,persisted:0});
   expect(report.documents[0].automatic.detected.name).toBe(student.name);
   expect(report.documents[0].reviewed.detected.name).toBe("Corrección");
   expect(report.documents[1].automatic.error).toBe("OCR");
 });
});
