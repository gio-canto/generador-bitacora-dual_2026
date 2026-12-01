import {useRef,useState} from "react";
export default function ExternalOriginalViewer({item}){
 const [zoom,setZoom]=useState(1),[rotation,setRotation]=useState(0),[ratio,setRatio]=useState(1);
 const viewport=useRef(null);
 if(!item.url)return <p>Vista previa no disponible.</p>;
 if(item.kind!=="image")return <div className="external-pdf-preview"><strong>{item.kind==="docx"?"DOCX":"PDF"}</strong>
 {item.kind==="pdf"&&<iframe title="Vista previa del PDF" src={item.url+"#page="+(item.pageNumber||1)} className="external-pdf-frame"/>}
 <a className="btn" href={item.url} target="_blank" rel="noopener noreferrer">Abrir documento original</a></div>;
 const turned=rotation%180!==0,displayRatio=turned?1/ratio:ratio;
 return <><div className="external-viewer-tools" role="group" aria-label="Controles de imagen">
 <button type="button" className="btn" aria-label="Reducir imagen" disabled={zoom<=1} onClick={()=>setZoom(z=>Math.max(1,z-.5))}>−</button>
 <span aria-live="polite">{Math.round(zoom*100)}%</span>
 <button type="button" className="btn" aria-label="Ampliar imagen" disabled={zoom>=4} onClick={()=>setZoom(z=>Math.min(4,z+.5))}>+</button>
 <button type="button" className="btn" onClick={()=>setRotation(r=>(r+90)%360)}>Girar</button>
 <button type="button" className="btn" onClick={()=>{setZoom(1);setRotation(0);viewport.current?.scrollTo?.({top:0,left:0});}}>Ajustar</button>
 </div><div className="external-image-viewport" tabIndex={0} aria-label="Imagen desplazable" ref={viewport}>
 <div className="external-image-stage" style={{width:zoom*100+"%",aspectRatio:displayRatio}}>
 <img src={item.url} alt={"Fotografía original: "+item.filename} draggable={false} onLoad={e=>{const {naturalWidth:w,naturalHeight:h}=e.currentTarget;if(w&&h)setRatio(w/h);}} style={{width:(turned?100/displayRatio:100)+"%",transform:"translate(-50%,-50%) rotate("+rotation+"deg)"}}/>
 </div></div><p className="external-viewer-hint">Amplía y desplaza la imagen para consultar los datos.</p></>;
}
