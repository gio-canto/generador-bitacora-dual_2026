import {describe,it,expect} from "vitest";
import {render,screen,fireEvent,cleanup} from "@testing-library/react";
import ExternalOriginalViewer from "../src/components/ExternalOriginalViewer.jsx";
import {reviewIssues,reviewHours} from "../src/services/external-guided-review.js";
describe("Revisión guiada",()=>{
 it("prioriza las jornadas incompletas",()=>{
   const form={name:"Alumno",studentId:"a",company:"Empresa",weekId:"w",days:[{date:"2026-11-24",status:"laboral",start:"09:00",end:"14:00",hours:"5",activity:"Inventario"},{},{date:"2026-11-26",status:"sin_labores"},{date:"2026-11-27",status:"evento"}]};
   const issues=reviewIssues(form,{startDate:"2026-11-24"});
   expect(issues.some(i=>i.day===0)).toBe(false);
   expect(issues.some(i=>i.day===1&&i.label==="Estado sin clasificar")).toBe(true);
   expect(issues.some(i=>i.day===3&&i.label==="Horario incompleto")).toBe(true);
   expect(reviewHours(form)).toBe(5);
 });
 it("amplía y gira la fotografía",()=>{
   render(<ExternalOriginalViewer item={{kind:"image",filename:"ejemplo.jpg",url:"blob:ejemplo"}}/>);
   fireEvent.click(screen.getByRole("button",{name:"Ampliar imagen"}));
   expect(screen.getByText("150%")).toBeTruthy();
   fireEvent.click(screen.getByRole("button",{name:"Girar"}));
   expect(screen.getByRole("img").style.transform).toContain("90deg");
   fireEvent.click(screen.getByRole("button",{name:"Ajustar"}));
   expect(screen.getByText("100%")).toBeTruthy();
   cleanup();
 });
});
