import ExternalOriginalViewer from "./ExternalOriginalViewer.jsx";
import {reviewSteps,reviewIssues,reviewHours} from "../services/external-guided-review.js";
import {buildExternalDebugDocument,downloadExternalDebug,fileDebugIdentity,buildExternalDebugReport} from "../services/external-debug.js";
import {useEffect,useRef,useState} from "react";
import {EXTERNAL_MAX_FILES,extractExternalFields,suggestExternalStudent,applyExternalLearning,externalCompanyOptions,suggestExternalCompany,resolveExternalCompany,externalKey,
  externalDaysToStatistics,alignExternalDaysToWeek,analyzeExternalDocument,possibleExternalDuplicate} from "../services/external-bitacora.js";
import {readExternalBitacora,createExternalWorker,externalFileKind} from "../services/external-ocr.js";
import {reasonsForStatus,MANUAL_DAYS} from "../services/manual-statistics.js";
import {eventsForSchool,EVENT_PHASE_LABELS,specialEventByCode} from "../services/special-events.js";
import {trackExternalPromise} from "../services/rare-notification.jsx";
import "../external-bitacora.css";

function statusLabel(value){
 return {laboral:"Con labores",falta:"Falta",sin_labores:"Sin labores",inhabil:"Día inhábil",evento:"Evento especial"}[value]||"Sin clasificar";
}
function duration(start,end){
 if(!/^\d{2}:\d{2}$/.test(start)||!/^\d{2}:\d{2}$/.test(end))return "";
 const a=Number(start.slice(0,2))*60+Number(start.slice(3));
 const b=Number(end.slice(0,2))*60+Number(end.slice(3));
 return b>a?String((b-a)/60):"";
}
export default function ExternalBitacoraDialog({students,weeks,school,loadPdfJs,onClose,learningExamples=[]}){
 const [items,setItems]=useState([]);
 const [selected,setSelected]=useState(0);
 const [busy,setBusy]=useState(false);
 const [desktop,setDesktop]=useState(()=>typeof window!=="undefined"&&
   typeof window.matchMedia==="function"&&window.matchMedia("(min-width: 901px)").matches);
 const [progress,setProgress]=useState("");
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");

 const workerRef=useRef(null),mounted=useRef(true),urls=useRef([]);
 const onCloseRef=useRef(onClose);onCloseRef.current=onClose;
 const busyRef=useRef(busy);busyRef.current=busy;
 const fileRef=useRef(null),photoRef=useRef(null),scrollRef=useRef(null),originalRef=useRef(null),dataRef=useRef(null);
 const item=items[selected]||null;
 const duplicates=items.filter(x=>x!==item&&x.state==="ready"&&possibleExternalDuplicate(item?.form,x.form));
 const events=eventsForSchool(school);
 const companyOptions=externalCompanyOptions(students);
 const selectedWeek=weeks.find(week=>week.id===item?.form?.weekId);
 const step=item?.reviewStep||0;
 const unassigned=item?.trace?.filter(t=>t.stage==="adaptive.unassigned_evidence"&&(!t.details?.page||t.details.page===item.pageNumber)).at(-1)?.details;
 const issues=item?.state==="ready"?reviewIssues(item.form,selectedWeek,item):[];
 const initial=item?.automatic?.detected||item?.form;
 const priority=item?.state==="ready"?[...reviewIssues(initial,weeks.find(w=>w.id===initial.weekId),item),...issues]:[];
 const showGroup=group=>step===2||priority.some(x=>x.group===group);
 const showDay=index=>step===2||priority.some(x=>x.group==="day"&&x.day===index);
 const dateConflict=Boolean(item?.state==="ready"&&selectedWeek&&item.form.days.some((day,index)=>{
   if(!day.date)return false;
   const expected=new Date(selectedWeek.startDate+"T12:00:00Z");
   expected.setUTCDate(expected.getUTCDate()+index);
   return day.date!==expected.toISOString().slice(0,10);
 }));
 useEffect(()=>{
   if(typeof window==="undefined"||typeof window.matchMedia!=="function")return;
   const mq=window.matchMedia("(min-width: 901px)");
   const onChange=()=>setDesktop(mq.matches);
   onChange();
   mq.addEventListener?.("change",onChange);
   return ()=>mq.removeEventListener?.("change",onChange);
 },[]);
 useEffect(()=>{
   // Si se creó una semana durante la lectura, asignarla al documento pendiente.
   setItems(previous=>{
     let changed=false;
     const updated=previous.map(document=>{
       if(document.state!=="ready"||document.form?.weekId)return document;
       const analysis=analyzeExternalDocument(document.text,weeks,undefined,{school});
       if(!analysis.weekId)return document;
       const week=weeks.find(x=>x.id===analysis.weekId);
       const days=document.form.days.map((day,i)=>
         !day.detected&&analysis.extracted.days[i].detected?analysis.extracted.days[i]:
         {...day,date:day.date||analysis.extracted.days[i].date});
       changed=true;
       return {...document,form:{...document.form,weekId:analysis.weekId,
         days:alignExternalDaysToWeek(days,week)},warnings:analysis.extracted.warnings};
     });
     return changed?updated:previous;
   });
 },[weeks]);
 useEffect(()=>{
   mounted.current=true;
   const former=document.body.style.overflow;
   document.body.style.overflow="hidden";
   const key=event=>{if(event.key==="Escape"&&!busyRef.current)onCloseRef.current();};
   document.addEventListener("keydown",key);
   scrollRef.current?.focus({preventScroll:true});
   return ()=>{
     mounted.current=false;
     document.body.style.overflow=former;
     document.removeEventListener("keydown",key);
     [...new Set(urls.current)].forEach(url=>URL.revokeObjectURL(url));
     urls.current=[];
     workerRef.current?.terminate?.().catch(()=>{});
   };
 },[]);
 const getWorker=async()=>{
   if(workerRef.current)return workerRef.current;
   setProgress("Iniciando reconocimiento de texto en español e inglés…");
   workerRef.current=await createExternalWorker(()=>{});
   return workerRef.current;
 };
 const enqueue=async files=>{
   const picked=[...files].filter(Boolean);
   if(!picked.length||busy)return;
   setError("");setNotice("");
   if(picked.length+items.length>EXTERNAL_MAX_FILES){
     setError("Puedes revisar hasta "+EXTERNAL_MAX_FILES+" documentos por lote.");return;
   }
   setBusy(true);
   busyRef.current=true;
   setProgress("Preparando archivos…");
   const processBatch=async()=>{
     let added=0,errors=0;
     for(const [fileIndex,file] of picked.entries()){
       if(!mounted.current)break;
       if(items.length+added>=EXTERNAL_MAX_FILES){setNotice("Se alcanzó el máximo de documentos por lote.");break;}
       const kind=externalFileKind(file);
       const identityTask=fileDebugIdentity(file);
       const trace=[],started=performance.now();
       const record=(stage,details)=>trace.push({stage,elapsedMs:Math.round(performance.now()-started),details});
       if(!kind){const identity=await identityTask;setItems(prev=>[...prev,{key:identity.id,filename:file.name,identity,trace,state:"error",message:"Archivo no compatible"}]);setSelected(items.length+added);added++;errors++;continue;}
       const url=URL.createObjectURL(file);urls.current.push(url);
       setProgress("Archivo "+(fileIndex+1)+" de "+picked.length+" · "+file.name);
       try{
         const result=await readExternalBitacora(file,{
           loadPdfJs,getWorker,trace:record,weeks,students,
           onProgress:({stage,page,pages,row,rows})=>mounted.current&&setProgress(
             (stage==="table"?"Leyendo la tabla":stage==="ocr"?"Reconociendo texto":stage==="docx"?"Leyendo Word":"Leyendo PDF")+
             " · "+file.name+(page?" · página "+page+" de "+pages:"")+
             (row?" · fila "+row+" de "+rows:""))
         });
         const identity=await identityTask;
         const docs=result.documents?.length?result.documents:[{page:1,text:result.text,method:result.method}];
         for(const doc of docs){
           if(items.length+added>=EXTERNAL_MAX_FILES){
             setNotice("Se alcanzó el máximo de "+EXTERNAL_MAX_FILES+" páginas o documentos por lote.");
             break;
           }
           const documentTrace=[];
           const log=(stage,details)=>documentTrace.push({stage,details});
           const analysis=analyzeExternalDocument(doc.text,weeks,log,{school});
           const {extracted,weekId,proposedWeek}=analysis;
           const studentId=suggestExternalStudent(extracted,students,log);
           const learned=applyExternalLearning(extracted,learningExamples,studentId);
           const companyResolution=resolveExternalCompany(learned,students,studentId);
           log("company.resolution",{...companyResolution,ocr:extracted.company});
           const current={key:(globalThis.crypto?.randomUUID?.()||"external-"+Date.now()+"-"+added),
             filename:result.pages>1?file.name+" · página "+doc.page:file.name,kind,url,identity,trace:trace.slice(),documentTrace,extracted,learned,companyResolution,
             pageNumber:doc.page,pages:1,method:doc.method||result.method,truncated:result.truncated,
             text:doc.text,proposedWeek,observedName:extracted.name,observedCompany:extracted.company,
             form:{name:extracted.name,company:companyResolution.company,
               studentId,weekId,days:alignExternalDaysToWeek(extracted.days,weeks.find(week=>week.id===weekId))},
             warnings:[...(companyResolution.needsReview?["Empresa pendiente de verificar: "+(extracted.company||"sin texto legible")]:[]),...(extracted.warnings||[]),...(doc.warning?[doc.warning]:[]),
               ...trace.filter(t=>t.stage==="adaptive.date_recovered"&&(!t.details.page||t.details.page===doc.page)).map(t=>"Fecha reconstruida por contexto: "+t.details.date+". Revisa la fecha original.")],state:"ready"};
           current.automatic=buildExternalDebugDocument(current,students,weeks);
           if(mounted.current){setItems(prev=>[...prev,current]);setSelected(items.length+added);added++;}
         }
       }catch(e){
         const identity=await identityTask;
         errors++;
         if(mounted.current){
           setItems(prev=>[...prev,{key:(globalThis.crypto?.randomUUID?.()||"external-error-"+Date.now()+"-"+added),filename:file.name,kind,url,
             identity,trace,state:"error",message:e?.message||"No se pudo leer el archivo."}]);
           setSelected(items.length+added);added++;
         }
       }
     }
     if(added&&mounted.current)setSelected(items.length);
     return {errors};
   };
   try{
     const task=processBatch();
     if(desktop)await trackExternalPromise(task);
     else await task;
   }finally{busyRef.current=false;if(mounted.current){setBusy(false);setProgress("");}}
 };
 const updateItem=patch=>setItems(current=>current.map((x,i)=>i===selected?{...x,...patch,reviewConfirmedAt:null,reviewRemaining:[]}:x));
 const updateForm=patch=>updateItem({form:{...item.form,...patch}});
 const goStep=reviewStep=>{setItems(current=>current.map((x,i)=>i===selected?{...x,reviewStep}:x));if(!desktop)dataRef.current?.scrollIntoView?.({block:"start",behavior:"instant"});};
 const confirmReview=()=>{
   setItems(current=>current.map((x,i)=>i===selected?{...x,reviewConfirmedAt:new Date().toISOString(),reviewRemaining:issues}:x));
   const next=items.findIndex((x,i)=>i>selected&&x.state==="ready"&&!x.reviewConfirmedAt);
   const first=items.findIndex((x,i)=>i<selected&&x.state==="ready"&&!x.reviewConfirmedAt);
   if(next>=0||first>=0)setSelected(next>=0?next:first);
   else setNotice("Revisión confirmada. Puedes descargar el diagnóstico del lote.");
 };
 const chooseWeek=id=>{
   const week=weeks.find(x=>x.id===id);
   const parsed=week?extractExternalFields(item.text,{
     referenceYear:Number(week.startDate.slice(0,4)),school}):null;
   const days=item.form.days.map((day,i)=>!day.detected&&parsed?.days[i]?.detected?
     parsed.days[i]:{...day,date:day.date||parsed?.days[i]?.date||""});
   updateForm({weekId:id,days:alignExternalDaysToWeek(days,week)});
 };
 const updateDay=(index,patch)=>{
   const days=item.form.days.map((day,i)=>{
     if(i!==index)return day;
     const next={...day,...patch};
     if(patch.date||patch.status||patch.activity||patch.start||patch.end||patch.hours)next.detected=true;
     if(Object.hasOwn(patch,"start")||Object.hasOwn(patch,"end")){next.hours=duration(next.start,next.end);next.timeBlocks=[];}
     if(Object.hasOwn(patch,"status")&&patch.status!=="evento")next.reasonCode="0";
     if(Object.hasOwn(patch,"status")){
       next.needsReview=false;
       if(["falta","sin_labores","inhabil"].includes(patch.status)){
         next.start="";next.end="";next.hours="";next.timeBlocks=[];
       }
     }
     if(patch.status==="evento"){next.eventMode="con";}
     return next;
   });
   updateForm({days});
 };
 const reanalyze=()=>{
   const analysis=analyzeExternalDocument(item.text,weeks,undefined,{school});
   const selectedYear=weeks.find(week=>week.id===item.form.weekId)?.startDate?.slice(0,4);
   const extracted=selectedYear?extractExternalFields(item.text,{referenceYear:Number(selectedYear),school}):analysis.extracted;
   const learned=applyExternalLearning(extracted,learningExamples,item.form.studentId);
   updateItem({...item,observedName:extracted.name,observedCompany:extracted.company,
     form:{...item.form,name:extracted.name,company:suggestExternalCompany(learned,students,item.form.studentId),
     weekId:item.form.weekId||analysis.weekId,
     days:alignExternalDaysToWeek(extracted.days,weeks.find(week=>
       week.id===(item.form.weekId||analysis.weekId)))},
     warnings:extracted.warnings});
   setNotice("El texto fue analizado nuevamente. La lectura automática original se conserva.");
 };
 const selectStudent=id=>{
   const found=students.find(student=>student.id===id);
   const currentCompany=item.form.company||"";
   const observed=suggestExternalCompany({company:item.observedCompany},students,item.form.studentId);
   const fallback=!currentCompany||currentCompany===observed;
   updateForm({studentId:id,company:fallback?suggestExternalCompany(
     {company:item.observedCompany},students,id):currentCompany});
 };
 const exportDebug=(documents=items)=>{
   try{downloadExternalDebug(documents,students,weeks);setNotice("Diagnóstico descargado. No se modificó el registro.");return true;}
   catch(e){setError(e?.message||"No se pudo exportar el diagnóstico.");return false;}
 };
 const copyDebug=async()=>{
   try{
     const report=JSON.stringify(buildExternalDebugReport(items,students,weeks),null,2);
     await navigator.clipboard.writeText(report);
     setNotice("Diagnóstico JSON copiado. No se modificó el registro.");
   }catch{setError("No se pudo copiar el diagnóstico. Usa Descargar diagnóstico JSON.");}
 };
 const remove=()=>{
   if(!item)return;
   if(item.url&&!items.some((other,i)=>i!==selected&&other.url===item.url)){
     URL.revokeObjectURL(item.url);
     urls.current=urls.current.filter(url=>url!==item.url);
   }
   setItems(current=>current.filter((_,i)=>i!==selected));
   setSelected(i=>Math.max(0,i-(i>0?1:0)));
   setError("");setNotice("");
 };
 const onFiles=e=>{const files=e.target.files;enqueue(files||[]);e.target.value="";};
 useEffect(()=>{
   if(!busy&&items.length)scrollRef.current?.scrollTo?.({top:0,behavior:"instant"});
 },[selected,busy]);
 return <div className="external-overlay" role="presentation">
   <section className="external-panel" role="dialog" aria-modal="true" aria-label="Lector de bitácoras externas" tabIndex={-1} ref={scrollRef}>
     <header className="external-header">
       <div><h2>Bitácoras externas</h2></div>
       <button type="button" className="btn external-close" onClick={onClose} disabled={busy} aria-label="Cerrar lector externo">Cerrar</button>
     </header>
     <p className="external-development-note" role="note"><strong>Función en desarrollo.</strong> El lector de bitácoras externas sigue en proceso de mejora. Modo Debug: analiza y descarga el diagnóstico sin registrar entregas.</p>
     <div className="external-upload">
       <label className="btn primary external-upload-btn" htmlFor="external-files">
         Cargar PDF, Word o fotografías
       </label>
       <input id="external-files" ref={fileRef} type="file" multiple accept=".pdf,.docx,application/pdf,image/*,.heic,.heif" onChange={onFiles} disabled={busy}/>
       <label className="btn external-upload-btn" htmlFor="external-camera">Tomar fotografía</label>
       <input id="external-camera" ref={photoRef} type="file" accept="image/*" capture="environment" onChange={onFiles} disabled={busy}/>
       <span className="external-upload-tip">PDF, Word o imagen · hasta {EXTERNAL_MAX_FILES} archivos</span>
     </div>
     {busy&&!desktop&&<div className="external-loading-layer" role="status" aria-live="polite" aria-label="Leyendo bitácoras externas">
       <div className="external-loading-content">
         <span className="external-spinner" aria-hidden="true"/>
         <strong>Procesando bitácoras</strong>
         <span>{progress||"Leyendo archivo…"}</span>
         <div className="external-loading-track" aria-hidden="true"><i/></div>
       </div>
     </div>}
     {error&&<p className="external-error" role="alert">{error}</p>}
     {notice&&<p className="external-notice" role="status">{notice}</p>}
     {items.length>0&&<>
       <div className="external-queue" role="tablist" aria-label="Documentos cargados">
         {items.map((x,i)=><button key={x.key} role="tab" type="button"
           aria-selected={i===selected} className={"external-queue-item "+(i===selected?"active":"")}
           onClick={()=>{setSelected(i);setError("");setNotice("");}}>
           {x.filename}{x.state==="error"?" · Error":x.reviewConfirmedAt?" · Revisada":""}{x.state==="ready"&&items.some(y=>y!==x&&y.state==="ready"&&possibleExternalDuplicate(x.form,y.form))?" · Posible duplicado":""}
         </button>)}
       </div>
       {item&&<div className="external-review external-guided-review">
         <section className="external-original external-guided-original" ref={originalRef}>
           <div className="external-part-title"><strong>Documento original</strong><span>{item.filename}</span></div>
           <ExternalOriginalViewer key={item.key} item={item}/>
           {!desktop&&step>0&&item.state==="ready"&&<button className="btn external-return-review" type="button" onClick={()=>dataRef.current?.scrollIntoView?.({block:"start",behavior:"instant"})}>Volver a los datos</button>}
           {item.state==="ready"&&<details className="external-transcript"><summary>Ver y corregir transcripción OCR</summary>
             <textarea aria-label="Texto reconocido" value={item.text} rows={8} onChange={e=>updateItem({text:e.target.value.slice(0,20000)})}/>
             <button className="btn" type="button" onClick={()=>{reanalyze();goStep(1);}}>Volver a detectar campos</button>
           </details>}
         </section>
         <div className="external-data" ref={dataRef}>
           {duplicates.length>0&&<p className="external-notice" role="alert">Posible duplicado: coincide el alumno y la semana con {duplicates.map(x=>x.filename).join(", ")}. Compara los originales antes de registrar.</p>}
           {item.state==="error"?<div role="alert"><strong>No se pudo leer este documento.</strong><p>{item.message}</p>
               <p>Puedes capturar la entrega mediante el registro manual mientras consigues otra imagen.</p></div>:
             <>
               <div className="external-stepper" aria-label="Etapas de revisión">{reviewSteps.map((title,i)=><span key={title} aria-current={step===i?"step":undefined} className={step===i?"current":i<step?"previous":""}>{i+1}. {title}</span>)}</div>
               <div className="external-part-title"><strong>{step===0?"Revisar imagen":step===1?"Datos por confirmar":step===2?"Verificar datos reconocidos":"Resumen de revisión"}</strong><span>Paso {step+1} de 4</span></div>
               {step===0&&<p>Comprueba que la bitácora esté completa y legible antes de continuar.</p>}
               {step===1&&<><p>{issues.length?issues.length+" observaciones pendientes. Corrige primero estos datos.":"No hay datos marcados como pendientes. Continúa para verificar la lectura."}</p>{priority.some(x=>x.group!=="day")&&<ul className="external-warnings">{[...new Set(priority.filter(x=>x.group!=="day").map(x=>x.label))].map(label=><li key={label}>{label}</li>)}</ul>}</>}
               {step===2&&<p>Verifica los datos reconocidos y los que corregiste.</p>}
               {step===3&&<div className="external-review-summary">
                 <p><strong>Alumno:</strong> {students.find(s=>s.id===item.form.studentId)?.name||item.form.name||"Pendiente"}</p>
                 <p><strong>Empresa:</strong> {item.form.company||"Pendiente"}</p>
                 <p><strong>Semana:</strong> {selectedWeek?.label||"Pendiente"}</p>
                 {item.form.days.map((day,i)=><div className="external-summary-day" key={i}><strong>{MANUAL_DAYS[i]}</strong><span>{day.date||"Sin fecha"} · {statusLabel(day.status)}{day.hours?" · "+day.hours+" h":""}</span></div>)}
                 <p><strong>Total de horas:</strong> {Number(reviewHours(item.form).toFixed(2))} h</p>
                 {issues.length>0&&<p className="external-warning">{issues.length} observaciones pendientes. Puedes volver o conservarlas en el diagnóstico.</p>}
                 {item.reviewConfirmedAt&&<p>Revisión confirmada.</p>}
               </div>}
               {(step===1||step===2)&&<>
               {step===1&&unassigned&&<details className="external-transcript" open><summary>Fragmentos recuperados sin jornada confirmada</summary><p>Consulta estos fragmentos junto con la fotografía. No se asignaron automáticamente.</p>{[["Fechas",unassigned.dateWindows],["Horarios",unassigned.hours],["Actividades",unassigned.activities]].map(([label,windows])=><div key={label}><strong>{label}</strong>{windows?.filter(w=>w.text).map((w,i)=><p key={i} style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>Renglones {w.from+1}–{w.to}: {w.text}</p>)}</div>)}</details>}
               {item.truncated&&<p className="external-warning">Se revisaron las primeras 16 páginas del PDF.</p>}
               {item.warnings?.length>0&&<ul className="external-warnings">{item.warnings.map((x,i)=><li key={i}>{x}</li>)}</ul>}
               <div className="external-fields">
                 {showGroup("student")&&<><label>Nombre leído
                   <input value={item.form.name||""} maxLength={120}
                     placeholder="Nombre detectado en el documento" onChange={e=>updateForm({name:e.target.value})}/>
                 </label>
                 <label>Alumno del padrón *
                   <select value={item.form.studentId||""} onChange={e=>selectStudent(e.target.value)}>
                     <option value="">Selecciona alumno…</option>
                     {students.map(x=><option key={x.id} value={x.id}>{x.name} · {x.specialty||"Sin especialidad"}</option>)}
                   </select>
                 </label>
                 </>}
                 {showGroup("company")&&<><label>Empresa
                   <select aria-label="Empresa de la bitácora"
                     value={companyOptions.some(company=>externalKey(company)===externalKey(item.form.company||""))
                       ?companyOptions.find(company=>externalKey(company)===externalKey(item.form.company||""))
                       :item.form.company?"__manual":""}
                     onChange={e=>updateForm({company:e.target.value==="__manual"?"":e.target.value})}>
                     <option value="">Seleccionar empresa…</option>
                     {companyOptions.map(company=><option key={company} value={company}>{company}</option>)}
                     <option value="__manual">Empresa no identificada / Otra empresa</option>
                   </select>
                 </label>
                 {(!item.form.company||!companyOptions.some(company=>externalKey(company)===externalKey(item.form.company)))&&
                   <label>Escribir empresa
                     <input aria-label="Escribir empresa" value={item.form.company||""}
                       placeholder="Nombre de la empresa" maxLength={160}
                       onChange={e=>updateForm({company:e.target.value})}/>
                   </label>}
                 </>}
                 {showGroup("week")&&<label>Semana del registro *
                   <select value={item.form.weekId||""} onChange={e=>chooseWeek(e.target.value)}>
                     <option value="">Selecciona semana…</option>
                     {weeks.map(w=><option key={w.id} value={w.id}>{w.label} · {w.startDate} a {w.endDate}{w.closedAt?" (cerrada)":""}</option>)}
                   </select>
                 </label>}
               </div>
               {dateConflict&&<div className="external-week-create" role="status">
                   <p>Las fechas leídas no coinciden con la semana seleccionada.</p>
                   <button type="button" className="btn" onClick={()=>
                     updateForm({days:alignExternalDaysToWeek(item.form.days,selectedWeek,{replace:true})})}>
                     Usar fechas de esta semana
                   </button>
                 </div>}
               {!item.form.weekId&&<div className="external-week-create">
                   <p>Semana no registrada. {item.proposedWeek?("Periodo propuesto: "+item.proposedWeek.startDate+" a "+item.proposedWeek.endDate):"No se pudo proponer un periodo."}</p>
                 </div>}
               <div className="external-days">
                 <h3>Jornadas</h3>
                 {item.form.days.map((day,i)=>{
                   if(!showDay(i))return null;
                   const event=specialEventByCode(day.reasonCode);
                   return <details className="external-day" key={item.key+"-"+i} open={step===1||i===0}>
                     <summary className="external-day-head"><strong>{MANUAL_DAYS[i]}</strong>
                       <span>{statusLabel(day.status)}{day.hours?" · "+day.hours+" h":""}{issues.some(x=>x.day===i)?" · Pendiente":""}</span></summary>
                     {step===1&&<ul className="external-warnings">{[...new Set(priority.filter(x=>x.day===i).map(x=>x.label))].map(label=><li key={label}>{label}</li>)}</ul>}
                     <div className="external-day-fields">
                       <label>Estado
                         <select aria-label={MANUAL_DAYS[i]+" · estado externo"} value={day.status}
                           onChange={e=>updateDay(i,{status:e.target.value})}>
                           <option value="">Sin clasificar</option>
                           {["laboral","falta","sin_labores","inhabil","evento"].map(st=>
                             <option key={st} value={st}>{statusLabel(st)}</option>)}
                         </select>
                       </label>
                       <label>Fecha leída
                         <input type="date" aria-label={MANUAL_DAYS[i]+" · fecha externa"}
                           value={day.date||""} onChange={e=>updateDay(i,{date:e.target.value})}/>
                       </label>
                       {Array.isArray(day.timeBlocks)&&day.timeBlocks.length>1&&
                         <p className="external-time-blocks">
                           Tramos detectados: {day.timeBlocks.map(block=>block.raw).join(" · ")}.
                           {day.needsReview?" Revisa los horarios y el total detectados.":" Revisa el total calculado."}
                         </p>}
                       {["laboral","evento"].includes(day.status)&&<>
                         <label>Entrada <input type="time" aria-label={MANUAL_DAYS[i]+" · entrada externa"}
                           value={day.start||""} onChange={e=>updateDay(i,{start:e.target.value})}/></label>
                         <label>Salida <input type="time" aria-label={MANUAL_DAYS[i]+" · salida externa"}
                           value={day.end||""} onChange={e=>updateDay(i,{end:e.target.value})}/></label>
                         <label>Horas <input type="number" inputMode="decimal" min="0.0166667" max="24" step="any"
                           aria-label={MANUAL_DAYS[i]+" · horas externas"} value={day.hours||""}
                           onChange={e=>updateDay(i,{hours:e.target.value})}/></label>
                       </>}
                       {["falta","sin_labores"].includes(day.status)&&
                         <label>Motivo <select value={day.reasonCode||"0"} onChange={e=>updateDay(i,{reasonCode:e.target.value})}>
                           <option value="0">Sin clasificar</option>
                           {reasonsForStatus(day.status).map(x=><option key={x.id} value={x.code}>{x.label}</option>)}
                         </select></label>}
                       {day.status==="evento"&&<>
                         <label>Evento <select value={day.reasonCode||"0"} onChange={e=>{
                           const chosen=specialEventByCode(e.target.value);
                           updateDay(i,{reasonCode:e.target.value,
                             eventPhase:chosen?.phases?.[0]||"no_aplica",
                             eventDiscipline:chosen?.disciplines?.[0]||"No aplica"});}}>
                           <option value="0">Selecciona…</option>
                           {events.map(x=><option key={x.id} value={x.code}>{x.label}</option>)}
                         </select></label>
                         {event&&<>
                           <label>Fase <select value={day.eventPhase||"no_aplica"} onChange={e=>updateDay(i,{eventPhase:e.target.value})}>
                             {event.phases.map(x=><option key={x} value={x}>{EVENT_PHASE_LABELS[x]||x}</option>)}
                           </select></label>
                           <label>Disciplina <select value={day.eventDiscipline||"No aplica"} onChange={e=>updateDay(i,{eventDiscipline:e.target.value})}>
                             {event.disciplines.map(x=><option key={x} value={x}>{x}</option>)}
                           </select></label>
                         </>}
                         <label>Resultado <input value={day.eventResult||""} maxLength={120}
                           onChange={e=>updateDay(i,{eventResult:e.target.value})} placeholder="Opcional"/></label>
                       </>}
                       <label className="external-field-wide">Actividades transcritas
                         <textarea value={day.activity||""} maxLength={900} rows={2}
                           onChange={e=>updateDay(i,{activity:e.target.value})}
                           placeholder="Transcripción original, editable"/></label>
                     </div>
                   </details>;
                 })}
               </div>
               </>}
               <div className="external-save">
                 {!desktop&&step>0&&<button className="btn" type="button" onClick={()=>originalRef.current?.scrollIntoView?.({block:"start",behavior:"instant"})}>Ver imagen original</button>}
                 {step>0&&<button className="btn" type="button" onClick={()=>goStep(step-1)} disabled={busy}>Atrás</button>}
                 {step<3&&<button className="btn primary" type="button" onClick={()=>goStep(step+1)} disabled={busy}>Continuar</button>}
                 {step===3&&<button className="btn primary" type="button" onClick={confirmReview} disabled={busy}>{issues.length?"Confirmar revisión con pendientes":"Confirmar revisión"}</button>}
                 <button className="btn" type="button" onClick={remove} disabled={busy}>Quitar documento</button>
                 <button className="btn" type="button" onClick={()=>exportDebug([item])} disabled={busy}>Descargar diagnóstico del documento</button>
               </div>
             </>}
         </div>
       </div>}
     </>}
     {items.length>0&&<div className="external-complete">
       <button type="button" className="btn primary" disabled={busy} onClick={()=>exportDebug()}>Descargar diagnóstico JSON</button>
        <button type="button" className="btn" disabled={busy} onClick={copyDebug}>Copiar diagnóstico JSON</button>
        <button type="button" className="btn" disabled={busy} onClick={()=>{if(items.some(x=>x.state==="ready"&&!x.reviewConfirmedAt)&&!window.confirm("Hay documentos sin revisar. ¿Descargar diagnóstico y terminar de todos modos?"))return;if(exportDebug())onClose();}}>Terminar todo</button>
     </div>}
     {!items.length&&!busy&&<div className="external-empty">Agrega una bitácora para comenzar.</div>}
   </section>
 </div>;
}