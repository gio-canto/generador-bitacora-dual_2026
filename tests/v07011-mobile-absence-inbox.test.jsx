import {afterEach,describe,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {useState} from "react";
import MobileAbsenceInbox from "../src/components/MobileAbsenceInbox.jsx";
import {decideAbsenceReview,pendingAbsenceReviews} from "../src/services/absence-justifications.js";
afterEach(cleanup);
const absence=reasonCode=>({status:"falta",minutes:0,reasonCode});
const state=()=>({students:[{id:"a",name:"Alumna A"},{id:"b",name:"Alumno B"}],weeks:[{id:"w",label:"Semana 14",deliveries:{a:{status:"entregado",statistics:{entries:[absence(18),absence(18)]}},b:{status:"entregado",statistics:{entries:[absence(3)]}}}}]});
function Fixture({saved=vi.fn(),onClose=vi.fn()}){
 const [value,setValue]=useState(state);
 return <MobileAbsenceInbox groups={pendingAbsenceReviews(value)} onClose={onClose} onSave={(group,result)=>{saved(group,result);setValue(current=>decideAbsenceReview(current,{...group,...result}));}}/>;
}
describe("Bandeja de faltas móvil",()=>{
 it("prioriza faltas de alta prioridad, muestra un solo caso y no presupone decisión",()=>{
  render(<Fixture/>);
  expect(screen.getByRole("heading",{name:"Alumno B"})).toBeTruthy();
  expect(screen.queryByRole("heading",{name:"Alumna A"})).toBeNull();
  expect(screen.getByRole("button",{name:/Guardar y continuar/}).disabled).toBe(true);
  expect(screen.queryByLabelText("Comprobante")).toBeNull();
  expect(screen.queryByLabelText("Observaciones (opcional)")).toBeNull();
 });
 it("guarda una falta justificada con comprobante pendiente, sigue al próximo caso y conserva pendientes",()=>{
  const saved=vi.fn();render(<Fixture saved={saved}/>);
  fireEvent.click(screen.getByRole("button",{name:"Justificada"}));
  expect(screen.getByLabelText("Comprobante").value).toBe("pending");
  fireEvent.click(screen.getByRole("button",{name:/Guardar y continuar/}));
  expect(saved.mock.calls[0][1]).toMatchObject({indices:[0],review:{decision:"justified",document:"pending"}});
  expect(screen.getByRole("heading",{name:"Alumna A"})).toBeTruthy();
  expect(screen.getByText("3 pendientes")).toBeTruthy();
  fireEvent.click(screen.getByRole("button",{name:/Revisar después/}));
  expect(saved).toHaveBeenCalledTimes(1);
  expect(screen.getByText("1 jornada guardada · 2 aplazadas.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button",{name:"Volver a pendientes"}));
  expect(screen.getByRole("heading",{name:"Alumno B"})).toBeTruthy();
  expect(screen.getByText("Comprobante pendiente")).toBeTruthy();
 });
 it("permite seleccionar días y guardar un rechazo sin modificar las jornadas desmarcadas",()=>{
  const saved=vi.fn();render(<Fixture saved={saved}/>);
  fireEvent.click(screen.getByRole("button",{name:"Caso siguiente"}));
  fireEvent.click(screen.getByRole("button",{name:"Martes"}));
  fireEvent.click(screen.getByRole("button",{name:/No justificada/}));
  fireEvent.click(screen.getByRole("button",{name:/Agregar observaciones/}));
  fireEvent.change(screen.getByLabelText("Observaciones (opcional)"),{target:{value:"Revisado"}});
  fireEvent.click(screen.getByRole("button",{name:/Guardar y continuar/}));
  expect(saved.mock.calls[0][1]).toMatchObject({indices:[1],review:{decision:"unjustified",notes:"Revisado"}});
  expect(screen.getByRole("heading",{name:"Alumna A"})).toBeTruthy();
  expect(screen.queryByRole("button",{name:"Miércoles"})).toBeNull();
  expect(screen.getByRole("button",{name:"Martes"}).getAttribute("aria-pressed")).toBe("true");
 });
 it("cierra sin guardar al presionar Escape",()=>{
  const close=vi.fn(),saved=vi.fn();render(<Fixture onClose={close} saved={saved}/>);
  fireEvent.keyDown(window,{key:"Escape"});expect(close).toHaveBeenCalledTimes(1);expect(saved).not.toHaveBeenCalled();
 });
});
