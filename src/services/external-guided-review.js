const work=d=>["laboral","evento"].includes(d.status);
export const reviewSteps=["Documento original","Datos pendientes","Datos reconocidos","Resumen"];
export function reviewIssues(form={},week,meta={}){
 const issues=[],add=(group,label,day=null)=>issues.push({group,label,day});
 if(!form.studentId||!form.name?.trim())add("student","Alumno no identificado");
 else if(meta.automatic?.student?.id===form.studentId&&form.name===meta.automatic?.detected?.name&&meta.documentTrace?.some(t=>t.stage==="student.fuzzy"))add("student","Nombre reconocido por similitud; comprobar");
 if(!form.company?.trim()||(meta.companyResolution?.needsReview&&form.company===meta.companyResolution.company))add("company","Empresa por verificar");
 else if(meta.companyResolution?.method==="alias_or_ocr"&&form.company===meta.companyResolution.company)add("company","Empresa recuperada por equivalencia; comprobar");
 if(!week)add("week","Semana no identificada");
 else if(week.closedAt)add("week","Semana cerrada");
 for(let i=0;i<4;i++){
   const d=form.days?.[i]||{};
   const expected=week?.startDate?new Date(week.startDate+"T12:00:00Z"):null;
   if(expected)expected.setUTCDate(expected.getUTCDate()+i);
   if(!d.date)add("day","Fecha pendiente",i);
   else if(expected&&Number.isFinite(+expected)&&d.date!==expected.toISOString().slice(0,10))add("day","Fecha distinta de la semana",i);
   if(meta.trace?.some(t=>t.stage==="adaptive.date_recovered"&&(!t.details?.page||t.details.page===meta.pageNumber)&&t.details.date===d.date))add("day","Fecha inferida; verificar",i);
   if(!d.status)add("day","Estado sin clasificar",i);
   if(work(d)&&(!d.start||!d.end||!(Number(d.hours)>0)||Number(d.hours)>24))add("day","Horario incompleto",i);
   if(d.status==="evento"&&(!d.reasonCode||d.reasonCode==="0"))add("day","Evento pendiente",i);
   if(d.needsReview)add("day","Lectura ambigua",i);
   if(work(d)&&!d.activity?.trim())add("day","Actividades no recuperadas",i);
 }
 return issues;
}
export const reviewHours=form=>(form.days||[]).reduce((sum,d)=>sum+(work(d)&&Number(d.hours)>0&&Number(d.hours)<=24?Number(d.hours):0),0);
