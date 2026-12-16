import {resolveRuledAnchors,boundRuledAnchors} from "./external-ruled-evidence.js";
import {dateFromExternal,DATE_GLOBAL,extractExternalFields,analyzeExternalDocument,timesFromExternal,suggestExternalStudent,suggestExternalCompany,resolveExternalCompany,externalKey,classifyExternalDay} from "./external-bitacora.js";
import {detectAdaptiveExternalGrid,adaptiveCellQuad,adaptiveCellWords,rectifyAdaptiveCell,adaptiveCellHasInk} from "./external-adaptive-grid.js";
import {makeExternalTableTranscript} from "./external-table-layout.js";
import {externalTranscriptQuality} from "./external-merge.js";
export function spatialDate(value){
 const cleaned=String(value||"").trim().replace(/(?<=\d)[Il|](?=\d)/g,"1").replace(/(?<=\d)[Oo](?=\d)/g,"0").replace(/\s*([/.-])\s*/g,"$1").replace(/\b(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s*de\s*(?=\d)/gi,"$1 de ");
 const candidates=[...new Set([...cleaned.matchAll(DATE_GLOBAL)].map(x=>dateFromExternal(x[0])).filter(Boolean))];
 if(candidates.length===1)return candidates[0];
 if(candidates.length>1)return "";
 // Date-column OCR often inserts a single stray letter between the printed words.
 const long=cleaned.match(/\b(\d{1,2})(?:\s+[a-z]\b)?\s+de\s+(?:[a-z]\s+)?(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s+de\s+(\d{2}|20\d{2})\b/i);
 if(long)return dateFromExternal(long[1]+" de "+long[2]+" de "+long[3]);
 const compact=cleaned.replace(/\s/g,"").match(/^(\d{2})(\d{2})(20\d{2}|\d{2})$/);
 if(compact)return dateFromExternal(compact[1]+"/"+compact[2]+"/"+compact[3]);
 const abbreviated=cleaned.match(/^(ene|feb|mar|abr|may|jun|jul|ago|sep|sept|oct|nov|dic)[-/.](\d{1,2})$/i);
 if(abbreviated){const date=dateFromExternal(abbreviated[0],2000);if(date)return Number(date.slice(8))+"/"+Number(date.slice(5,7));}
 const short=cleaned.match(/^\D*(\d{1,2})[/.-](\d{1,2})\D*$/);
 if(short&&+short[1]>=1&&+short[1]<=31&&+short[2]>=1&&+short[2]<=12)return short[1]+"/"+short[2];
 return "";
}
const fmt=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
const timeToken="\\d{1,2}(?::\\d{2})?\\s*(?:[ap]\\s*\\.?\\s*m\\.?)?";
function variants(raw){
 const m=String(raw).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([ap])?\s*\.?\s*m?\.?$/i);
 if(!m)return [];
 const h=+m[1],min=+(m[2]||0),mer=(m[3]||"").toLowerCase();
 if(h>23||min>59||(mer&&(h<1||h>12)))return [];
 if(mer)return [((h%12)+(mer==="p"?12:0))*60+min];
 if(h>12||h===0)return [h*60+min];
 return h===12?[min,720+min]:[h*60+min,(h+12)*60+min];
}
export function spatialHours(value){
 const original=String(value||"").trim();
 if(!original)return "";
 if(/sin labores|suspensi[oó]n de labores|no hubo labores|d[ií]a inh[aá]bil|inasistencia/i.test(original))return original;
 const entry=[...original.matchAll(/\b(?:entrada|ingreso|inicio)\s*[:\-]?\s*\d{1,2}(?::\d{2})?\s*(?:[ap]\.?\s*m\.?)?/gi)];
 const exit=[...original.matchAll(/\b(?:salida|egreso|fin)\s*[:\-]?\s*\d{1,2}(?::\d{2})?\s*(?:[ap]\.?\s*m\.?)?/gi)];
 if(entry.length||exit.length){
   if(entry.length!==1||exit.length!==1)return "";
   const pair=timesFromExternal(entry[0][0]+"\n"+exit[0][0]);
   return pair.hours&&!pair.ambiguous?pair.start+"-"+pair.end:"";
 }
 const clean=original.replace(/(\d)\.(\d{2})/g,"$1:$2").replace(/[\u2013\u2014]/g,"-").replace(/(\d)\s*([ap])\s*\.?\s*m\.?/gi,"$1$2m");
 const rx=new RegExp("^("+timeToken+")\\s*(?:-|\\ba\\b|\\bal\\b)\\s*("+timeToken+")$","i");
 // Ignore surrounding nonnumeric OCR debris only if a complete range is isolated;
 // never match a substring of an invalid numeric hour.
 const isolated=new RegExp("(?<!\\d)("+timeToken+")\\s*(?:-|\\ba\\b|\\bal\\b)\\s*("+timeToken+")(?!\\d)","i");
 const lines=clean.split(/\n/).map(s=>{
   const line=s.trim();
   if(rx.test(line))return line;
   const m=line.match(isolated);
   if(m&&!/\d/.test(line.slice(0,m.index)+line.slice(m.index+m[0].length)))return m[0].trim();
   return line.replace(/^[|:;,\s]+|[|:;,\s]+$/g,"");
 }).filter(s=>s&&/\d/.test(s));
 let pairs=lines.map(s=>s.match(rx)).filter(Boolean).map(m=>[m[1],m[2]]);
 if(pairs.length!==lines.length){
   if(lines.length===2&&lines.every(s=>new RegExp("^"+timeToken+"$","i").test(s)))pairs=[lines];
   else return "";
 }
 if(!pairs.length||pairs.length>8||pairs.some(p=>p.some(t=>!variants(t).length)))return "";
 const normalized=lines.join("\n");
 const direct=timesFromExternal(normalized);
 if(direct.hours&&!direct.ambiguous&&pairs.length===direct.blocks.length)return normalized;
 let paths=[[]];
 for(const [a,b] of pairs){
   const options=[];for(const start of variants(a))for(const end of variants(b))if(end>start&&end-start<=720)options.push({start,end});
   paths=paths.flatMap(path=>options.filter(o=>!path.length||o.start>=path.at(-1).end).map(o=>[...path,o]));
   if(paths.length>128)return "";
 }
 paths=paths.filter(p=>p.length&&p.at(-1).end-p[0].start<=720);
 if(paths.length!==1)return "";
 return paths[0].map(p=>fmt(p.start)+"-"+fmt(p.end)).join("\n");
}
// Handwritten dates usually occupy only a thin band of a tall printed cell.
// Crop remaining ink with generous white padding before single-line OCR.
export function focusDateInk(canvas){
 const {width:w,height:h}=canvas;
 if(w<20||h<20)return null;
 const source=canvas.getContext("2d",{willReadFrequently:true});
 if(!source)return null;
 const pixels=source.getImageData(0,0,w,h).data;
 const counts=new Uint32Array(h);
 for(let y=0;y<h;y++)for(let x=2;x<w-2;x++)if(pixels[(y*w+x)*4]<145)counts[y]++;
 // Ignore residual horizontal table rules; select the strongest ink band.
 const band=Math.max(16,Math.min(h,Math.round(w*.8)));
 let score=0,best=0,bestY=0;
 const weight=y=>counts[y]>w*.68?0:counts[y];
 for(let y=0;y<h;y++){
   score+=weight(y);if(y>=band)score-=weight(y-band);
   if(score>best){best=score;bestY=Math.max(0,y-band+1);}
 }
 if(best<12)return null;
 const from=Math.max(0,bestY-8),to=Math.min(h,bestY+band+8);
 let x0=w,x1=0,y0=h,y1=0;
 for(let y=from;y<to;y++){
   if(counts[y]>w*.68)continue;
   for(let x=2;x<w-2;x++)if(pixels[(y*w+x)*4]<145){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
 }
 if(x1-x0<8||y1-y0<5)return null;
 const left=Math.max(0,x0-8),top=Math.max(0,y0-8),right=Math.min(w,x1+9),bottom=Math.min(h,y1+9);
 const crop=document.createElement("canvas");crop.width=right-left+32;crop.height=bottom-top+32;
 const ctx=crop.getContext("2d");if(!ctx)return null;
 ctx.fillStyle="#fff";ctx.fillRect(0,0,crop.width,crop.height);
 ctx.drawImage(canvas,left,top,right-left,bottom-top,16,16,right-left,bottom-top);
 return crop;
}
async function cropRead(worker,canvas,quad,kind,trace,signal,stripRules=false){
 if(signal?.aborted)throw Error("Lectura cancelada.");
 if(!quad)return "";
 const crop=rectifyAdaptiveCell(canvas,quad,{scale:kind==="date"?3:2,stripRules,localContrast:kind==="date"});
 if(!crop)return "";
 let focused=null;
 try{
   if(kind==="date")focused=focusDateInk(crop);
   await worker.setParameters?.({tessedit_pageseg_mode:kind==="date"?(focused?"7":"13"):"6",tessedit_char_whitelist:kind==="date"?"0123456789/.-":kind==="hours"?"0123456789aApPmM:.,- /":""});
   const result=await worker.recognize(focused||crop);
   let text=String(result?.data?.text||"").trim();
   if(kind==="date"&&focused&&!spatialDate(text)){
     await worker.setParameters?.({tessedit_pageseg_mode:"13"});
     const retry=await worker.recognize(focused);
     const alternate=String(retry?.data?.text||"").trim();
     trace("adaptive.date_focus_retry",{text,alternate});
     if(spatialDate(alternate)||!text)text=alternate;
   }
   trace("adaptive.cell_ocr",{kind,quad,text,confidence:result?.data?.confidence??null});
   return text;
 }catch(error){trace("adaptive.cell_error",{kind,message:String(error?.message||error),quad});if(signal?.aborted)throw error;return "";}
 finally{if(focused){focused.width=1;focused.height=1;}crop.width=1;crop.height=1;try{await worker.setParameters?.({tessedit_pageseg_mode:"3",tessedit_char_whitelist:""});}catch(error){trace("adaptive.parameter_error",{message:String(error?.message||error)});}}
}
// Multi-line windows retain handwriting that crosses printed rules.
async function readRuledWindows(worker,canvas,grid,column,kind,trace,signal){
 const evidence=[],physical=grid.lines.length-1;
 for(let from=0;from<physical;from+=6){
   if(signal?.aborted)throw Error("Lectura cancelada.");
   const to=Math.min(physical,from+8),quad=adaptiveCellQuad(grid,column,from,to);
   const crop=rectifyAdaptiveCell(canvas,quad,{scale:3,stripRules:true,localContrast:true});
   if(!crop)continue;
   try{
     await worker.setParameters?.({tessedit_pageseg_mode:"11",tessedit_char_whitelist:kind==="date"?"0123456789/.-":kind==="hours"?"0123456789aApPmM:.,- /":""});
     const result=await worker.recognize(crop,{}, {text:true,blocks:true});
     const text=String(result?.data?.text||"").trim(),lines=[];
     const y0=grid.lines[from].y,y1=grid.lines[to].y;
     const visit=v=>{
       if(!v)return;if(Array.isArray(v)){v.forEach(visit);return;}
       if(Array.isArray(v.lines)){for(const line of v.lines){
         if(!line.bbox||!line.text)continue;
         const y=(line.bbox.y0+line.bbox.y1)/2/crop.height;
         const position=y0+(y1-y0)*y;
         let row=from;
         while(row<to-1&&grid.lines[row+1].y<=position)row++;
         lines.push({row,text:String(line.text).trim(),confidence:line.confidence??null,bbox:line.bbox});
       }return;}
       for(const key of ["blocks","paragraphs"])if(Array.isArray(v[key]))visit(v[key]);
     };
     visit(result?.data?.blocks);
     const entry={column,kind,from,to,text,lines,quad,confidence:result?.data?.confidence??null};
     evidence.push(entry);trace("adaptive.ruled_window",entry);
   }catch(error){if(signal?.aborted)throw error;trace("adaptive.window_error",{column,kind,from,to,message:String(error?.message||error)});}
   finally{crop.width=1;crop.height=1;try{await worker.setParameters?.({tessedit_pageseg_mode:"3",tessedit_char_whitelist:""});}catch{}}
   if(to===physical)break;
 }
 return evidence;
}

function dateChoice(values,weeks){
 const dates=[...new Set(values.map(spatialDate).filter(Boolean))];
 const matched=dates.filter(d=>/^\d{4}-/.test(d)&&weeks.some(w=>d>=w.startDate&&d<=w.endDate));
 if(matched.length===1)return matched[0];
 const full=dates.filter(d=>/^\d{4}-/.test(d));
 if(full.length===1)return full[0];
 return dates.length===1?dates[0]:"";
}
// Only geometrically verified printed rows have a fixed weekday position.
function shiftDate(date,offset){
 const d=new Date(date+"T12:00:00Z");
 if(!Number.isFinite(+d))return "";
 d.setUTCDate(d.getUTCDate()+offset);
 return d.toISOString().slice(0,10);
}
function resemblesDate(raw,date){
 const s=String(raw||"").trim().replace(/[Il|]/g,"1").replace(/[Oo]/g,"0");
 if(!/^[\d\s/.\-]+$/.test(s))return false;
 const digits=s.replace(/\D/g,""),[year,month,day]=date.split("-");
 for(const expected of [day+month+year,day+month+year.slice(2)]){
   if(digits===expected)return true;
   if(digits.length===expected.length-1&&[...expected].some((_,i)=>expected.slice(0,i)+expected.slice(i+1)===digits))return true;
 }
 return false;
}
export function recoverPrintedDates(rows,weeks=[],trace=()=>{}){
 if(rows.length!==4||rows.some((r,i)=>r.row!==i))return rows;
 const exact=rows.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&dateFromExternal(r.date)===r.date&&(!weeks.length||weeks.some(w=>r.date>=w.startDate&&r.date<=w.endDate)));
 // Preserve support for a new week when no catalog date has been recognized.
 if(!exact.length&&weeks.length)return recoverPrintedDates(rows,[],trace);
 if(exact.length<2)return rows;
 const starts=[...new Set(exact.map(r=>shiftDate(r.date,-r.row)))];
 if(starts.length!==1||!starts[0]||new Date(starts[0]+"T12:00:00Z").getUTCDay()!==2)return rows;
 const start=starts[0],end=shiftDate(start,3);
 const known=weeks.some(w=>w.startDate===start&&w.endDate===end);
 if(rows.some(r=>/^\d{4}-/.test(r.date)&&r.date!==shiftDate(start,r.row)&&r.date.slice(4)!==shiftDate(start,r.row).slice(4)))return rows;
 if(exact.length<3&&!known)return rows;
 // Never overwrite a valid reading or manufacture a date from an empty cell.
 // A malformed date must have direct numeric evidence compatible with its expected row.
 return rows.map(r=>{
   const expected=shiftDate(start,r.row);
   if(r.date===expected)return r;
   const wrongYear=known&&/^\d{4}-/.test(r.date)&&r.date.slice(4)===expected.slice(4)&&!weeks.some(w=>r.date>=w.startDate&&r.date<=w.endDate);
   const partial=r.date&&r.date===Number(expected.slice(8))+"/"+Number(expected.slice(5,7));
   if(r.date&&!wrongYear&&!partial)return r;
   const evidence=(r.rawDates||[]).filter(raw=>resemblesDate(raw,expected)||wrongYear&&spatialDate(raw)===r.date||partial&&spatialDate(raw)===r.date);
   if(!evidence.length)return r;
   if((r.rawDates||[]).some(raw=>{const date=spatialDate(raw);return date&&date!==expected&&!(wrongYear&&date===r.date)&&!(partial&&date===r.date);}))return r;
   trace("adaptive.date_recovered",{row:r.row,date:expected,evidence,anchorDates:exact.map(x=>x.date),weekConfirmed:known,method:"calendar_and_digit_evidence",requiresReview:true});
   return {...r,date:expected,dateSource:"calendar_and_digit_evidence",requiresReview:true};
 });
}
function chooseHours(values){
 const candidates=values.map(spatialHours).filter(Boolean);
 if(!candidates.length)return "";
 const groups=new Map();
 for(const text of candidates){
   const p=timesFromExternal(text);if(!p.hours||p.ambiguous)continue;
   const key=[p.start,p.end,p.hours].join("|"),old=groups.get(key);
   groups.set(key,{text,count:(old?.count||0)+1});
 }
 const ranked=[...groups.values()].sort((a,b)=>b.count-a.count);
 if(ranked.length)return ranked.length===1||ranked[0].count>ranked[1].count?ranked[0].text:"";
 return candidates.find(t=>/sin labores|suspensi[oó]n|inh[aá]bil|inasistencia/i.test(t))||"";
}
export function headerFields(texts,students){
 const candidates=texts.map(t=>extractExternalFields(t));
 const matched=candidates.map(c=>({c,id:suggestExternalStudent(c,students)})).filter(x=>x.id);
 const ids=[...new Set(matched.map(x=>x.id))];
 const selected=ids.length===1?matched.find(x=>x.id===ids[0]).c:candidates.filter(x=>x.name).sort((a,b)=>Math.min(4,b.name.trim().split(/\s+/).length)-Math.min(4,a.name.trim().split(/\s+/).length)||b.name.length-a.name.length)[0]||{};
 const known=new Set(students.map(s=>externalKey(s.company||"")).filter(Boolean));
 const companies=candidates.filter(c=>c.company).map(c=>resolveExternalCompany(c,students,ids.length===1?ids[0]:""));
 const supported=companies.filter(c=>["exact","alias_or_ocr"].includes(c.method)&&known.has(externalKey(c.company)));
 const catalog=[...new Set(supported.map(c=>c.company))];
 return {name:ids.length===1?(students.find(s=>s.id===ids[0])?.name||selected.name||""):selected.name||"",company:catalog.length===1?supported.find(c=>c.company===catalog[0]).observed:selected.company||candidates.find(x=>x.company)?.company||""};
}
export async function adaptiveExternalTableText(worker,canvas,recognized,{onProgress=()=>{},signal,trace=()=>{},weeks=[],students=[]}={}){
 const grid=detectAdaptiveExternalGrid(canvas,trace);trace("adaptive.grid",{grid});if(!grid)return null;
 const passes=recognized?.passes||[recognized],texts=passes.map(p=>p?.data?.text||"");
 const cell=(c,a,b=a+1)=>adaptiveCellQuad(grid,c,a,b),values=(c,a,b=a+1)=>passes.map(p=>adaptiveCellWords(p?.data?.blocks,cell(c,a,b)));
 const rows=[],physical=grid.lines.length-1;
 const read=(c,a,b,kind,strip=false)=>cropRead(worker,canvas,cell(c,a,b),kind,trace,signal,strip);
 let anchors=[];
 if(grid.format==="printed"){
   for(let row=0;row<4;row++){
     onProgress({stage:"table",row:row+1,rows:4});
     const found=values(0,row),rawDates=[...found];let date=dateChoice(rawDates,weeks);
     if(!date||(weeks.length&&!weeks.some(w=>date>=w.startDate&&date<=w.endDate))){
       const extra=await read(0,row,row+1,"text");rawDates.push(extra);date=dateChoice(rawDates,weeks);
     }
     if(!date||!/^\d{4}-/.test(date)||(weeks.length&&!weeks.some(w=>date>=w.startDate&&date<=w.endDate))){
       const retry=await read(0,row,row+1,"date",true);rawDates.push(retry);date=dateChoice(rawDates,weeks);
     }
     anchors.push({row,date,end:row+1,rawDates,dateSource:date?"ocr":"unresolved"});
   }
   anchors=recoverPrintedDates(anchors,weeks,trace);
   for(const a of anchors)if(!a.date)trace("adaptive.date_missing",{row:a.row,found:a.rawDates});
 }else{
   const observations=[];
   const add=(row,raw)=>{const date=spatialDate(raw);if(date)observations.push({row,raw,date});};
   const windows=await readRuledWindows(worker,canvas,grid,0,"date",trace,signal);
   for(const w of windows)for(const line of w.lines)add(line.row,line.text);
   for(let row=0;row<physical;row++){
     if(signal?.aborted)throw Error("Lectura cancelada.");
     const found=values(0,row);
     for(const raw of found)add(row,raw);
     if(!found.some(raw=>spatialDate(raw))&&adaptiveCellHasInk(canvas,cell(0,row))){
       onProgress({stage:"table",row:row+1,rows:physical});
       const extra=await read(0,row,row+1,"date",true);add(row,extra);
       if(!spatialDate(extra)){const retry=await read(0,row,row+1,"date",false);add(row,retry);trace("adaptive.date_retry",{row,extra,retry});}
     }
   }
   const resolved=resolveRuledAnchors(observations,weeks);
   anchors=boundRuledAnchors(resolved,physical);
   for(const a of anchors.filter(x=>x.requiresReview))trace("adaptive.date_recovered",{row:a.row,date:a.date,evidence:a.rawDates,method:"calendar_partial",requiresReview:true});
   trace("adaptive.ruled_anchors",{observations,resolved,assigned:anchors});
   if(anchors.length<4){
     // Preserve independent evidence for manual review, but never assign ambiguous material to a date.
     onProgress({stage:"table",row:1,rows:2});
     const hours=await readRuledWindows(worker,canvas,grid,2,"hours",trace,signal);
     onProgress({stage:"table",row:2,rows:2});
     const activities=await readRuledWindows(worker,canvas,grid,1,"text",trace,signal);
     trace("adaptive.unassigned_evidence",{dateWindows:windows.map(({from,to,text})=>({from,to,text})),hours:hours.map(({from,to,text,lines})=>({from,to,text,lines})),activities:activities.map(({from,to,text,lines})=>({from,to,text,lines})),assigned:anchors.map(({row,end,date})=>({row,end,date})),reason:"unresolved_date_boundaries"});
   }
 }
 // A partial date without year must be supported by the existing week catalog, not the clock.
 const allDates=anchors.map(a=>a.date).filter(Boolean);
 const supported=weeks.filter(w=>allDates.every(d=>{
   if(/^\d{4}-/.test(d))return d>=w.startDate&&d<=w.endDate;
   const [day,month]=d.split("/").map(Number);
   return Array.from({length:4},(_,i)=>{const t=new Date(w.startDate+"T12:00:00Z");t.setUTCDate(t.getUTCDate()+i);return t;}).some(t=>t.getUTCDate()===day&&t.getUTCMonth()+1===month);
 }));
 if(allDates.length&&supported.length===1)anchors=anchors.map(a=>({...a,date:!a.date||/^\d{4}-/.test(a.date)?a.date:dateFromExternal(a.date,Number(supported[0].startDate.slice(0,4)))}));
 for(const [i,a] of anchors.entries()){
   onProgress({stage:"table",row:i+1,rows:anchors.length});
   const timeValues=values(2,a.row,a.end);let time=chooseHours(timeValues);
   if(grid.format==="ruled"){
     const pieces=[];
     for(let r=a.row;r<a.end;r++){
       if(!adaptiveCellHasInk(canvas,cell(2,r)))continue;
       const raw=await read(2,r,r+1,"hours",true);if(raw)pieces.push(raw);
     }
     if(pieces.length)time=chooseHours([...timeValues,pieces.join("\n")]);
     if(!time){const whole=await read(2,a.row,a.end,"hours",true);time=chooseHours([...timeValues,whole]);}
   }else if(!time){const crop=await read(2,a.row,a.end,"hours");time=chooseHours([...timeValues,crop]);}
   // Numeric whitelists cannot recover notes such as "Falta" or "Sin labores".
   const scheduleNotes=[...timeValues];
   if(!time){const note=await read(2,a.row,a.end,"text",grid.format==="ruled");if(note)scheduleNotes.push(note);}
   let activity=values(1,a.row,a.end).sort((x,y)=>y.length-x.length)[0]||"";
   const extra=await read(1,a.row,a.end,"text",grid.format==="ruled");
   if(extra&&extra.length>=activity.length*.65)activity=extra;
   activity=activity.replace(/(?:^|\s)[|]+(?=\s|$)/g," ").trim();
   const note=scheduleNotes.find(value=>["falta","sin_labores","inhabil","evento"].includes(classifyExternalDay(value,{hours:""},value).status));
   if(note&&!activity.includes(note))activity=[activity,note].filter(Boolean).join("\n");
   let area=values(3,a.row,a.end).sort((x,y)=>y.length-x.length)[0]||"";
   if(!area&&a.date&&Array.from({length:a.end-a.row},(_,i)=>a.row+i).some(r=>adaptiveCellHasInk(canvas,cell(3,r))))area=await read(3,a.row,a.end,"text",grid.format==="ruled");
   rows.push({date:a.date,time,activity,area,dateSource:a.dateSource||"ocr",requiresReview:!!a.requiresReview});
   trace("adaptive.jornada",{anchor:a,timeValues,scheduleNotes,time,activity,area,classification:classifyExternalDay(activity,timesFromExternal(time),activity)});
 }
 const y=Math.max(0,Math.min(grid.header.y*grid.sy,canvas.height*.55)-5);
 const headerQuad=[{x:0,y:canvas.height*.08},{x:canvas.width,y:canvas.height*.08},{x:canvas.width,y},{x:0,y}];
 const header=headerFields(texts,students);
 if(!header.name||!suggestExternalStudent({name:header.name},students)||!["exact","alias_or_ocr"].includes(resolveExternalCompany(header,students).method)){
   const headerText=await cropRead(worker,canvas,headerQuad,"text",trace,signal);Object.assign(header,headerFields([headerText,...texts],students));
 }
 // Four verified physical rows can be reviewed even if the handwritten dates
 // are unreadable. Never fill a date from row position alone.
 const verifiedPrintedRows=grid.format==="printed"&&rows.length===4;
 if(verifiedPrintedRows){
   const knownYears=new Set(weeks.flatMap(w=>[w.startDate?.slice(0,4),w.endDate?.slice(0,4)]).filter(Boolean));
   for(const [i,r] of rows.entries()){
     if(!r.date)continue;
     if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||new Date(r.date+"T12:00:00Z").getUTCDay()!==i+2||(knownYears.size&&!knownYears.has(r.date.slice(0,4)))){
       trace("adaptive.date_requires_review",{row:i,rejectedDate:r.date});
       r.date="";r.requiresReview=true;
     }
   }
 }
 const structured=makeExternalTableTranscript({...header,rows,verifiedPrintedRows});
 const parsed=analyzeExternalDocument(structured,weeks).extracted,baseline=Math.max(0,...texts.map(t=>externalTranscriptQuality(t)));
 const exactDates=[...new Set(rows.filter(r=>r.date&&!r.requiresReview&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)).map(r=>r.date))];
 const geometryPreferred=verifiedPrintedRows&&(exactDates.length>=2&&supported.length===1||rows.filter(r=>r.activity&&r.time).length>=3);
 trace("adaptive.selection",{structured,rows,recognized:parsed.recognized,baseline,quality:externalTranscriptQuality(structured),geometryPreferred});
 // A verified printed grid establishes row associations even with incomplete OCR.
 return parsed.recognized>=1&&(geometryPreferred||externalTranscriptQuality(structured)>=baseline)?structured:null;
}
