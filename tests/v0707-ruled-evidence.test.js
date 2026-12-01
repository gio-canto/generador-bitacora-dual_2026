import {describe,it,expect} from "vitest";
import {extractExternalFields} from "../src/services/external-bitacora.js";
import {resolveRuledAnchors,boundRuledAnchors} from "../src/services/external-ruled-evidence.js";
const weeks=[{startDate:"2026-11-24",endDate:"2026-11-27"}];
const o=(row,date)=>({row,date,raw:date});
describe("Lectura de renglones manuscritos",()=>{
 it("agrupa fechas compatibles y evita duplicados de recortes solapados",()=>{
   const a=resolveRuledAnchors([o(0,"2026-11-24"),o(1,"2026-11-24"),o(6,"25/11"),o(12,"2026-11-26"),o(19,"2026-11-27")],weeks);
   expect(a.map(x=>x.date)).toEqual(["2026-11-24","2026-11-25","2026-11-26","2026-11-27"]);
   expect(a[1].requiresReview).toBe(true);
   expect(boundRuledAnchors(a,30).map(x=>x.end)).toEqual([6,12,19,30]);
 });
 it("recupera etiquetas de encabezado incompletas sin exigir una coincidencia de padrón",()=>{
   const result=extractExternalFields("JAR DE ALUMNO : Persona de Prueba\nELA EMPRESA: Empresa de prueba");
   expect(result.name).toBe("Persona de Prueba");
   expect(result.company).toBe("Empresa de prueba");
 });
 it("rechaza fechas incompatibles",()=>{
   expect(resolveRuledAnchors([o(6,"2004-01-21"),o(12,"2077-11-26"),o(19,"2027-07-11")],weeks)).toEqual([]);
 });
 it("no mezcla dos jornadas si falta su fecha intermedia",()=>{
   const a=resolveRuledAnchors([o(0,"2026-11-24"),o(12,"2026-11-26"),o(19,"2026-11-27")],weeks);
   expect(boundRuledAnchors(a,30).map(x=>x.day)).toEqual([2,3]);
 });
 it("no infiere un año si hay dos semanas igualmente compatibles",()=>{
   expect(resolveRuledAnchors([o(0,"24/11"),o(6,"25/11")],[...weeks,{startDate:"2020-11-24"}])).toEqual([]);
 });
});
