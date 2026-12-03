import {useState} from "react";
import {ABSENCE_DOCUMENTS} from "../services/absence-justifications.js";
const days=["Martes","Miércoles","Jueves","Viernes"];
export default function AbsenceReview({group,onSave}){
 const [decision,setDecision]=useState(group.review.decision==="pending"?(group.priority==="alta"?"justified":"pending"):group.review.decision);
 const [document,setDocument]=useState(group.review.document||"pending");
 const [folio,setFolio]=useState(group.review.folio||"");
 const [documentDate,setDocumentDate]=useState(group.review.documentDate||"");
 const [notes,setNotes]=useState(group.review.notes||"");
 const [selected,setSelected]=useState(group.indices);
 const [error,setError]=useState("");
 return <div className="absence-review-entry">
   <strong>{group.reason}</strong><small>Prioridad {group.priority} · {group.review.decision==="justified"?"Comprobante pendiente":group.review.decision==="unjustified"?"No justificada":"Pendiente de revisar"}</small>
   {group.student&&<p>{group.student} · {group.week}</p>}
   <div className="absence-review-days">{group.indices.map(i=><label key={i}><input type="checkbox" checked={selected.includes(i)} onChange={e=>setSelected(v=>e.target.checked?[...v,i]:v.filter(x=>x!==i))}/>{days[i]}</label>)}</div>
   <label>¿Esta falta está justificada?<select value={decision} onChange={e=>setDecision(e.target.value)}><option value="justified">Sí, justificada</option><option value="unjustified">No justificada</option><option value="pending">Pendiente de revisar</option></select></label>
   {decision==="justified"&&<><label>Documento presentado<select value={document} onChange={e=>setDocument(e.target.value)}>{ABSENCE_DOCUMENTS.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
     {!["pending","not_required"].includes(document)&&<div className="absence-document-grid"><label>Folio (opcional)<input maxLength={80} value={folio} onChange={e=>setFolio(e.target.value)}/></label><label>Fecha del documento (opcional)<input type="date" value={documentDate} onChange={e=>setDocumentDate(e.target.value)}/></label></div>}</>}
   <label>Observaciones (opcional)<textarea maxLength={500} rows={2} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
   {error&&<p role="alert">{error}</p>}
   <button className="btn primary" type="button" disabled={!selected.length} onClick={()=>{try{onSave({indices:selected,review:{decision,document:decision==="justified"?document:"pending",folio:decision==="justified"&&!["pending","not_required"].includes(document)?folio:"",documentDate:decision==="justified"&&!["pending","not_required"].includes(document)?documentDate:"",notes}});}catch(e){setError(e.message);}}}>Confirmar decisión</button>
 </div>;
}
