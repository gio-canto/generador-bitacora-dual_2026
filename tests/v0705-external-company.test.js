import {describe,it,expect} from "vitest";
import catalog from "../src/data/companies.json";
import {resolveExternalCompany,extractExternalFields,inferExternalStatus} from "../src/services/external-bitacora.js";
const students=catalog.filter(c=>["company-4","company-5","company-7","company-8"].includes(c.id)).map(c=>({id:c.id,company:c.name}));
describe("0.70.5 · empresas externas",()=>{
 it.each([["CHEVROLE®. — SENSI","company-7"],["CHEVROLEN =. © JR","company-7"],["Chevrolet","company-7"],["Museo La Avispa","company-8"],["1007 Natuval","company-4"],["1007 Natural","company-4"],["Holiday INN","company-5"],["Hotel Holiday Inn","company-5"]])("resuelve %s",(company,id)=>{
   expect(resolveExternalCompany({company},students).company).toBe(students.find(x=>x.id===id).company);
 });
 it("no adivina una empresa desconocida y conserva el texto",()=>{
   expect(resolveExternalCompany({company:"Empresa desconocida"},students)).toMatchObject({company:"Empresa desconocida",needsReview:true});
   expect(resolveExternalCompany({company:"Texto ilegible"},students,"company-7")).toMatchObject({company:students.find(x=>x.id==="company-7").company,method:"student_assignment",needsReview:true,observed:"Texto ilegible"});
 });
 it("conserva una empresa reconocida que contradice el padrón",()=>{
   expect(resolveExternalCompany({company:"Holiday Inn"},students,"company-7")).toMatchObject({company:students.find(x=>x.id==="company-5").company,conflict:true,needsReview:true});
 });
 it("restaura la clasificación de suspensión localizada sin horario",()=>{
   expect(extractExternalFields("17/11/2026\nNo se realizaron actividades en el laboratorio por asamblea").days[0].status).toBe("sin_labores");
   expect(inferExternalStatus("No se realizaron actividades en el laboratorio",{hours:"6"})).toBe("");
 });
});
