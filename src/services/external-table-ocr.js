import {adaptiveExternalTableText,spatialHours} from "./external-adaptive-ocr.js";
import {extractExternalFields,dateFromExternal,timesFromExternal,DATE_GLOBAL,classifyExternalDay} from "./external-bitacora.js";
import {detectFourDayTable,tableCellRect,textFromTableCell,makeExternalTableTranscript} from "./external-table-layout.js";

/** Las coordenadas de las celdas están en píxeles de canvas, nunca en puntos PDF. */
function canvasCrop(canvas,rect,scale=3){
 if(!rect)return null;
 const crop=document.createElement("canvas");
 crop.width=Math.max(1,Math.round(rect.width*scale));
 crop.height=Math.max(1,Math.round(rect.height*scale));
 const ctx=crop.getContext("2d");
 if(!ctx)return null;
 ctx.imageSmoothingEnabled=true;
 ctx.drawImage(canvas,rect.left,rect.top,rect.width,rect.height,0,0,crop.width,crop.height);
 return crop;
}
function parsedDate(text){
 const source=String(text||"").replace(/\b[Oo](?=\d)/g,"0").replace(/(?<=\d)[Il](?=\d)/g,"1");
 const dates=[...source.matchAll(DATE_GLOBAL)].map(match=>dateFromExternal(match[0])).filter(Boolean);
 return dates.length===1?dates[0]:"";
}
async function readCell(worker,canvas,rect,kind,trace=()=>{}){
 const crop=canvasCrop(canvas,rect);
 if(!crop)return "";
 let configured=false;
 try{
   if(typeof worker.setParameters==="function"){
     await worker.setParameters({
       tessedit_char_whitelist:kind==="hours"?"0123456789aApPmM:.,- /":kind==="text"?"":"0123456789/-.",
       tessedit_pageseg_mode:"6",
     });
     configured=true;
   }
   const result=await worker.recognize(crop);
   trace("table.cell_ocr",{kind,rect,text:result?.data?.text||"",confidence:result?.data?.confidence??null});
   return String(result?.data?.text||"").trim();
 }finally{
   crop.width=1;crop.height=1;
   if(configured)await worker.setParameters({
     tessedit_char_whitelist:"",tessedit_pageseg_mode:"3",
   });
 }
}
function validTimeCell(value){
 return /sin labores|suspensi[oó]n de labores|no hubo labores/i.test(value)||
   Boolean(timesFromExternal(value).hours);
}
/** Lee fecha, actividades, horas y área en el orden real de las cuatro celdas. */
export async function spatialExternalTableText(worker,canvas,recognized,{onProgress=()=>{},signal,trace=()=>{},weeks=[],students=[]}={}){
 const fallback=async()=>{
   try{return await adaptiveExternalTableText(worker,canvas,recognized,{onProgress,signal,trace,weeks,students});}
   catch(error){if(signal?.aborted)throw error;trace("adaptive.error",{message:String(error?.message||error)});return null;}
 };
 const grid=detectFourDayTable(canvas);
 trace("table.grid",{grid,width:canvas.width,height:canvas.height});
 if(!grid)return fallback();
 const raw=String(recognized?.data?.text||"");
 const full=extractExternalFields(raw);
 const blocks=recognized?.data?.blocks;
 const rows=[];
 for(let row=0;row<4;row++){
   if(signal?.aborted)throw new Error("Lectura cancelada.");
   onProgress({stage:"table",row:row+1,rows:4});
   let date=textFromTableCell(blocks,grid,0,row);
   const rawTime=textFromTableCell(blocks,grid,2,row);
   let time=spatialHours(rawTime)||rawTime;
   let activity=textFromTableCell(blocks,grid,1,row);
   const area=textFromTableCell(blocks,grid,3,row);
   const original={date,time,activity,area};
   const cellTrace=(stage,details)=>trace(stage,{row,...details});
   if(!parsedDate(date)){
     try{
       const corrected=await readCell(worker,canvas,tableCellRect(grid,0,row),"date",cellTrace);
       if(parsedDate(corrected))date=corrected;
     }catch(error){cellTrace("table.cell_error",{message:String(error?.message||error)});if(signal?.aborted)throw error;}
   }
   if(!validTimeCell(time)){
     try{
       const corrected=await readCell(worker,canvas,tableCellRect(grid,2,row),"hours",cellTrace);
       if(validTimeCell(spatialHours(corrected)||corrected)||timesFromExternal(corrected).start)time=spatialHours(corrected)||corrected;
     }catch(error){cellTrace("table.cell_error",{message:String(error?.message||error)});if(signal?.aborted)throw error;}
   }
   if(!timesFromExternal(time).hours){
     try{const note=await readCell(worker,canvas,tableCellRect(grid,2,row),"text",cellTrace);if(["falta","sin_labores","inhabil","evento"].includes(classifyExternalDay(note,{hours:""},note).status))activity=[activity,note].filter(Boolean).join("\n");}catch(error){if(signal?.aborted)throw error;cellTrace("table.cell_error",{message:String(error?.message||error)});}
   }
   rows.push({date:parsedDate(date),time,activity,area});
   cellTrace("table.row",{original,selected:{date,time,activity,area},parsed:rows.at(-1),cells:[0,1,2,3].map(c=>tableCellRect(grid,c,row))});
 }
 if(rows.filter(r=>r.date).length<3){trace("table.rejected",{reason:"insufficient_dates",rows});return fallback();}
 const structured=makeExternalTableTranscript({
   name:full.name,company:full.company,
   weekLabel:(raw.match(/\bsemana\s+\d{1,2}\b/i)||[])[0]||"",
   rows,
 });
 const parsed=extractExternalFields(structured);
 if(parsed.recognized<3){trace("table.rejected",{reason:"insufficient_days",structured});return fallback();}
 const oldHours=full.days.filter(d=>d.hours).length;
 const newHours=parsed.days.filter(d=>d.hours).length;
 trace("table.selection",{structured,oldHours,newHours,accepted:newHours>=oldHours});
 return newHours>=oldHours?structured:fallback();
}
