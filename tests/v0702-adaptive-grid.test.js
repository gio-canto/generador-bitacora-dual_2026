import {describe,it,expect} from "vitest";
import {detectAdaptiveGridFromGray,adaptiveCellQuad} from "../src/services/external-adaptive-grid.js";
import {spatialDate,spatialHours} from "../src/services/external-adaptive-ocr.js";
import {extractExternalFields,timesFromExternal} from "../src/services/external-bitacora.js";
function grid(ruled){
 const w=800,h=600,gray=new Uint8Array(w*h).fill(230),columns=ruled?[45,105,380,480,755]:[55,240,465,550,755];
 const rows=ruled?Array.from({length:25},(_,i)=>180+i*14):[182,205,265,325,385,445];
 const top=rows[0],bottom=rows.at(-1);
 const plot=(x,y)=>{if(x>=0&&x<w&&y>=0&&y<h)gray[y*w+x]=35;};
 for(const c of columns)for(let y=top;y<=bottom;y++)for(let a=-1;a<=1;a++)plot(Math.round(c+.02*(y-h*.5))+a,y);
 for(const row of rows)for(let x=columns[0];x<=columns.at(-1);x++)for(let a=-1;a<=1;a++)plot(x,Math.round(row-.02*(x-columns[0]))+a);
 return {gray,w,h};
}
describe("0.70.2 · geometría adaptativa",()=>{
 it("admite columnas anchas, inclinación y cuatro jornadas impresas",()=>{
   const {gray,w,h}=grid(false),g=detectAdaptiveGridFromGray(gray,w,h);
   expect(g?.format).toBe("printed");expect(g?.columns).toHaveLength(5);expect(g?.lines).toHaveLength(5);
   expect(adaptiveCellQuad({...g,sx:1,sy:1},2,0)).toHaveLength(4);
 });
 it("admite tablas con muchos renglones sin tratarlos como días",()=>{
   const {gray,w,h}=grid(true),g=detectAdaptiveGridFromGray(gray,w,h);
   expect(g?.format).toBe("ruled");expect(g?.lines.length).toBeGreaterThan(12);
 });
 it("no interpreta una imagen vacía como tabla",()=>expect(detectAdaptiveGridFromGray(new Uint8Array(800*600).fill(255),800,600)).toBeNull());
 it("normaliza fechas y conserva las que no tienen año",()=>{
   expect(spatialDate("martes, 24 de noviembre de 2026")).toBe("2026-11-24");
   expect(spatialDate("24112026")).toBe("2026-11-24");
   expect(spatialDate("24/11")).toBe("24/11");
   expect(spatialDate("miércoles, 25 de i noviembre de 2026")).toBe("2026-11-25");
   expect(spatialDate("17 de agostode2026")).toBe("2026-08-17");
 });
 it("recupera horarios impresos y secuencias partidas sin sumar descansos",()=>{
   expect(timesFromExternal(spatialHours("9:00AM-2:30PM")).hours).toBe("5.5");
   expect(timesFromExternal(spatialHours("9:00-10:40\n10:40-12:30\n1:00-2:00")).hours).toBe("4.5");
   expect(timesFromExternal(spatialHours("10 a 3")).hours).toBe("5");
   expect(spatialHours("70:00AM-03:00PM")).toBe("");
   expect(timesFromExternal(spatialHours("| 10:00AM-03:00PM |")).hours).toBe("5");
   expect(timesFromExternal(spatialHours("BE 10:00AM-03:00PM |")).hours).toBe("5");
 });
 it("no confunde la empresa con el nombre",()=>{
   const f=extractExternalFields("NOMBRE DE LA EMPRESA: Empresa de prueba");
   expect(f.name).toBe("");expect(f.company).toBe("Empresa de prueba");
   expect(extractExternalFields("NOMBREDELALUMNO: Persona de prueba\nNOMBREDELA EMPRESA: Empresa de prueba").name).toBe("Persona de prueba");
 });
});
