const isoDay=(date,n=0)=>{
 const d=new Date(date+"T12:00:00Z");
 if(!Number.isFinite(+d))return "";
 d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);
};
const weekday=d=>new Date(d+"T12:00:00Z").getUTCDay();
export function resolveRuledAnchors(observations,weeks=[]){
 // A date has to be supported by actual OCR, never just a position in the table.
 const obs=observations.filter(o=>Number.isInteger(o.row)&&o.date);
 const full=obs.filter(o=>/^\d{4}-\d{2}-\d{2}$/.test(o.date)&&weekday(o.date)>=2&&weekday(o.date)<=5);
 const periods=new Set(full.map(o=>isoDay(o.date,2-weekday(o.date))));
 for(const w of weeks)if(w.startDate&&weekday(w.startDate)===2)periods.add(w.startDate);
 const choices=[];
 for(const start of periods){
   const dates=Array.from({length:4},(_,i)=>isoDay(start,i));
   const candidates=obs.flatMap(o=>{
     const partial=String(o.date).match(/^(\d{1,2})\/(\d{1,2})$/);
     const day=dates.findIndex(d=>o.date===d||(partial&&Number(partial[1])===Number(d.slice(8))&&Number(partial[2])===Number(d.slice(5,7))));
     return day<0?[]:[{...o,date:dates[day],day,partial:o.date!==dates[day]}];
   });
   const selected=[];
   let ambiguous=false;
   for(let day=0;day<4;day++){
     const all=candidates.filter(o=>o.day===day).sort((a,b)=>a.row-b.row);
     if(!all.length)continue;
     // Neighboring overlapping crops are alternative readings of the same written date.
     if(all.at(-1).row-all[0].row>2){ambiguous=true;break;}
     const exact=all.filter(o=>!o.partial);
     const use=exact.length?exact:all;
     const row=use[Math.floor((use.length-1)/2)].row;
     selected.push({row,date:dates[day],day,dateSource:exact.length?"ocr":"calendar_partial",requiresReview:!exact.length,rawDates:[...new Set(all.map(o=>o.raw).filter(Boolean))]});
   }
   if(ambiguous||selected.length<2||selected.some((o,i)=>i>0&&o.row<=selected[i-1].row+1))continue;
   // Out-of-catalog periods need two independent full dates; partial dates alone cannot invent a year.
   const known=weeks.some(w=>w.startDate===start);
   if(!known&&selected.filter(o=>!o.requiresReview).length<2)continue;
   choices.push({start,known,anchors:selected,score:selected.length});
 }
 choices.sort((a,b)=>b.score-a.score||Number(b.known)-Number(a.known));
 if(!choices.length||choices[1]?.score===choices[0].score)return [];
 return choices[0].anchors;
}
export function boundRuledAnchors(anchors,physical){
 // A missing middle date must not cause two days of hours to be assigned to one.
 return anchors.flatMap((a,i)=>{
   const next=anchors[i+1];
   if(next&&next.day===a.day+1&&next.row>a.row)return [{...a,end:next.row}];
   if(a.day===3)return [{...a,end:Math.min(physical,a.row+12)}].filter(o=>o.end>o.row);
   return [];
 });
}
