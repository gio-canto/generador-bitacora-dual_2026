import {describe,it,expect} from "vitest";
import {absenceDecision,absencePriority,groupAbsences,pendingAbsenceReviews,decideAbsenceReview,generalizedAbsences,normalizeAbsenceReview} from "../src/services/absence-justifications.js";
import {sanitizeDeliveryState} from "../src/services/delivery-registry.js";
import {buildStudentDossier} from "../src/services/student-dossier.js";
import {calculateDualScore} from "../src/services/dual-score.js";
const day=(reasonCode)=>({status:"falta",minutes:0,reasonCode});
const state=()=>({students:[{id:"a",name:"Alumno",company:"Empresa",specialty:"Programación"}],weeks:[{id:"w",label:"Semana",startDate:"2026-11-24",endDate:"2026-11-27",dueAt:"2026-11-28T00:00:00Z",deliveries:{a:{status:"entregado",source:"manual",registeredAt:"2026-11-27T00:00:00Z",statistics:{version:5,entries:[day(3),day(3),day(18),{status:"laboral",minutes:300,reasonCode:0}]}}}}]});
describe("Revisión de justificaciones",()=>{
 it("todas las faltas antiguas y nuevas son pendientes, incluso enfermedad",()=>{
  expect(absencePriority(3)).toBe("alta");
  expect(absenceDecision(day(3))).toBe("pending");
  expect(normalizeAbsenceReview(day(3)).absenceReview.decision).toBe("pending");
  expect(groupAbsences(state().weeks[0].deliveries.a.statistics)[0].indices).toEqual([0,1]);
  expect(pendingAbsenceReviews(state()).length).toBe(2);
 });
 it("separa comprobante pendiente de decisión y conserva la revisión en respaldo",()=>{
  const s=decideAbsenceReview(state(),{weekId:"w",studentId:"a",indices:[0,1],review:{decision:"justified",document:"pending"}});
  expect(generalizedAbsences(s)).toEqual({total:3,justified:2,unjustified:0,pending:1,documentsPending:2});
  const next=decideAbsenceReview(s,{weekId:"w",studentId:"a",indices:[0,1],review:{decision:"justified",document:"medical_certificate",folio:"A"}});
  expect(pendingAbsenceReviews(next)).toHaveLength(1);
  const restored=sanitizeDeliveryState(JSON.parse(JSON.stringify(next)));
  expect(restored.weeks[0].deliveries.a.statistics.entries[0].absenceReview).toMatchObject({decision:"justified",document:"medical_certificate",folio:"A",history:[expect.objectContaining({decision:"justified",document:"pending"})]});
 });
 it("solo las no justificadas son incidencias y el score no cambia",()=>{
  const s=state(),next=decideAbsenceReview(s,{weekId:"w",studentId:"a",indices:[2],review:{decision:"unjustified"}});
  const asOf=new Date("2026-12-01T12:00:00Z");
  const a=buildStudentDossier(s,"a",{asOf}),b=buildStudentDossier(next,"a",{asOf});
  expect(a.absences).toBe(0);expect(b.absences).toBe(1);
  expect(a.totalHours).toBe(b.totalHours);
  expect(calculateDualScore(a).value).toBe(calculateDualScore(b).value);
 });
});
