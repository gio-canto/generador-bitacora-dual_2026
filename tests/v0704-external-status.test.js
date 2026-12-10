import {describe,it,expect} from "vitest";
import {classifyExternalDay,extractExternalFields,timesFromExternal,externalDaysToStatistics} from "../src/services/external-bitacora.js";
const hours=timesFromExternal("09:00-15:00"),none={hours:""};
describe("Clasificación de jornadas externas",()=>{
 it("distingue actividades, suspensión, inasistencia, inhábil y evento",()=>{
   expect(classifyExternalDay("Control de inventario",hours,"Control de inventario").status).toBe("laboral");
   expect(classifyExternalDay("Sin labores por mantenimiento de instalaciones",none)).toMatchObject({status:"sin_labores",reasonCode:"1"});
   expect(classifyExternalDay("No asistí por cita médica",none)).toMatchObject({status:"falta",reasonCode:"1"});
   expect(classifyExternalDay("Día inhábil",none).status).toBe("inhabil");
   expect(classifyExternalDay("Participé en el Festival Académico fase estatal, Inglés. Resultado: 1er lugar",hours)).toMatchObject({status:"evento",reasonCode:"1",eventPhase:"estatal",eventDiscipline:"Inglés",eventResult:"1er lugar",eventMode:"con"});
   expect(classifyExternalDay("Participé en ENAC fase local",none)).toMatchObject({status:"evento",reasonCode:"3",needsReview:true,eventMode:"con"});
 });
 it("evita faltas y suspensiones falsas",()=>{
   expect(classifyExternalDay("",none)).toMatchObject({status:"",needsReview:true});
   expect(classifyExternalDay("Falta de material",none).status).toBe("");
   expect(classifyExternalDay("Con labores",none)).toMatchObject({status:"laboral",needsReview:true});
   expect(classifyExternalDay("No asistí a la empresa por participar en el Festival Académico fase local",none)).toMatchObject({status:"evento",reasonCode:"1",eventPhase:"local"});
   expect(classifyExternalDay("No asistí al Festival Académico",none).status).toBe("falta");
   expect(classifyExternalDay("Realicé inventario",hours,"Realicé inventario").status).toBe("laboral");
   expect(classifyExternalDay("Se suspendieron las labores",hours).status).toBe("sin_labores");
   expect(classifyExternalDay("No participé en ENAC",none).status).not.toBe("evento");
   expect(classifyExternalDay("Cita médica",none)).toMatchObject({status:"falta",reasonCode:"1"});
   expect(classifyExternalDay("Participé en concurso de conocimientos fase local",hours)).toMatchObject({status:"evento",reasonCode:"63",eventPhase:"local"});
   expect(classifyExternalDay("20/11/2026",none).status).toBe("");
   expect(classifyExternalDay("Día festivo de la empresa",none).status).toBe("sin_labores");
   expect(classifyExternalDay("No se realizaron actividades en el laboratorio",hours).status).toBe("");
 });
 it("mantiene el motivo en el objeto de jornada y no inventa fase",()=>{
   const d=extractExternalFields("24/11/2026\nActividades: No asistí por cita médica").days[0];
   expect(d).toMatchObject({status:"falta",reasonCode:"1",hours:""});
   const ev=extractExternalFields("24/11/2026\n09:00-15:00\nActividades: Participé en el Concurso Nacional de Prototipos").days[0];
   expect(ev).toMatchObject({status:"evento",reasonCode:"2",eventPhase:"no_aplica",needsReview:true});
   expect(externalDaysToStatistics([ev,ev,ev,ev])).toBeNull();
 });
});

it("distingue cierres vacacionales de actividades de recursos humanos",()=>{
  expect(classifyExternalDay("La empresa salió de vacaciones",{hours:""})).toMatchObject({status:"sin_labores",reasonCode:"17"});
  expect(classifyExternalDay("La empresa no salió de vacaciones",{hours:""}).status).not.toBe("sin_labores");
  expect(classifyExternalDay("Organización de constancias de vacaciones del personal",{hours:5},"Organización de constancias de vacaciones del personal").status).toBe("laboral");
});
