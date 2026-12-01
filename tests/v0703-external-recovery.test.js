import {describe,it,expect,vi} from "vitest";
import {recoverPrintedDates,spatialHours} from "../src/services/external-adaptive-ocr.js";
import {compactOcrBlocks} from "../src/services/external-ocr.js";
import {timesFromExternal} from "../src/services/external-bitacora.js";
import {buildExternalDebugDocument} from "../src/services/external-debug.js";
const weeks=[{id:"w",startDate:"2026-11-24",endDate:"2026-11-27"}];
const rows=raw=>[{row:0,end:1,date:"",rawDates:[raw]},{row:1,end:2,date:"2026-11-25"},{row:2,end:3,date:"2026-11-26"},{row:3,end:4,date:"2026-11-27"}];
describe("0.70.3",()=>{
 it("recovers a damaged printed date using its row and independent neighboring dates",()=>{
   const log=vi.fn(),source=rows("241/2026"),result=recoverPrintedDates(source,weeks,log);
   expect(result[0]).toMatchObject({date:"2026-11-24",requiresReview:true});
   expect(source[0].date).toBe("");
   expect(log).toHaveBeenCalledWith("adaptive.date_recovered",expect.objectContaining({row:0,date:"2026-11-24",evidence:["241/2026"]}));
   expect(timesFromExternal(spatialHours("10:00AM-03:00PM")).hours).toBe("5");
 });
 it("does not invent a blank date or change an incompatible valid date",()=>{
   expect(recoverPrintedDates(rows(""),weeks)[0].date).toBe("");
   expect(recoverPrintedDates(rows("98/2026"),weeks)[0].date).toBe("");
   const bad=rows("241/2026");bad[3].date="2026-12-04";
   expect(recoverPrintedDates(bad,weeks)[0].date).toBe("");
   const conflicting=rows("241/2026");conflicting[0].rawDates.push("24/12/2026");
   expect(recoverPrintedDates(conflicting,weeks)[0].date).toBe("");
 });
 it("supports a week not yet in the catalog when three dates independently agree",()=>{
   expect(recoverPrintedDates(rows("241/2026"))[0].date).toBe("2026-11-24");
   const partial=rows("241/2026");partial[3].date="";
   expect(recoverPrintedDates(partial)[0].date).toBe("");
 });
 it("keeps OCR coordinates and choices without duplicated page content",()=>{
   const box={x0:1,y0:2,x1:20,y1:30},word={text:"24",confidence:84,bbox:box,symbols:[{text:"2",bbox:box,confidence:90,choices:[{text:"2",confidence:90}]}]};
   const page={text:"duplicated page",hocr:"duplicate",tsv:"duplicate"};
   const input=[{text:"24",page,paragraphs:[{page,lines:[{page,words:[{...word,page}]}]}]}];
   const result=compactOcrBlocks(input),out=result[0].paragraphs[0].lines[0].words[0];
   expect(out).toEqual(word);expect(JSON.stringify(result)).not.toContain("duplicated page");
   expect(input[0].page).toBe(page);
 });
 it("blocks incomplete delivery simulations",()=>{
   const item={key:"d",state:"ready",filename:"test.jpg",form:{studentId:"s",weekId:"w",name:"Alumno de prueba",company:"Empresa",days:[{date:"",status:"",detected:false,hours:""}]}};
   const result=buildExternalDebugDocument(item,[{id:"s",name:"Alumno de prueba"}],weeks);
   expect(result.decisions.at(-1)).toMatchObject({wouldExecute:false,blockers:expect.arrayContaining(["INCOMPLETE_JOURNALS"])});
 });
});
