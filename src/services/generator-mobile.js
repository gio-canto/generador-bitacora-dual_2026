/**
 * v0.58 — Adaptive Glass presentation for the existing generator.
 * IMPORTANT: never clone a form field, step panel, profile or saved record.
 * Both presentations own exactly the same editor DOM and storage.
 */
import { getGeneratorGreeting } from "./generator-greeting.js";
import { startGeneratorMobileAvatar } from "../components/GeneratorMobileAvatar.jsx";

const VIEW_NAMES = ["home", "capture", "history", "profile", "more"];
// La presentación depende del ancho real de pantalla, nunca de una preferencia heredada.
function currentBreakpoint() {
  return typeof matchMedia === "function"
    ? matchMedia("(max-width: 760px)")
    : { matches: typeof innerWidth === "number" && innerWidth <= 760 };
}
function displayDate(value, index) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return `Día ${index + 1}`;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);
  return new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric" }).format(date);
}

export function startGeneratorMobile() {
  const shell = document.querySelector(".shell");
  const mobile = document.getElementById("generatorMobileUi");
  if (!shell || !mobile) return () => {};

  const history = document.getElementById("homeHistoryDisclosure");
  const profile = document.getElementById("profileSlot");
  const historyTarget = document.getElementById("gmHistoryTarget");
  const profileTarget = document.getElementById("gmProfileTarget");
  // Moving these *same nodes* keeps React's profile root, legacy event handlers,
  // and the saved-record renderer attached. Never use innerHTML to copy them.
  const slots = [history, profile].filter(Boolean).map((element) => {
    const anchor = document.createComment("generator mobile original position");
    element.parentNode.insertBefore(anchor, element);
    return { element, anchor };
  });
  // La primera vista es Inicio, aunque el borrador siga disponible en Capturar.
  const breakpoint = currentBreakpoint();
  let active = false;
  let view = "home";
  let chosenDay = 0;
  const stopAvatar = startGeneratorMobileAvatar();

  // The welcome is local to this device and refreshes at midnight, on focus
  // and after returning from a suspended PWA. Never persist the time/message.
  function updateGreeting() {
    const greeting = getGeneratorGreeting();
    const heading = document.getElementById("gmHomeTitle");
    const description = document.getElementById("gmGreetingDescription");
    const home = mobile.querySelector(".gm-home");
    if (heading) heading.textContent = greeting.title;
    if (description) description.textContent = greeting.subtitle;
    if (home) home.dataset.greeting = greeting.kind;
  }
  updateGreeting();
  const greetingTimer = window.setInterval(updateGreeting, 60000);
  const onVisible = () => { if (!document.hidden) updateGreeting(); };
  window.addEventListener("focus", updateGreeting);
  document.addEventListener("visibilitychange", onVisible);

  const query = (selector) => document.querySelector(selector);
  const dayHost = document.getElementById("days");
  const dayTabs = document.getElementById("generatorMobileDayTabs");
  const weekPanel = query('.step-panel[data-step="2"]');
  const weekSection = document.getElementById("weekDate")?.closest(".section");
  const workspace = query(".workspace");
  let phase = "week", weekMode = "laboral", areaTouched = false, hoursTouched = false, detailsOpen = false, busy = false;
  let editingResponsibilities = false;
  const weekControls = document.createElement("div");
  weekControls.className = "gm-guided-week";
  weekControls.innerHTML = `<label for="gmWeekMode">¿Cómo fue tu semana?</label>
    <select id="gmWeekMode"><option value="laboral">Registrar día por día</option><option value="falta">Falté toda la semana</option><option value="sin_labores">No laboré toda la semana</option></select>
    <div class="gm-week-area"><label for="gmWeekArea">Área para toda la semana</label><input id="gmWeekArea" list="gmWeekAreaOptions" maxlength="150" placeholder="Selecciona o escribe tu área"><datalist id="gmWeekAreaOptions"></datalist><small>Puedes cambiarla en una jornada si es necesario.</small></div>`;
  weekSection?.querySelector(".fields")?.before(weekControls);
  const footer = document.createElement("div");
  footer.className = "gm-guided-footer";
  footer.innerHTML = `<div class="gm-guided-progress"><span id="gmGuidedLabel"></span><button type="button" id="gmCaptureExit">Salir</button></div><div class="gm-guided-buttons"><button type="button" id="gmCaptureBack" class="btn">Atrás</button><button type="button" id="gmCaptureNext" class="btn primary">Continuar</button></div><button type="button" id="gmCaptureSave" class="btn" hidden>Guardar registro</button>`;
  workspace?.append(footer);
  const modeInput = weekControls.querySelector("#gmWeekMode"), areaInput = weekControls.querySelector("#gmWeekArea");
  const back = footer.querySelector("#gmCaptureBack"), next = footer.querySelector("#gmCaptureNext"), save = footer.querySelector("#gmCaptureSave");
  const authorityPanel = query('.step-panel[data-step="3"]');
  const authoritySummary = document.createElement("div");
  authoritySummary.className = "gm-authority-summary";
  authoritySummary.innerHTML = '<div class="gm-authority-list"></div><button type="button" class="btn gm-edit-authorities">Editar responsables</button>';
  authorityPanel?.querySelector(".section")?.before(authoritySummary);
  const activePanel = () => query(".step-panel.active");
  const dayCards = () => [...(dayHost?.querySelectorAll(":scope > .day-card") || [])];
  const resetScroll = () => { const panel = activePanel(); if(panel) panel.scrollTop = 0; };
  function refreshWeekControls() {
    const info = window.bitacoraMobileWeekInfo?.();
    if (!info) return;
    weekPanel.dataset.gmWaiting = String(info.waiting);
    const options = weekControls.querySelector("datalist");
    options.replaceChildren(...info.areas.map(area=>{const o=document.createElement("option");o.value=area;return o;}));
    if(!areaTouched) areaInput.value=info.area;
  }
  function renderGuided() {
    if (!active) return;
    const step = Number(activePanel()?.dataset.step || 0);
    if (step === 2) {
      weekPanel.dataset.gmPhase = phase;
      weekPanel.dataset.gmMode = weekMode;
      modeInput.value=weekMode;
      refreshWeekControls();
    }
    if (step === 3) {
      authorityPanel.dataset.gmEditing = String(editingResponsibilities);
      const list = authoritySummary.querySelector(".gm-authority-list");
      const items = [["Elaboró","elaboroName"],["Visto bueno","voboName"],["Autorizó","autorizoName"],["Instructor","instructorName"]];
      list.replaceChildren(...items.filter(([,id])=>id!=="instructorName"||query("#instructorEnabled")?.checked).filter(([,id])=>id!=="autorizoName"||!window.bitacoraMobileWeekInfo?.()?.waiting).map(([label,id])=>{const row=document.createElement("div");const small=document.createElement("small"),strong=document.createElement("strong");small.textContent=label;strong.textContent=query("#"+id)?.value||"Por completar";row.append(small,strong);return row;}));
    }
    const cards=dayCards();
    const label=footer.querySelector("#gmGuidedLabel");
    label.textContent=step===2&&phase==="days"?`Jornada ${chosenDay+1} de ${cards.length}`:`Paso ${step+1} de 5`;
    back.hidden=step===0;save.hidden=step!==4;
    next.textContent=step===4?"Descargar PDF":step===3?"Revisar bitácora":step===2&&phase==="weekly"?"Aplicar y continuar":"Continuar";
    if(step===2&&phase==="days"&&cards[chosenDay]) {
      const card=cards[chosenDay];
      if(!card.querySelector(".gm-day-intro")){
        const intro=document.createElement("div");intro.className="gm-day-intro";
        const title=document.createElement("h3");const date=card.querySelector('[data-key="date"]')?.value;
        title.textContent=date?new Intl.DateTimeFormat("es-MX",{weekday:"long",day:"numeric",month:"long"}).format(new Date(date+"T12:00:00")):displayDate(date,chosenDay);
        const edit=document.createElement("button");edit.type="button";edit.className="btn gm-day-details";edit.textContent="Horario y área";
        edit.addEventListener("click",()=>{detailsOpen=!detailsOpen;renderGuided();});
        intro.append(title,edit);card.prepend(intro);
      }
      card.dataset.gmDetails=String(detailsOpen);
      card.querySelector(".gm-day-details").setAttribute("aria-expanded",String(detailsOpen));
    }
  }
  modeInput.addEventListener("change",()=>{weekMode=modeInput.value;renderGuided();});
  areaInput.addEventListener("input",()=>{areaTouched=true;});
  const markHoursTouched=()=>{hoursTouched=true;};
  for(const id of ["defaultStart","defaultEnd"]) query("#"+id)?.addEventListener("input",markHoursTouched);
  authoritySummary.querySelector("button").addEventListener("click",()=>{editingResponsibilities=!editingResponsibilities;renderGuided();});
  footer.querySelector("#gmCaptureExit").addEventListener("click",()=>changeView("home"));
  save.addEventListener("click",()=>query("#mobileSave")?.click());
  back.addEventListener("click",()=>{
    const step=Number(activePanel()?.dataset.step);
    if(step===2 && phase==="days" && chosenDay>0){chosenDay--;detailsOpen=false;updateDayTabs();}
    else if(step===2 && phase!=="week"){phase="week";renderGuided();}
    else activePanel()?.querySelector(".wizard-prev")?.click();
    resetScroll();
  });
  next.addEventListener("click",async()=>{
    if(busy)return;busy=true;next.disabled=true;
    try {
      const panel=activePanel(), step=Number(panel?.dataset.step);
      if(step===4){query("#mobilePdf")?.click();return;}
      if(step!==2){
        if(step===3 && !window.bitacoraValidateAuthorities?.()?.ok){editingResponsibilities=true;renderGuided();}
        panel?.querySelector(".wizard-next")?.click();return;
      }
      if(phase==="week"){
        const info=window.bitacoraMobileWeekInfo?.();
        if(info?.waiting){
          const result=await window.bitacoraGenerateMobileWeek?.({});
          if(result && Number(activePanel()?.dataset.step)===2){phase="waiting";renderGuided();resetScroll();}
          return;
        }
        const result=await window.bitacoraGenerateMobileWeek?.({mobileArea:weekMode==="laboral"&&areaTouched?areaInput.value.trim():undefined,mobileNoWork:weekMode!=="laboral",mobileHours:weekMode==="laboral"&&hoursTouched});
        if(!result)return;
        areaTouched=false;hoursTouched=false;
        if(weekMode==="laboral"){phase="days";chosenDay=0;detailsOpen=false;updateDayTabs();}
        else {
          phase="weekly";renderGuided();
          dayHost?.querySelector(`[data-weekly-status="${weekMode}"][aria-pressed="false"]`)?.click();
        }
      } else if(phase==="weekly"){
        const apply=query("#weeklyAbsenceApply");
        if(!apply||apply.disabled){window.bitacoraAlert?.("Selecciona el motivo","Elige un motivo para las cuatro jornadas antes de continuar.");return;}
        if(dayCards().some(c=>c.querySelector('[data-key="activity"]')?.value.trim()) &&
          !(await window.bitacoraConfirm?.("¿Aplicar a las cuatro jornadas?","Se sustituirán las actividades actuales por el motivo elegido.","Aplicar","Cancelar")))return;
        apply.click();
      } else if(phase==="days"){
        const card=dayCards()[chosenDay];
        if(card && !card.querySelector('[data-key="activity"]')?.value.trim() && card.querySelector('[data-key="status"]')?.value!=="inhabil"){
          window.bitacoraAlert?.("Completa esta jornada","Escribe la actividad o el motivo antes de continuar.");return;
        }
        if(chosenDay<dayCards().length-1){chosenDay++;detailsOpen=false;updateDayTabs();}
        else {
          const validation=window.bitacoraValidateWeek?.();
          if(validation&&!validation.ok){const match=validation.title?.match(/(?:día|jornada) (\d+)/);if(match){chosenDay=Number(match[1])-1;detailsOpen=true;updateDayTabs();}}
          panel.querySelector(".wizard-next")?.click();
        }
      } else panel.querySelector(".wizard-next")?.click();
      renderGuided();resetScroll();
    } finally {busy=false;next.disabled=false;}
  });
  const onWeeklyApplied=()=>{if(active&&phase==="weekly"){phase="week";weekPanel?.querySelector(".wizard-next")?.click();}};
  window.addEventListener("bitacora-weekly-journeys-applied",onWeeklyApplied);
  const updateProgress = () => {
    const percent = document.getElementById("wizardPct")?.textContent || "20%";
    const number = Number.parseInt(percent, 10) || 20;
    const step = Math.max(1, Math.min(5, Math.round(number / 20)));
    const pct = mobile.querySelector("#gmProgressPercentage");
    const label = mobile.querySelector("#gmProgressStep");
    const bar = mobile.querySelector("#gmProgressBar");
    if (pct) pct.textContent = percent;
    if (label) label.textContent = `Paso ${step} de 5 · ${["Datos escolares", "Alumno y empresa", "Semana", "Responsables", "Revisión y PDF"][step - 1]}`;
    if (bar) bar.style.width = `${number}%`;
    const title = mobile.querySelector("#gmDraftStatus");
    const saved = document.getElementById("saveState")?.textContent?.trim();
    if (title) title.textContent = saved || "Borrador de bitácora";
  };
  const progressObserver = new MutationObserver(updateProgress);
  const stepPercent = document.getElementById("wizardPct");
  if (stepPercent) progressObserver.observe(stepPercent, { childList: true, characterData: true, subtree: true });
  const saveState = document.getElementById("saveState");
  if (saveState) progressObserver.observe(saveState, { childList: true, characterData: true, subtree: true });

  function updateDayTabs() {
    if (!dayHost || !dayTabs) return;
    const days = [...dayHost.querySelectorAll(":scope > .day-card")];
    dayTabs.replaceChildren();
    if (!days.length) {
      dayTabs.hidden = true;
      renderGuided();return;
    }
    dayTabs.hidden = !active;
    chosenDay = Math.max(0, Math.min(chosenDay, days.length - 1));
    days.forEach((card, index) => {
      card.classList.toggle("gm-selected-day", index === chosenDay);
      const date = card.querySelector('input[data-key="date"]')?.value;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "gm-day-button" + (index === chosenDay ? " active" : "");
      button.textContent = displayDate(date, index);
      button.setAttribute("aria-pressed", String(index === chosenDay));
      button.addEventListener("click", () => {
        chosenDay = index;
        updateDayTabs();
        const heading = dayTabs.getBoundingClientRect();
        if (heading.top < 72 || heading.top > innerHeight - 120)
          dayTabs.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      dayTabs.append(button);
    });
    renderGuided();
  }
  const daysObserver = new MutationObserver(updateDayTabs);
  if (dayHost) daysObserver.observe(dayHost, { childList: true });
  const onDayDateChange = (event) => {
    if (event.target?.matches?.('input[data-key="date"]')) updateDayTabs();
  };
  dayHost?.addEventListener("change", onDayDateChange);

  function moveSharedNodes(isMobile) {
    slots.forEach(({ element, anchor }) => {
      const target = element === history ? historyTarget : profileTarget;
      if (isMobile && target && element.parentNode !== target) target.append(element);
      else if (!isMobile && element.parentNode !== anchor.parentNode)
        anchor.parentNode.insertBefore(element, anchor.nextSibling);
    });
  }
  function changeView(next) {
    if (!VIEW_NAMES.includes(next)) return;
    view = next;
    shell.dataset.mobileView = next;
    mobile.querySelectorAll("[data-gm-page]").forEach((page) => {
      page.hidden = page.dataset.gmPage !== next;
    });
    mobile.querySelectorAll("[data-gm-nav]").forEach((button) => {
      const selected = button.dataset.gmNav === next;
      button.classList.toggle("active", selected);
      if (selected) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    if (next === "history" && history) history.open = true;
    if (next !== "history" && history) history.open = false;
    if (active) window.scrollTo({ top: 0, behavior: "auto" });
    updateProgress();
    renderGuided();
  }
  function syncLayout() {
    const next = breakpoint.matches;
    if (next !== active) {
      active = next;
      // Preserve the same editor DOM; only switch its surrounding presentation.
      moveSharedNodes(active);
      document.body.classList.toggle("generator-mobile-active", active);
      window.dispatchEvent(new Event("bitacora-generator-layout"));
      if (!active && history) history.open = false;
    }
    mobile.setAttribute("aria-hidden", String(!active));
    if (active) changeView(view);
    updateDayTabs();
  }
  function handleNavigation(event) {
    const button = event.target.closest?.("[data-gm-nav],[data-gm-action]");
    if (!button || !mobile.contains(button)) return;
    const target = button.dataset.gmNav;
    if (target) {
      changeView(target);
      return;
    }
    const action = button.dataset.gmAction;
    if (action === "new") {
      changeView("capture");
      document.getElementById("newBtn")?.click();
      chosenDay = 0;phase="week";weekMode="laboral";areaTouched=false;hoursTouched=false;editingResponsibilities=false;
      updateDayTabs();
    } else if (action === "save") document.getElementById("saveBtn")?.click();
    else if (action === "pdf") document.getElementById("pdfBtn")?.click();
    else if (action === "backup") document.getElementById("backupBtn")?.click();
    else if (action === "import") document.getElementById("importFile")?.click();
    else if (action === "tour") document.getElementById("tourBtn")?.click();
    else if (action === "messages") window.dispatchEvent(new Event("bitacora-open-messages"));
    else if (action === "open-profile") {
      changeView("profile");
      profile?.querySelector("details > summary")?.click();
    }
  }
  mobile.addEventListener("click", handleNavigation);
  const onExternalReview = () => { if (active) changeView("capture"); };
  window.addEventListener("bitacora-open-pdf-review", onExternalReview);
  window.addEventListener("bitacora-edit-name", onExternalReview);
  const onStepChange = (event) => {
    const step=event.detail?.step;
    if(step===0||step===1){phase="week";weekMode="laboral";areaTouched=false;hoursTouched=false;editingResponsibilities=false;}
    if(step===3)editingResponsibilities=false;
    updateProgress(); if(active){changeView("capture");resetScroll();}
  };
  window.addEventListener("bitacora-step-change", onStepChange);
  const onBreakpoint = () => { syncLayout(); };
  if (breakpoint.addEventListener) breakpoint.addEventListener("change", onBreakpoint);
  else if (breakpoint.addListener) breakpoint.addListener(onBreakpoint);
  syncLayout();
  changeView("home");
  window.__generatorBoot?.ready?.();
  return () => {
    window.clearInterval(greetingTimer);
    window.removeEventListener("focus", updateGreeting);
    document.removeEventListener("visibilitychange", onVisible);
    stopAvatar?.();
    window.removeEventListener("bitacora-weekly-journeys-applied",onWeeklyApplied);
    weekControls.remove();footer.remove();authoritySummary.remove();
    for(const id of ["defaultStart","defaultEnd"]) query("#"+id)?.removeEventListener("input",markHoursTouched);
    progressObserver.disconnect();
    daysObserver.disconnect();
    dayHost?.removeEventListener("change", onDayDateChange);
    mobile.removeEventListener("click", handleNavigation);
    window.removeEventListener("bitacora-open-pdf-review", onExternalReview);
    window.removeEventListener("bitacora-edit-name", onExternalReview);
    window.removeEventListener("bitacora-step-change", onStepChange);
    if (breakpoint.removeEventListener) breakpoint.removeEventListener("change", onBreakpoint);
    else if (breakpoint.removeListener) breakpoint.removeListener(onBreakpoint);
    moveSharedNodes(false);
    document.body.classList.remove("generator-mobile-active");
    window.dispatchEvent(new Event("bitacora-generator-layout"));
    delete shell.dataset.mobileView;
  };
}
