import {describe,it,expect,vi,afterEach} from "vitest";
import {render,screen,fireEvent,cleanup} from "@testing-library/react";
import {fillWeeklyAbsences,weeklyAbsenceDays} from "../src/services/weekly-absence.js";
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
