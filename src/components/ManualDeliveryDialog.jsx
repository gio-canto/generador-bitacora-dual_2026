import {weeklyJourneyDays,WEEKLY_JOURNEY_OPTIONS} from "../services/weekly-absence.js";
import {eventsForSchool,specialEventByCode,EVENT_PHASE_LABELS} from "../services/special-events.js";
import { useEffect, useRef, useState } from "react";
import {
  MANUAL_DAYS, blankManualDays, manualDaysFromStatistics,
  reasonsForStatus, buildManualStatistics,
} from "../services/manual-statistics.js";

export default function ManualDeliveryDialog({
  student, school, week, previous, initialStatus, onCancel, onSave, onSkip, batchProgress,
}) {
  const [status, setStatus] = useState(initialStatus ||
    (["entregado", "entregado_tarde", "no_entregado"].includes(previous?.status) ?
      previous.status : "entregado"));
  const [usageSource, setUsageSource] = useState(previous?.usageSource ||
    (previous?.matrixVersion > 0 ? "generator" : ""));
  const [days, setDays] = useState(() => previous?.statistics ?
    manualDaysFromStatistics(previous.statistics) : blankManualDays());
  const [error, setError] = useState("");
  const [weeklyStatus,setWeeklyStatus]=useState("");
  const [weeklyReason,setWeeklyReason]=useState("");
  const panelRef = useRef(null);
  const errorRef = useRef(null);
  const hasCaptured = days.some(day => day.status);

  useEffect(() => {
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = event => {
      if (event.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKeyDown);
    panelRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = original;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onCancel]);

  const changeDay = (index, change) => {
    setDays(current => current.map((entry, i) =>
      i === index ? { ...entry, ...change } : entry));
    setError("");
  };
  const applyWeeklyAbsence=()=>{
    try{setDays(weeklyJourneyDays(weeklyStatus,weeklyReason));setWeeklyStatus("");setWeeklyReason("");setError("");}
    catch(error){setError(error.message);}
  };
  const clearDays = () => {
    if (!hasCaptured || window.confirm("¿Borrar las jornadas capturadas?")) {
      setDays(blankManualDays());
      setError("");
    }
  };

  const save = event => {
    event.preventDefault();
    try {
      if (status !== "no_entregado" && !usageSource)
        throw new Error("Selecciona cómo se elaboró la bitácora.");
      const statistics = buildManualStatistics(days);
      onSave({ status, usageSource: usageSource || "unknown", statistics });
    } catch (err) {
      setError(err?.message || "Revisa los datos de las jornadas.");
      requestAnimationFrame(() => errorRef.current?.scrollIntoView({block:"nearest"}));
    }
  };

  return (
    <div className="delivery-manual-overlay" role="presentation">
      <section
        ref={panelRef} tabIndex={-1}
        className="delivery-manual-card" role="dialog" aria-modal="true"
        aria-labelledby="delivery-manual-title"
      >
        <div className="delivery-manual-heading">
          <div>
            <span className="delivery-kicker">{batchProgress ? "Captura de jornadas · "+batchProgress.position+" de "+batchProgress.total : "Registro de entrega"}</span>
            <h2 id="delivery-manual-title">{student.name}</h2>
            <p>{week.label} · {student.specialty}</p>
          </div>
          <button type="button" className="btn" onClick={onCancel} aria-label="Cerrar registro manual">
            Cerrar
          </button>
        </div>
        <form onSubmit={save} className="delivery-manual-form">
          <div className="delivery-manual-scroll">
            <div className="delivery-manual-main">
              <label className="delivery-field">
                <span>Estado de entrega</span>
                <select value={status} onChange={event=>setStatus(event.target.value)}>
                  <option value="entregado">Entregado a tiempo</option>
                  <option value="entregado_tarde">Entregado a destiempo</option>
                  <option value="no_entregado">No entregado</option>
                </select>
              </label>
              <label className="delivery-field">
                <span>Método de elaboración</span>
                <select value={usageSource} onChange={event=>setUsageSource(event.target.value)}
                  required={status !== "no_entregado"}>
                  <option value="">Sin identificar</option>
                  <option value="generator">Generador de Bitácora Dual</option>
                  <option value="other">Otro método</option>
                </select>
              </label>
            </div>
            <div className="delivery-manual-section-heading">
              <div>
                <h3>Horas y jornadas</h3>
                <p>Registra martes a viernes. Si todavía no tienes esos datos, puedes guardar la entrega sin completarlos.</p>
              </div>
              {hasCaptured && <button className="btn" type="button" onClick={clearDays}>Limpiar jornadas</button>}
            </div>
            <section className="weekly-absence" aria-label="Captura semanal rápida">
              <div className="weekly-absence-heading">
                <strong>Aplicar a toda la semana</strong>
                <small>Captura las cuatro jornadas con un solo motivo.</small>
              </div>
              <div className="weekly-absence-options">
                {WEEKLY_JOURNEY_OPTIONS.map(option=><button key={option.status} type="button"
                  className="weekly-absence-option" data-kind={option.icon} aria-label={option.manualTitle}
                  aria-pressed={weeklyStatus===option.status} aria-expanded={weeklyStatus===option.status}
                  aria-controls="manual-weekly-absence"
                  onClick={()=>{setWeeklyStatus(current=>current===option.status?"":option.status);setWeeklyReason("");setError("");}}>
                  <span className="weekly-absence-icon" aria-hidden="true"/>
                  <span className="weekly-absence-option-copy"><strong>{option.manualTitle}</strong><small>{option.description}</small></span>
                  <span className="weekly-absence-indicator" aria-hidden="true"/>
                </button>)}
              </div>
              {WEEKLY_JOURNEY_OPTIONS.filter(option=>days.every(d=>d.status===option.status)).map(option=>
                <small className="weekly-absence-summary" role="status" key={option.status}>Las cuatro jornadas están registradas como {option.status==="falta"?"falta":"sin labores"}.</small>)}
              <div className="weekly-absence-fields" id="manual-weekly-absence" hidden={!weeklyStatus}>
                <label htmlFor="manual-weekly-reason">{WEEKLY_JOURNEY_OPTIONS.find(option=>option.status===weeklyStatus)?.manualQuestion}</label>
                <div className="weekly-absence-select"><select id="manual-weekly-reason" value={weeklyReason} onChange={e=>setWeeklyReason(e.target.value)}>
                  <option value="">Selecciona el motivo…</option>
                  {reasonsForStatus(weeklyStatus).map(r=><option key={r.id} value={String(r.code)}>{r.label}</option>)}
                  <option value="63">Otro motivo</option>
                </select></div>
                <button type="button" className="btn primary" disabled={!weeklyReason} onClick={applyWeeklyAbsence}>Aplicar a los cuatro días</button>
              </div>
            </section>
            <div className="delivery-manual-days">
              {MANUAL_DAYS.map((day, index) => (
                <div className="delivery-manual-day" key={day}>
                  <strong>{day}</strong>
                  <label className="delivery-field">
                    <span>Jornada</span>
                    <select value={days[index].status}
                      aria-label={day + " · jornada"}
                      onChange={event => changeDay(index, {
                        status:event.target.value, hours:"", reasonCode:"0",eventPhase:"no_aplica",eventDiscipline:"No aplica",eventMode:"con",eventResult:"",
                      })}>
                      <option value="">Sin capturar</option>
                      <option value="laboral">Con labores</option>
                      <option value="falta">Falta</option>
                      <option value="sin_labores">Sin labores</option>
                      <option value="inhabil">Día inhábil</option>
                      <option value="evento">Evento especial</option>
                    </select>
                  </label>
                  {(days[index].status === "laboral" || (days[index].status === "evento" && days[index].eventMode === "con")) && (
                    <label className="delivery-field">
                      <span>Horas realizadas</span>
                      <input type="number" min="0.0166667" max="24" step="any"
                        inputMode="decimal" value={days[index].hours}
                        aria-label={day + " · horas"}
                        onChange={event=>changeDay(index, {hours:event.target.value})}
                        placeholder="4"/>
                    </label>
                  )}
                  {days[index].status === "evento" && (
                    <>
                      <label className="delivery-field"><span>Evento</span>
                        <select value={days[index].reasonCode==="0"?"":days[index].reasonCode} aria-label={day+" · evento"}
                          onChange={e=>{const selected=specialEventByCode(Number(e.target.value));
                            changeDay(index,{reasonCode:e.target.value||"0",eventPhase:selected?.phases?.[0]||"no_aplica",
                              eventDiscipline:selected?.disciplines?.[0]||"No aplica",eventMode:"con",eventResult:"",hours:""});}}>
                          <option value="">Selecciona evento…</option>
                          {eventsForSchool(school).map(item=><option key={item.id} value={String(item.code)}>{item.label}</option>)}
                        </select>
                      </label>
                      {specialEventByCode(days[index].reasonCode) && (
                        <>
                          <label className="delivery-field"><span>Fase</span>
                            <select value={days[index].eventPhase} aria-label={day+" · fase"} onChange={e=>changeDay(index,{eventPhase:e.target.value})}>
                              {specialEventByCode(days[index].reasonCode).phases.map(x=>
                                <option key={x} value={x}>{EVENT_PHASE_LABELS[x]||x}</option>)}
                            </select>
                          </label>
                          <label className="delivery-field"><span>Disciplina</span>
                            {Number(days[index].reasonCode)===63 ?
                              <input value={days[index].eventDiscipline} aria-label={day+" · disciplina"}
                                onChange={e=>changeDay(index,{eventDiscipline:e.target.value})}/> :
                              <select value={days[index].eventDiscipline} aria-label={day+" · disciplina"}
                                onChange={e=>changeDay(index,{eventDiscipline:e.target.value})}>
                                {specialEventByCode(days[index].reasonCode).disciplines.map(x=>
                                  <option key={x} value={x}>{x}</option>)}
                              </select>}
                          </label>
                        </>
                      )}
                      <label className="delivery-field"><span>Lugar o resultado obtenido (opcional)</span>
                        <input type="text" maxLength={120} value={days[index].eventResult||""}
                          aria-label={day+" · resultado obtenido"}
                          placeholder="Ej. 1.er lugar, finalista o participación"
                          onChange={e=>changeDay(index,{eventResult:e.target.value})}/>
                      </label>
                    </>
                  )}
                  {["falta","sin_labores"].includes(days[index].status) && (
                    <label className="delivery-field">
                      <span>Motivo</span>
                      <select value={days[index].reasonCode}
                        aria-label={day + " · motivo"}
                        onChange={event=>changeDay(index, {reasonCode:event.target.value})}>
                        <option value="0">Sin clasificar</option>
                        {reasonsForStatus(days[index].status).map(reason=>
                          <option key={reason.id} value={String(reason.code)}>{reason.label}</option>)}
                        {days[index].status==="falta" && days[index].reasonCode !== "0" &&
                          !reasonsForStatus("falta").some(reason=>String(reason.code)===days[index].reasonCode) &&
                          days[index].reasonCode!=="63" &&
                          <option value={days[index].reasonCode}>Motivo histórico · código {days[index].reasonCode}</option>}
                        <option value="63">Otro motivo</option>
                      </select>
                    </label>
                  )}
                </div>
              ))}
            </div>
            {status === "no_entregado" && (
              <p className="delivery-manual-note">Las jornadas se pueden registrar aunque la bitácora no haya sido entregada. Su estado seguirá siendo «No entregado».</p>
            )}
            {error && <p className="ds-error" role="alert" ref={errorRef}>{error}</p>}
          </div>
          <div className="delivery-manual-actions">
            <button type="button" className="btn" onClick={onCancel}>
              {batchProgress ? "Terminar" : "Cancelar"}
            </button>
            {batchProgress && <button type="button" className="btn" onClick={() => {
              if (hasCaptured && !window.confirm("¿Omitir este alumno sin guardar los cambios?")) return;
              onSkip?.();
            }}>Omitir alumno</button>}
            <button type="submit" className="btn primary">
              {batchProgress ? (batchProgress.remaining > 1 ? "Guardar y siguiente" : "Guardar y finalizar") : "Guardar registro"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
