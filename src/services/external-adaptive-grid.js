// Coordinates are expressed in canvas pixels. Detection uses a reduced grayscale image.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const average=a=>a.reduce((s,x)=>s+x,0)/a.length;
export function detectAdaptiveGridFromGray(gray,w,h,trace=()=>{}){
 if(w<260||h<260)return null;
 const mid=h*.5,at=(x,y)=>gray[y*w+x];
 function mask(axis){
   const m=new Uint8Array(w*h);
   for(let y=5;y<h-5;y++)for(let x=5;x<w-5;x++){
     const v=at(x,y),a=axis===0?at(x-4,y):at(x,y-4),b=axis===0?at(x+4,y):at(x,y+4);
     if(v<205&&Math.max(a,b)-v>18)m[y*w+x]=1;
   }
   return m;
 }
 const vm=mask(0),scores=[];
 for(let x=4;x<w-4;x++){
   let score=0,slope=0;
   for(let angle=-7;angle<=7;angle++){
     const s=angle*.015;let n=0;
     for(let y=Math.round(h*.26);y<h*.84;y+=2){
       const px=Math.round(x+s*(y-mid));
       if(px>2&&px<w-3&&(vm[y*w+px]||vm[y*w+px-1]||vm[y*w+px+1]))n++;
     }
     if(n>score){score=n;slope=s;}
   }
   scores[x]={x,s:slope,score};
 }
 const peaks=scores.filter((v,x)=>v&&v.score>h*.105&&scores.slice(Math.max(0,x-5),x+6).every(q=>!q||q.score<=v.score)).sort((a,b)=>b.score-a.score);
 const best=[];
 for(const p of peaks){if(!best.some(q=>Math.abs(q.x-p.x)<9))best.push(p);if(best.length>=16)break;}
 best.sort((a,b)=>a.x-b.x);
 let columns=null,grade=-Infinity;
 for(let i=0;i<best.length;i++)for(let j=i+1;j<best.length;j++)for(let k=j+1;k<best.length;k++)for(let l=k+1;l<best.length;l++)for(let m=l+1;m<best.length;m++){
   const c=[best[i],best[j],best[k],best[l],best[m]],span=c[4].x-c[0].x;
   if(span<w*.58)continue;
   const r=c.slice(1).map((p,k)=>(p.x-c[k].x)/span);
   if(r[0]<.05||r[0]>.32||r[1]<.19||r[1]>.65||r[2]<.075||r[2]>.24||r[3]<.12||r[3]>.54)continue;
   const v=c.reduce((s,p)=>s+p.score,0)-Math.abs(r[2]-.13)*h*.2-(m-i-4)*h*.025;
   if(v>grade){columns=c;grade=v;}
 }
 trace("adaptive.columns",{candidates:best,selected:columns});
 if(!columns)return null;
 const hm=mask(1),ref=(columns[0].x+columns[1].x)/2,out=[];
 for(let y=Math.round(h*.19);y<h*.88;y++){
   let score=0,slope=0;
   for(let angle=-9;angle<=9;angle++){
     const s=angle*.01;let hits=0,total=0;
     for(let x=Math.round(columns[0].x+4);x<columns[4].x-4;x+=3){
       const py=Math.round(y+s*(x-ref));if(py<2||py>=h-2)continue;
       total++;if(hm[py*w+x]||hm[(py-1)*w+x]||hm[(py+1)*w+x])hits++;
     }
     const ratio=total?hits/total:0;
     if(ratio>score){score=ratio;slope=s;}
   }
   if(score>.55)out.push({y,s:slope,score});
 }
 const lines=[];
 for(const p of out.sort((a,b)=>b.score-a.score)){if(!lines.some(q=>Math.abs(q.y-p.y)<7))lines.push(p);}
 lines.sort((a,b)=>a.y-b.y);
 let run=[],longest=[];
 for(const p of lines.filter(p=>p.score>=.85)){
   const gap=p.y-(run.at(-1)?.y??p.y);
   if(run.length&&(gap<6||gap>h*.027))run=[];
   run.push(p);if(run.length>longest.length)longest=run.slice();
 }
 if(longest.length>=12){
   trace("adaptive.rows",{format:"ruled",lines,candidate:longest});
   return {format:"ruled",columns,lines:longest.slice(1),header:longest[0],mid,ref,width:w,height:h};
 }
 const strong=lines.filter(p=>p.score>=.68);
 let selected=null,quality=-Infinity;
 for(let a=0;a<strong.length;a++)for(let b=a+1;b<strong.length;b++){
   const start=strong[a],gap=strong[b].y-start.y;
   if(gap<h*.045||gap>h*.19||start.y<h*.22||start.y>h*.49)continue;
   const header=strong.slice(0,a).filter(x=>start.y-x.y>=h*.007&&start.y-x.y<gap*.55).at(-1);
   if(!header)continue;
   const body=[start,strong[b]];
   for(let n=2;n<=4;n++){
     const target=start.y+gap*n;
     const next=strong.filter(p=>p.y>body.at(-1).y&&Math.abs(p.y-target)<gap*.23).sort((x,y)=>(Math.abs(x.y-target)/gap-x.score*.1)-(Math.abs(y.y-target)/gap-y.score*.1))[0];
     if(!next)break;body.push(next);
   }
   if(body.length!==5||body[4].y>h*.86)continue;
   const gaps=body.slice(1).map((x,i)=>x.y-body[i].y),mean=average(gaps);
   const error=average(gaps.map(x=>Math.abs(x-mean)/mean));
   if(error>.19)continue;
   const value=average(body.map(p=>p.score))+header.score*.15-error*2;
   if(value>quality){quality=value;selected={body,header};}
 }
 trace("adaptive.rows",{format:"printed",lines,candidate:selected});
 return selected?{format:"printed",columns,lines:selected.body,header:selected.header,mid,ref,width:w,height:h}:null;
}
export function detectAdaptiveExternalGrid(canvas,trace=()=>{}){
 const w=canvas?.width||0,h=canvas?.height||0;
 if(Math.min(w,h)<350)return null;
 let source;
 try{source=canvas.getContext("2d",{willReadFrequently:true})?.getImageData(0,0,w,h)?.data;}catch{return null;}
 if(!source||source.length<w*h*4)return null;
 const scale=Math.min(1,800/Math.max(w,h)),nw=Math.round(w*scale),nh=Math.round(h*scale),gray=new Uint8Array(nw*nh);
 const sx=w/nw,sy=h/nh;
 for(let y=0;y<nh;y++)for(let x=0;x<nw;x++){
   let value=0;
   for(const dy of [.25,.75])for(const dx of [.25,.75]){
     const p=(Math.min(h-1,Math.floor((y+dy)*sy))*w+Math.min(w-1,Math.floor((x+dx)*sx)))*4;
     value+=source[p]*.299+source[p+1]*.587+source[p+2]*.114;
   }
   gray[y*nw+x]=Math.round(value/4);
 }
 const grid=detectAdaptiveGridFromGray(gray,nw,nh,trace);
 return grid?{...grid,sourceWidth:w,sourceHeight:h,sx,sy}:null;
}
function intersection(c,l,g){
 const x=(c.x+c.s*(l.y-g.mid-l.s*g.ref))/(1-c.s*l.s);
 return {x,y:l.y+l.s*(x-g.ref)};
}
export function adaptiveCellQuad(g,column,from,to=from+1){
 if(!g||column<0||column>3||from<0||to<=from||to>=g.lines.length)return null;
 const a=g.columns[column],b=g.columns[column+1],top=g.lines[from],bottom=g.lines[to];
 return [intersection(a,top,g),intersection(b,top,g),intersection(b,bottom,g),intersection(a,bottom,g)].map(q=>({x:q.x*g.sx,y:q.y*g.sy}));
}
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
function point(q,u,v){return mix(mix(q[0],q[1],u),mix(q[3],q[2],u),v);}
const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function adaptiveCellWords(blocks,quad){
 if(!quad)return "";
 const words=[];
 const visit=v=>{
   if(!v)return;if(Array.isArray(v)){v.forEach(visit);return;}
   const children=["blocks","paragraphs","lines","words"].filter(k=>Array.isArray(v[k]));
   if(children.length){children.forEach(k=>visit(v[k]));return;}
   if(!v.bbox||!v.text)return;
   const x=(v.bbox.x0+v.bbox.x1)/2,y=(v.bbox.y0+v.bbox.y1)/2;
   if(!Number.isFinite(x+y))return;
   const cross=(a,b)=>(b.x-a.x)*(y-a.y)-(b.y-a.y)*(x-a.x);
   if(quad.every((p,i)=>cross(p,quad[(i+1)%4])>=-2)){
     const slope=(quad[1].y-quad[0].y)/Math.max(1,quad[1].x-quad[0].x);
     words.push({x,y:y-slope*(x-quad[0].x),text:v.text});
   }
 };
 visit(blocks);words.sort((a,b)=>a.y-b.y||a.x-b.x);
 const groups=[],tol=Math.max(5,Math.min(14,length(quad[0],quad[3])*.065));
 for(const word of words){let g=groups.at(-1);if(!g||Math.abs(word.y-g.y)>tol){g={y:word.y,words:[]};groups.push(g);}g.words.push(word);}
 return groups.map(g=>g.words.sort((a,b)=>a.x-b.x).map(w=>w.text).join(" ")).join("\n");
}
export function rectifyAdaptiveCell(canvas,quad,{scale=2,stripRules=false,localContrast=false}={}){
 if(!quad)return null;
 const width=Math.max(1,Math.round((length(quad[0],quad[1])+length(quad[3],quad[2]))/2)),height=Math.max(1,Math.round((length(quad[0],quad[3])+length(quad[1],quad[2]))/2));
 if(width<8||height<5)return null;
 const padX=Math.min(.10,Math.max(.008,3/width)),padY=Math.min(.13,Math.max(.006,2/height));
 const left=clamp(Math.floor(Math.min(...quad.map(p=>p.x))),0,canvas.width-1),top=clamp(Math.floor(Math.min(...quad.map(p=>p.y))),0,canvas.height-1);
 const right=clamp(Math.ceil(Math.max(...quad.map(p=>p.x))),left+1,canvas.width),bottom=clamp(Math.ceil(Math.max(...quad.map(p=>p.y))),top+1,canvas.height),sw=right-left,sh=bottom-top;
 let source;
 try{source=canvas.getContext("2d",{willReadFrequently:true}).getImageData(left,top,sw,sh).data;}catch{return null;}
 if(!source)return null;
 const crop=document.createElement("canvas");crop.width=Math.min(2200,Math.max(20,Math.round(width*scale)));crop.height=Math.min(2200,Math.max(20,Math.round(height*scale)));
 const ctx=crop.getContext("2d",{willReadFrequently:true});if(!ctx?.createImageData)return null;
 const pixels=ctx.createImageData(crop.width,crop.height),out=pixels.data,gray=new Uint8Array(crop.width*crop.height);
 for(let y=0;y<crop.height;y++)for(let x=0;x<crop.width;x++){
   const q=point(quad,padX+(1-2*padX)*(x+.5)/crop.width,padY+(1-2*padY)*(y+.5)/crop.height);
   const ix=Math.round(q.x)-left,iy=Math.round(q.y)-top,idx=y*crop.width+x;
   let v=255;if(ix>=0&&iy>=0&&ix<sw&&iy<sh){const i=(iy*sw+ix)*4;v=Math.round(source[i]*.299+source[i+1]*.587+source[i+2]*.114);}
   gray[idx]=v;
 }
 const hist=new Uint32Array(256);for(const v of gray)hist[v]++;
 let seen=0,bg=255;for(let v=0;v<256;v++){seen+=hist[v];if(seen>=gray.length*.85){bg=v;break;}}
 const factor=255/Math.max(100,bg);
 for(let i=0;i<gray.length;i++)gray[i]=clamp(Math.round(gray[i]*factor),0,255);
 if(localContrast){
   // Per-band background estimate for shadows and paper folds; only darken existing ink.
   const band=Math.max(12,Math.round(crop.height/30)),w=crop.width,h=crop.height;
   for(let y0=0;y0<h;y0+=band){
     const y1=Math.min(h,y0+band),counts=new Uint32Array(256);
     for(let y=y0;y<y1;y++)for(let x=0;x<w;x++)counts[gray[y*w+x]]++;
     let n=0,background=255;
     for(let k=0;k<256;k++){n+=counts[k];if(n>=w*(y1-y0)*.85){background=k;break;}}
     if(background<85)continue;
     for(let y=y0;y<y1;y++)for(let x=0;x<w;x++){const i=y*w+x;gray[i]=clamp(Math.round(255-(background-gray[i])*1.65),0,255);}
   }
 }
 if(stripRules){
   const erase=[];for(let y=0;y<crop.height;y++){
     let dark=0;for(let x=0;x<crop.width;x++)if(gray[y*crop.width+x]<125)dark++;
     if(dark>crop.width*.67)erase.push(y);
   }
   for(const y of erase)for(let x=0;x<crop.width;x++)gray[y*crop.width+x]=255;
 }
 for(let i=0;i<gray.length;i++){out[i*4]=out[i*4+1]=out[i*4+2]=gray[i];out[i*4+3]=255;}
 ctx.putImageData(pixels,0,0);return crop;
}
export function adaptiveCellHasInk(canvas,quad){
 const crop=rectifyAdaptiveCell(canvas,quad,{scale:1,stripRules:true});if(!crop)return false;
 const {width:w,height:h}=crop;let dark=0;
 try{const p=crop.getContext("2d").getImageData(0,0,w,h).data;for(let i=0;i<p.length;i+=4)if(p[i]<155)dark++;}finally{crop.width=1;crop.height=1;}
 return dark/(w*h)>.025;
}
