import {describe,it,expect,vi,afterEach} from "vitest";
import {render,screen,fireEvent,cleanup} from "@testing-library/react";
import {fillWeeklyAbsences,weeklyAbsenceDays,fillWeeklyJourneys,weeklyJourneyDays} from "../src/services/weekly-absence.js";
import {buildManualStatistics} from "../src/services/manual-statistics.js";
import ManualDeliveryDialog from "../src/components/ManualDeliveryDialog.jsx";
afterEach(cleanup);
const entries=[24,25,26,27].map(day=>({date:"2026-11-"+day,status:"laboral",start:"09:00",end:"15:00",area:"Archivo",activity:"Actividad previa",eventId:"festival"}));
describe("Captura de falta semanal",()=>{
 it("rellena cuatro fechas y conserva el motivo sin horas ni evento",()=>{
   const result=fillWeeklyAbsences(entries,"illness");
   expect(result.map(d=>d.date)).toEqual(entries.map(d=>d.date));
   expect(result.every(d=>d.status==="falta"&&d.reasonId==="illness"&&!d.start&&!d.end&&!d.area&&!d.eventId&&d.activity)).toBe(true);
   expect(entries[0].status).toBe("laboral");
 });
 it("acepta motivos personalizados y rechaza semanas incompletas",()=>{
   expect(fillWeeklyAbsences(entries,"other","No pude asistir por motivos personales.")[0].activity).toContain("motivos personales");
   expect(()=>fillWeeklyAbsences(entries.slice(1),"illness")).toThrow();
   expect(()=>fillWeeklyAbsences(entries,"other","")).toThrow();
 });
 it("registra cuatro faltas sin horas y sin cambiar la entrega",()=>{
   expect(buildManualStatistics(weeklyAbsenceDays("3")).entries.every(d=>d.status==="falta"&&d.minutes===0&&d.reasonCode===3)).toBe(true);
   const save=vi.fn();
   render(<ManualDeliveryDialog student={{name:"Alumno",specialty:"Programación"}} school="CBTis No. 134" week={{label:"Semana"}} initialStatus="no_entregado" onCancel={vi.fn()} onSave={save}/>);
   fireEvent.click(screen.getByLabelText("Faltó toda la semana"));
   fireEvent.change(screen.getByLabelText("¿Por qué faltó?"),{target:{value:"3"}});
   fireEvent.click(screen.getByRole("button",{name:"Aplicar a los cuatro días"}));
   expect(screen.getByLabelText("Martes · jornada").value).toBe("falta");
   expect(screen.getByLabelText("Viernes · motivo").value).toBe("3");
   fireEvent.click(screen.getByRole("button",{name:"Guardar registro"}));
   expect(save.mock.calls[0][0]).toMatchObject({status:"no_entregado",statistics:{entries:expect.arrayContaining([expect.objectContaining({status:"falta",minutes:0,reasonCode:3})])}});
 });
});

describe("Captura semanal sin labores",()=>{
 it("conserva las fechas y usa el motivo correcto sin horas ni eventos",()=>{
   const result=fillWeeklyJourneys(entries,"sin_labores","collective_vacation");
   expect(result.map(d=>d.date)).toEqual(entries.map(d=>d.date));
   expect(result.every(d=>d.status==="sin_labores"&&d.reasonId==="collective_vacation"&&!d.start&&!d.end&&!d.area&&!d.eventId&&d.activity.includes("periodo vacacional"))).toBe(true);
   expect(()=>fillWeeklyJourneys(entries,"sin_labores","illness")).toThrow();
   expect(()=>fillWeeklyJourneys(entries,"falta","collective_vacation")).toThrow();
   expect(fillWeeklyJourneys(entries,"sin_labores","other","La empresa suspendió sus actividades por inventario.")[0].status).toBe("sin_labores");
   expect(buildManualStatistics(weeklyJourneyDays("sin_labores",17)).entries).toEqual(Array(4).fill({status:"sin_labores",minutes:0,reasonCode:17,reasonId:"collective_vacation"}));
 });
 it("separa los catálogos, reinicia el motivo y conserva el estado de entrega",()=>{
   const save=vi.fn();
   render(<ManualDeliveryDialog student={{name:"Alumno",specialty:"Programación"}} school="CBTis No. 134" week={{label:"Semana"}} initialStatus="no_entregado" onCancel={vi.fn()} onSave={save}/>);
   fireEvent.click(screen.getByRole("button",{name:"Faltó toda la semana"}));
   fireEvent.change(screen.getByLabelText("¿Por qué faltó?"),{target:{value:"3"}});
   fireEvent.click(screen.getByRole("button",{name:"No laboró toda la semana"}));
   const reason=screen.getByLabelText("¿Por qué no hubo labores?");
   expect(reason.value).toBe("");
   expect(screen.getByRole("button",{name:"Aplicar a los cuatro días"}).disabled).toBe(true);
   expect([...reason.options].find(option=>option.value==="17").textContent).toContain("Vacaciones de la empresa");
   fireEvent.change(reason,{target:{value:"17"}});
   fireEvent.click(screen.getByRole("button",{name:"Aplicar a los cuatro días"}));
   for(const day of ["Martes","Miércoles","Jueves","Viernes"]){
     expect(screen.getByLabelText(day+" · jornada").value).toBe("sin_labores");
     expect(screen.getByLabelText(day+" · motivo").value).toBe("17");
   }
   fireEvent.click(screen.getByRole("button",{name:"Guardar registro"}));
   expect(save.mock.calls[0][0]).toMatchObject({status:"no_entregado",statistics:{entries:Array(4).fill({status:"sin_labores",minutes:0,reasonCode:17,reasonId:"collective_vacation"})}});
 });
});
