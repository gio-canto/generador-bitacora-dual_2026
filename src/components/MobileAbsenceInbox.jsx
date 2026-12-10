import {useEffect,useRef,useState} from "react";
import {ArrowLeft,ArrowRight,Check,CheckCircle,Clock,FileText,WarningCircle,X,XCircle} from "@phosphor-icons/react";
import {ABSENCE_DOCUMENTS} from "../services/absence-justifications.js";
import "../delivery-absence-mobile.css";

const days=["Martes","Miércoles","Jueves","Viernes"];
const priorities={alta:0,media:1,baja:2};
const dayKey=(group,index)=>JSON.stringify([group.weekId??group.week,group.studentId??group.student,index]);
const options=[
  {id:"justified",label:"Justificada",description:"Existe un motivo válido",Icon:CheckCircle},
  {id:"unjustified",label:"No justificada",description:"No se acepta el motivo",Icon:XCircle},
];

function Case({group,onSave,onDefer,onPrevious,onNext,position,count}){
  const [decision,setDecision]=useState(group.review.decision==="pending"?"":group.review.decision);
  const [document,setDocument]=useState(group.review.document||"pending");
  const [folio,setFolio]=useState(group.review.folio||"");
  const [documentDate,setDocumentDate]=useState(group.review.documentDate||"");
  const [notes,setNotes]=useState(group.review.notes||"");
  const [showNotes,setShowNotes]=useState(Boolean(group.review.notes));
  const [selected,setSelected]=useState(group.indices);
  const [error,setError]=useState("");
  const hasDocument=decision==="justified"&&!["pending","not_required"].includes(document);
  function confirm(){
    if(!decision||!selected.length)return;
    try{
      onSave({indices:selected,review:{decision,document:decision==="justified"?document:"pending",folio:hasDocument?folio:"",documentDate:hasDocument?documentDate:"",notes}});
    }catch(e){setError(e.message);}
  }
  return <>
    <div className="absence-mobile-case-scroll">
      <div className="absence-mobile-context">
        <div className="absence-mobile-badges"><span className={"absence-priority "+group.priority}><span/>Prioridad {group.priority}</span>{group.review.decision==="justified"&&<span className="absence-doc-badge"><FileText size={14}/> Comprobante pendiente</span>}</div>
        <h3>{group.student||"Alumno"}</h3><p>{group.week||"Semana registrada"}</p>
        <div className="absence-mobile-reason"><WarningCircle size={21}/><div><small>Motivo registrado</small><strong>{group.reason}</strong></div></div>
      </div>
      <fieldset className="absence-mobile-days"><legend>Jornadas a revisar</legend>
        <div>{group.indices.map(i=><button key={i} type="button" className={selected.includes(i)?"selected":""} aria-pressed={selected.includes(i)} onClick={()=>setSelected(v=>v.includes(i)?v.filter(x=>x!==i):[...v,i].sort((a,b)=>a-b))}>{selected.includes(i)&&<Check size={15} weight="bold"/>}{days[i]||"Día "+(i+1)}</button>)}</div>
      </fieldset>
      <fieldset className="absence-mobile-decisions"><legend>¿Esta falta está justificada?</legend>
        {group.priority==="alta"&&!decision&&<p className="absence-mobile-hint">Motivo de prioridad alta. Confirma si corresponde justificarlo.</p>}
        {options.map(({id,label,description,Icon})=><button key={id} type="button" className={"absence-choice "+id+(decision===id?" selected":"")} aria-label={label} aria-description={description} aria-pressed={decision===id} onClick={()=>setDecision(id)}><Icon size={27} weight={decision===id?"fill":"regular"}/><span><strong>{label}</strong><small>{description}</small></span><span className="absence-choice-indicator">{decision===id&&<Check size={13} weight="bold"/>}</span></button>)}
      </fieldset>
      {decision==="justified"&&<div className="absence-mobile-document"><label htmlFor="absence-mobile-document">Comprobante</label><select id="absence-mobile-document" value={document} onChange={e=>setDocument(e.target.value)}>{ABSENCE_DOCUMENTS.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>{document==="pending"&&<p className="absence-mobile-hint">La falta quedará justificada, pero seguirá pendiente de comprobante.</p>}
        {hasDocument&&<div className="absence-document-grid"><label>Folio (opcional)<input maxLength={80} value={folio} onChange={e=>setFolio(e.target.value)}/></label><label>Fecha (opcional)<input type="date" value={documentDate} onChange={e=>setDocumentDate(e.target.value)}/></label></div>}
      </div>}
      <button type="button" className="absence-mobile-note-toggle" aria-expanded={showNotes} onClick={()=>setShowNotes(v=>!v)}><FileText size={18}/>{showNotes?"Ocultar observaciones":"Agregar observaciones (opcional)"}</button>
      {showNotes&&<textarea aria-label="Observaciones (opcional)" maxLength={500} rows={2} value={notes} onChange={e=>setNotes(e.target.value)}/>}
      {error&&<p role="alert" className="absence-mobile-error">{error}</p>}
    </div>
    <footer className="absence-mobile-actions">
      <button type="button" className="btn primary absence-mobile-confirm" disabled={!decision||!selected.length} onClick={confirm}>Guardar y continuar <ArrowRight size={19} weight="bold"/></button>
      <button type="button" className="absence-mobile-defer" onClick={onDefer}><Clock size={17}/> Revisar después</button>
      <div className="absence-mobile-pager"><button type="button" aria-label="Caso anterior" disabled={position===0} onClick={onPrevious}><ArrowLeft size={19}/></button><span>{position+1} de {count} casos disponibles</span><button type="button" aria-label="Caso siguiente" disabled={position>=count-1} onClick={onNext}><ArrowRight size={19}/></button></div>
    </footer>
  </>;
}

export default function MobileAbsenceInbox({groups,onSave,onClose,scan=false}){
  const [handled,setHandled]=useState(()=>new Set());
  const [position,setPosition]=useState(0);
  const [savedCount,setSavedCount]=useState(0);
  const [deferredCount,setDeferredCount]=useState(0);
  const initialCount=useRef(groups.reduce((sum,g)=>sum+g.indices.length,0));
  const panel=useRef(null);
  const title=useRef(null);
  const close=useRef(onClose);
  close.current=onClose;
  const remaining=groups.reduce((sum,g)=>sum+g.indices.length,0);
  const queue=groups.map(g=>({...g,indices:g.indices.filter(i=>!handled.has(dayKey(g,i)))})).filter(g=>g.indices.length).sort((a,b)=>(priorities[a.priority]??3)-(priorities[b.priority]??3));
  const currentIndex=Math.min(position,Math.max(0,queue.length-1));
  const group=queue[currentIndex];
  const total=initialCount.current;
  const done=Math.min(total,savedCount+deferredCount);
  useEffect(()=>{
    const previous=document.activeElement;
    title.current?.focus();
    function keydown(e){
      if(e.key==="Escape"){e.preventDefault();close.current();return;}
      if(e.key!=="Tab")return;
      const focusable=Array.from(panel.current?.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled])')||[]).filter(el=>!el.closest("[hidden]"));
      if(!focusable.length)return;
      const first=focusable[0],last=focusable.at(-1);
      if(e.shiftKey&&(document.activeElement===first||!focusable.includes(document.activeElement))){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    }
    window.addEventListener("keydown",keydown);
    return()=>{window.removeEventListener("keydown",keydown);if(previous?.isConnected)previous.focus();};
  },[]);
  function advance(indices,isSaved){
    setHandled(previous=>new Set([...previous,...indices.map(i=>dayKey(group,i))]));
    if(isSaved)setSavedCount(n=>n+indices.length);else setDeferredCount(n=>n+indices.length);
    setPosition(currentIndex);
    title.current?.focus();
  }
  return <div className="absence-review-overlay absence-mobile-overlay">
    <section className="absence-review-panel absence-mobile-panel" role="dialog" aria-modal="true" aria-labelledby="absence-mobile-title" ref={panel}>
      <header className="absence-mobile-header"><div><span className="absence-mobile-kicker">{scan?"ESCANEO":"CONTROL DE ASISTENCIA"}</span><h2 ref={title} tabIndex={-1} id="absence-mobile-title">{scan?"Faltas detectadas":"Revisar faltas"}</h2></div><button type="button" className="absence-mobile-close" aria-label={scan?"Continuar escaneo":"Cerrar revisión"} onClick={onClose}><X size={22}/></button></header>
      <div className="absence-mobile-progress"><div><strong>{done} de {total} en esta ronda</strong><span>{remaining} pendientes</span></div><progress value={done} max={Math.max(1,total)} aria-label="Progreso de esta revisión"/></div>
      {group?<Case key={group.key+":"+group.indices.join(",")} group={group} position={currentIndex} count={queue.length} onPrevious={()=>setPosition(Math.max(0,currentIndex-1))} onNext={()=>setPosition(Math.min(queue.length-1,currentIndex+1))} onSave={value=>{onSave(group,value);advance(value.indices,true);}} onDefer={()=>advance(group.indices,false)}/>:<div className="absence-mobile-finished"><CheckCircle size={54}/><h3>{remaining?"Revisión de esta ronda terminada":"No quedan justificaciones pendientes"}</h3><p>{savedCount} {savedCount===1?"jornada guardada":"jornadas guardadas"} · {deferredCount} {deferredCount===1?"aplazada":"aplazadas"}.</p>{remaining>0&&<p>Las faltas aplazadas y los comprobantes pendientes siguen en el registro.</p>}<button className="btn primary" type="button" onClick={onClose}>{scan?"Continuar escaneo":"Cerrar revisión"}</button>{remaining>0&&!scan&&<button className="btn" type="button" onClick={()=>{setHandled(new Set());setPosition(0);setSavedCount(0);setDeferredCount(0);initialCount.current=remaining;}}>Volver a pendientes</button>}</div>}
    </section>
  </div>;
}
