import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import App from "../src/App.jsx";

vi.stubGlobal("IntersectionObserver", class {
  observe() {}
  disconnect() {}
});

const originalMatchMedia = window.matchMedia;
const adaptiveMedia = (initialSmall) => {
  let small=initialSmall;
  let listener=()=>{};
  window.matchMedia=vi.fn(query=>({
    media:query,
    get matches(){return small;},
    addEventListener:(name,handler)=>{if(name==="change")listener=handler;},
    removeEventListener:vi.fn()
  }));
  return (next)=>{small=next;listener({matches:next});};
};
afterEach(() => {
  cleanup();
  window.matchMedia = originalMatchMedia;
  document.body.classList.remove("generator-mobile-active");
});

describe("v0.58 — generador móvil sin duplicar el escritorio", () => {
  it("comparte el mismo formulario, historial y perfil en las dos vistas", () => {
    localStorage.clear();
    const resize=adaptiveMedia(true);
    render(<App />);
    const byId = (id) => document.getElementById(id);
    expect(document.body.classList.contains("generator-mobile-active")).toBe(true);
    expect(document.querySelector(".gm-logo")?.getAttribute("src")).toBe("Assets/Asset_logo.png");
    expect(byId("homeHistoryDisclosure")?.parentElement?.id).toBe("gmHistoryTarget");
    expect(byId("profileSlot")?.parentElement?.id).toBe("gmProfileTarget");
    expect(document.querySelectorAll("#student")).toHaveLength(1);
    expect(document.querySelectorAll("#preview")).toHaveLength(1);
    expect(byId("creditsDialog")).toBeTruthy();
    expect(byId("virtualEaster")).toBeTruthy();
    expect(byId("statusDialog")).toBeTruthy();

    fireEvent.click(document.querySelector('.gm-bottom-nav [data-gm-nav="capture"]'));
    expect(document.querySelector(".shell")?.dataset.mobileView).toBe("capture");
    const student = byId("student");
    fireEvent.input(student, { target: { value: "Estudiante de prueba" } });
    fireEvent.click(document.querySelector('.gm-bottom-nav [data-gm-nav="history"]'));
    expect(byId("homeHistoryDisclosure")?.open).toBe(true);
    fireEvent.click(document.querySelector('.gm-bottom-nav [data-gm-nav="more"]'));
    resize(false);
    expect(document.body.classList.contains("generator-mobile-active")).toBe(false);
    expect(byId("homeHistoryDisclosure")?.closest(".topbar")).toBeTruthy();
    expect(byId("profileSlot")?.closest(".topbar")).toBeTruthy();
    expect(byId("student")).toBe(student);
    expect(byId("student").value).toBe("Estudiante de prueba");
    expect(document.getElementById("generatorModeBtn")).toBeNull();
    expect(document.querySelectorAll("[data-gm-mode]")).toHaveLength(0);
  });

  it("recupera la vista móvil sin reiniciar los datos", () => {
    localStorage.clear();
    const resize=adaptiveMedia(false);
    render(<App />);
    expect(document.body.classList.contains("generator-mobile-active")).toBe(false);
    const student = document.getElementById("student");
    fireEvent.input(student, { target: { value: "Otro estudiante" } });
    resize(true);
    expect(document.body.classList.contains("generator-mobile-active")).toBe(true);
    expect(document.getElementById("student")).toBe(student);
    expect(student.value).toBe("Otro estudiante");
    expect(document.querySelector(".gm-home")?.hidden).toBe(false);
    expect(document.querySelector(".shell")?.dataset.mobileView).toBe("home");
    fireEvent.click(document.querySelector('.gm-bottom-nav [data-gm-nav="profile"]'));
    expect(document.querySelector(".gm-profile")?.hidden).toBe(false);
  });


  it("muestra Blobatar, saludo local y los enlaces legales originales", async () => {
    localStorage.clear();
    window.matchMedia = vi.fn((query) => ({
      matches: query.includes("max-width: 760px"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(<App />);
    const home = document.getElementById("gmHomeTitle");
    expect(home).toBeTruthy();
    expect(["Buenos días", "Buenas tardes", "Buenas noches", "¿Qué haces aquí? ¡Duérmete!"]).toContain(home.textContent);
    const art = document.getElementById("gmAvatarArt");
    expect(art).toBeTruthy();
    await waitFor(() => expect(art.querySelector("img, svg")).toBeTruthy());

    fireEvent.click(document.querySelector('.gm-bottom-nav [data-gm-nav="more"]'));
    const nav = document.querySelector(".gm-legal-footer nav");
    expect(nav).toBeTruthy();
    expect([...nav.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual([
      "privacy/",
      "cookies/",
      "terms/",
      "accessibility/",
      "acknowledgements/",
    ]);
    expect(document.querySelectorAll("#student")).toHaveLength(1);
    expect(document.querySelector(".site-footer")).toBeTruthy();
  });
});

describe("Captura guiada móvil", () => {
  const byId=id=>document.getElementById(id);
  const step=()=>document.querySelector(".step-panel.active")?.dataset.step;
  const clickNext=()=>fireEvent.click(byId("gmCaptureNext"));
  async function startWeek(){
    localStorage.clear();
    adaptiveMedia(true);
    render(<App/>);
    fireEvent.click(document.querySelector('.gm-bottom-nav [data-gm-nav="capture"]'));
    clickNext();
    await waitFor(()=>expect(step()).toBe("1"));
    fireEvent.input(byId("student"),{target:{value:"Ana María López García"}});
    fireEvent.change(byId("company"),{target:{value:[...byId("company").options].find(o=>o.value.includes("COCYTIEG")).value}});
    clickNext();
    await waitFor(()=>expect(step()).toBe("2"));
    fireEvent.input(byId("weekDate"),{target:{value:"2026-12-08"}});
  }
  it("captura por jornada, comparte área y conserva el texto al regresar",async()=>{
    await startWeek();
    fireEvent.input(byId("gmWeekArea"),{target:{value:"Archivo"}});
    clickNext();
    await waitFor(()=>expect(document.querySelector('[data-step="2"]').dataset.gmPhase).toBe("days"));
    expect(document.querySelectorAll("#days > .day-card")).toHaveLength(4);
    expect([...document.querySelectorAll('[data-key="area"]')].every(x=>x.value==="Archivo")).toBe(true);
    for(let i=0;i<4;i++){
      expect(document.querySelector(".gm-selected-day [data-key=activity]").dataset.index).toBe(String(i));
      fireEvent.input(document.querySelector(".gm-selected-day [data-key=activity]"),{target:{value:"Organicé los documentos del archivo."}});
      if(i===0){
        fireEvent.click(byId("gmCaptureBack"));
        expect(document.querySelector('[data-step="2"]').dataset.gmPhase).toBe("week");
        clickNext();
        await waitFor(()=>expect(document.querySelector('[data-step="2"]').dataset.gmPhase).toBe("days"));
        expect(document.querySelector(".gm-selected-day [data-key=activity]").value).toContain("Organicé");
      }
      clickNext();
      if(i<3) await waitFor(()=>expect(document.querySelector(".gm-selected-day [data-key=activity]").dataset.index).toBe(String(i+1)));
    }
    await waitFor(()=>expect(step()).toBe("3"));
  });
  it.each([["falta","illness"],["sin_labores","collective_vacation"]])("aplica %s y salta directamente a responsables",async(mode,reason)=>{
    await startWeek();
    fireEvent.change(byId("gmWeekMode"),{target:{value:mode}});
    clickNext();
    await waitFor(()=>expect(document.querySelector('[data-step="2"]').dataset.gmPhase).toBe("weekly"));
    expect(byId("weeklyAbsenceFields").hidden).toBe(false);
    fireEvent.change(byId("weeklyAbsenceReason"),{target:{value:reason}});
    clickNext();
    await waitFor(()=>expect(step()).toBe("3"));
    expect([...document.querySelectorAll('[data-key="status"]')].map(x=>x.value)).toEqual(Array(4).fill(mode));
  });
});
