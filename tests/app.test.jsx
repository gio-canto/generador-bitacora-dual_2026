import { it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, waitFor, cleanup } from "@testing-library/react";
import App from "../src/App.jsx";
import { readActiveProfileId } from "../src/services/profile.js";
vi.stubGlobal(
  "IntersectionObserver",
  class {
    observe() {}
    disconnect() {}
  },
);
vi.stubGlobal("devicePixelRatio", 1);

afterEach(async () => {
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 0));
});

it("recupera la interfaz original, genera cuatro días y conserva sus herramientas", async () => {
  localStorage.clear();
  render(<App />);
  const $ = (id) => document.getElementById(id);
  await waitFor(()=>expect($("welcomeDialog").open).toBe(true));
  expect($("welcomeDialog").textContent).toContain("¿Ya le sabes?");
  fireEvent.click($("firstTimeYes"));
  expect($("tourLayer").hidden).toBe(false);
  fireEvent.click($("tourSkip"));
  expect(localStorage.getItem("bitacora_dual_onboarding_v3")).toBe("skipped");
  expect($("profileSlot").closest(".topbar")).toBeTruthy();
  expect(document.body.textContent).toContain("Crea tu bitácora");
  const navigationLogo = document.querySelector(".topbar .brand-logo");
  expect(navigationLogo).toBeTruthy();
  expect(navigationLogo.getAttribute("src")).toBe("Assets/Asset_logo.png");
  expect($("studentNameOrderHint")?.textContent).toContain(
    "primero tu(s) nombre(s) y después tus apellidos",
  );
  expect($("student").getAttribute("aria-describedby")).toBe(
    "studentNameOrderHint",
  );
  expect(document.body.textContent).not.toContain("Guardar catálogos");
  for (const id of [
    "tourBtn",
    "welcomeDialog",
    "guardDialog",
    "statusDialog",
    "deliveryDialog",
    "addDayBtn",
    "records",
    "backupBtn",
    "importFile",
    "restoreBtn",
    "tecnmAutorizoPreset",
    "studentGenericSignature",
    "studentSignatureSample",
    "studentSignatureDisclosure",
    "homeHistoryDisclosure",
    "homeHistoryState",
    "homeHistoryLatest",
    "homeRecords",
  ])
    expect($(id), id).toBeTruthy();
  expect($("homeHistoryDisclosure").open).toBe(false);
  expect($("homeHistoryDisclosure").closest(".topbar")).toBeTruthy();
  expect($("faqTopBtn")).toBeNull();
  expect($("homeHistoryDisclosure").querySelector("summary").textContent).toContain(
    "Bitácoras anteriores",
  );
  expect($("homeHistoryState").textContent).toBe("1");
  expect($("studentSignatureDisclosure").open).toBe(true);
  expect($("studentSignatureSummaryState").textContent).toContain("primera");
  fireEvent.input($("student"), { target: { value: "Alumno de Prueba" } });
  expect($("studentSignatureSample").textContent).toBe("Alumno de Prueba");
  fireEvent.click($("studentGenericSignature"));
  expect($("studentGenericSignature").checked).toBe(true);
  fireEvent.change($("company"), {
    target: { value: "Instituto Tecnológico de Chilpancingo (ITCH)" },
  });
  expect($("defaultStart").value).toBe("08:00");
  expect($("tecnmAutorizoPreset").options.length).toBeGreaterThan(20);
  await waitFor(() =>
    expect(document.querySelector(".profile-menu")).toBeTruthy(),
  );
  const profileMenu = document.querySelector(".profile-menu");
  profileMenu.open = true;
  fireEvent.click(document.querySelector(".profile-switch-item.active"));
  expect(profileMenu.open).toBe(false);
  profileMenu.open = true;
  fireEvent.click(document.querySelector(".profile-text-button"));
  expect($("profileSchool")).toBeTruthy();
  fireEvent.change($("profileCompany"), {
    target: {
      value:
        "Consejo de Ciencia, Tecnología e Innovación del Estado de Guerrero (COCYTIEG)",
    },
  });
  expect($("profileInstructorEnabled").checked).toBe(true);
  fireEvent.change($("profileInstructorPreset"), {
    target: { value: "Ing. Emmanuel Sandoval Mejía" },
  });
  fireEvent.click($("profileMarkdown"));
  fireEvent.change($("profileDefaultStart"), {
    target: { value: "07:30" },
  });
  fireEvent.change($("profileDefaultEnd"), {
    target: { value: "13:30" },
  });
  fireEvent.change($("profileArea"), { target: { value: "__custom_area__" } });
  fireEvent.input($("profileAreaCustom"), {
    target: { value: "Laboratorio de programación" },
  });
  fireEvent.click($("profileSave"));
  const profile = JSON.parse(localStorage.getItem("bitacora_profile_v1"));
  expect(profile.company).toContain("COCYTIEG");
  expect(profile.defaultStart).toBe("07:30");
  expect(profile.defaultEnd).toBe("13:30");
  expect(profile.area).toBe("Laboratorio de programación");
  expect(profile.markdown).toBe(false);
  expect(profile.studentGenericSignature).toBe(true);
  expect(profile.instructor.enabled).toBe(true);
  expect(profile.instructor.name).toBe("Ing. Emmanuel Sandoval Mejía");
  expect(profile.authorities.autorizoName).toContain("Karen Paulina");
  expect($("company").value).toContain("Instituto Tecnológico de Chilpancingo");
  fireEvent.click($("newBtn"));
  expect($("company").value).toContain("COCYTIEG");
  expect($("defaultStart").value).toBe("07:30");
  expect($("defaultEnd").value).toBe("13:30");
  expect($("markdown").checked).toBe(false);
  expect($("studentGenericSignature").checked).toBe(true);
  expect($("instructorEnabled").checked).toBe(true);
  expect($("instructorName").value).toBe("Ing. Emmanuel Sandoval Mejía");
  fireEvent.change($("weekDate"), { target: { value: "2026-09-17" } });
  fireEvent.click($("weekBtn"));
  expect($("weekError").textContent).toContain("El primer día debe ser martes");
  expect(document.querySelectorAll("#days .day-card")).toHaveLength(0);
  fireEvent.change($("weekDate"), { target: { value: "2026-09-15" } });
  fireEvent.click($("weekBtn"));
  expect(document.querySelectorAll("#days .day-card").length).toBe(4);

  const firstStatus = () =>
    document.querySelector('[data-index="0"][data-key="status"]');
  const firstActivity = () =>
    document.querySelector('textarea[data-index="0"][data-key="activity"]');
  const firstAbsenceReason = () =>
    document.querySelector('[data-absence-reason="0"]');

  fireEvent.change(firstStatus(), { target: { value: "falta" } });
  expect($("statusDialog").open).toBe(true);
  expect($("statusMessage").textContent).toContain("solo cuando tú no asististe");
  expect($("statusMessage").textContent).toContain("en la empresa sí hubo labores");
  fireEvent.click($("statusClose"));
  expect(firstAbsenceReason()).toBeTruthy();
  expect(firstAbsenceReason().options.length).toBeGreaterThan(15);
  expect(
    [...firstAbsenceReason().options].map((option) => option.value),
  ).toEqual(
    expect.arrayContaining([
      "demonstrations",
      "natural_disaster",
      "social_unrest",
    ]),
  );

  fireEvent.change(firstAbsenceReason(), {
    target: { value: "medical_appointment" },
  });
  expect(firstActivity().value).toContain("cita médica previamente programada");
  expect(firstActivity().value).toContain("horario de actividades");
  expect(firstActivity().value).not.toContain("jornada de Educación Dual");

  const customAbsenceText =
    "Inasistencia por una situación particular previamente informada a las personas responsables.";
  fireEvent.input(firstActivity(), { target: { value: customAbsenceText } });
  expect(firstAbsenceReason().value).toBe("medical_appointment");

  fireEvent.change(firstAbsenceReason(), { target: { value: "illness" } });
  expect($("guardDialog").open).toBe(true);
  expect($("guardTitle").textContent).toBe("¿Reemplazar la justificación?");
  fireEvent.click($("guardCancel"));
  await waitFor(() => expect(firstActivity().value).toBe(customAbsenceText));

  fireEvent.change(firstAbsenceReason(), { target: { value: "illness" } });
  fireEvent.click($("guardConfirm"));
  await waitFor(() =>
    expect(firstActivity().value).toContain("enfermedad o malestar de salud"),
  );

  fireEvent.change(firstStatus(), { target: { value: "sin_labores" } });
  expect($("statusDialog").open).toBe(true);
  expect($("statusMessage").textContent).toContain("no se realizaron actividades en tu empresa");
  expect($("statusMessage").textContent).toContain("únicamente tú faltaste");
  fireEvent.click($("statusClose"));
  expect(firstAbsenceReason()).toBeTruthy();
  expect([...firstAbsenceReason().options].map((option) => option.value)).toEqual(
    expect.arrayContaining([
      "facility_maintenance",
      "labor_stoppage",
      "natural_disaster",
      "hurricane",
      "earthquake",
      "work_calendar_rest",
      "collective_agreement_rest",
      "statutory_labor_holiday",
    ]),
  );
  expect(firstActivity().value).toContain("enfermedad o malestar de salud");
  fireEvent.change(firstAbsenceReason(), {
    target: { value: "facility_maintenance" },
  });
  expect($("guardDialog").open).toBe(true);
  fireEvent.click($("guardConfirm"));
  await waitFor(() =>
    expect(firstActivity().value).toContain("trabajos de mantenimiento"),
  );
  expect(firstAbsenceReason().value).toBe("facility_maintenance");

  const customNonWorkingText =
    "La empresa suspendió sus operaciones por una circunstancia extraordinaria informada por el responsable.";
  fireEvent.input(firstActivity(), { target: { value: customNonWorkingText } });
  expect(firstAbsenceReason().value).toBe("facility_maintenance");
  fireEvent.change(firstAbsenceReason(), {
    target: { value: "labor_stoppage" },
  });
  expect($("guardDialog").open).toBe(true);
  fireEvent.click($("guardCancel"));
  await waitFor(() => expect(firstActivity().value).toBe(customNonWorkingText));
  fireEvent.change(firstAbsenceReason(), {
    target: { value: "labor_stoppage" },
  });
  fireEvent.click($("guardConfirm"));
  await waitFor(() => expect(firstActivity().value).toContain("paro laboral"));
  expect(firstAbsenceReason().value).toBe("labor_stoppage");

  fireEvent.change(firstStatus(), { target: { value: "inhabil" } });
  expect($("statusDialog").open).toBe(true);
  expect($("statusMessage").textContent).toContain("única y exclusivamente");
  expect($("statusMessage").textContent).toContain("calendario escolar oficial");
  expect($("statusHelp").hidden).toBe(false);
  fireEvent.click($("statusClose"));

  fireEvent.change(firstStatus(), { target: { value: "laboral" } });
  expect(firstAbsenceReason()).toBeNull();

  fireEvent.click($("addDayBtn"));
  expect($("guardTitle").textContent).toBe("Máximo de 4 días");
  fireEvent.click($("guardConfirm"));
  window.dispatchEvent(new Event("pagehide"));
  const activeProfileId = readActiveProfileId();
  const draft = JSON.parse(
    localStorage.getItem(`bitacora_dual_draft_v1:${activeProfileId}`),
  );
  expect(draft.entries.map((e) => e.date)).toEqual([
    "2026-09-15",
    "2026-09-16",
    "2026-09-17",
    "2026-09-18",
  ]);
  expect(draft.identity.student).toBe("Alumno de Prueba");
  expect(draft.identity.studentGenericSignature).toBe(true);
  expect(draft.entries[0].start).toBe("07:30");
  expect(draft.entries[0].area).toBe("Laboratorio de programación");
  expect($("markdown").checked).toBe(false);
  expect($("markdown").closest("details").open).toBe(false);
  expect($("historyDisclosure").open).toBe(false);
  expect($("backupDisclosure").open).toBe(false);
  fireEvent.change($("company"), {
    target: {
      value:
        "Consejo de Ciencia, Tecnología e Innovación del Estado de Guerrero (COCYTIEG)",
    },
  });
  expect($("instructorEnabled").checked).toBe(true);
  expect($("autorizoName").value).toContain("Karen Paulina");
  fireEvent.click($("instructorEnabled"));
  window.dispatchEvent(new Event("pagehide"));
  expect(
    JSON.parse(
      localStorage.getItem(`bitacora_dual_draft_v1:${activeProfileId}`),
    ).identity.instructor.enabled,
  ).toBe(false);
  fireEvent.input($("student"), { target: { value: "uwu" } });
  expect($("creditsDialog").open).toBe(true);
  fireEvent.click($("creditsClose"));
  expect($("creditsDialog").open).toBe(false);
  fireEvent.input($("student"),{target:{value:"Alumno de Prueba"}});
  for(const field of document.querySelectorAll('#days textarea[data-key="activity"]'))fireEvent.input(field,{target:{value:"Revisé los datos del sistema y corregí errores."}});
  vi.spyOn(HTMLCanvasElement.prototype,"toBlob").mockImplementation(callback=>callback({arrayBuffer:async()=>new ArrayBuffer(4)}));
  URL.createObjectURL=vi.fn(()=>"blob:test");URL.revokeObjectURL=vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype,"click").mockImplementation(()=>{});
  const before=JSON.parse(localStorage.getItem("bitacora_dual_clean_v3")).length;
  fireEvent.click($("pdfBtn"));
  await waitFor(()=>expect(JSON.parse(localStorage.getItem("bitacora_dual_clean_v3"))).toHaveLength(before+1));
  await waitFor(()=>expect($("pdfBtn").disabled).toBe(false));
  fireEvent.click($("pdfBtn"));
  await waitFor(()=>expect($("pdfBtn").disabled).toBe(false));
  expect(JSON.parse(localStorage.getItem("bitacora_dual_clean_v3"))).toHaveLength(before+1);
  const activeRecords = JSON.parse(
    localStorage.getItem("bitacora_dual_clean_v3"),
  ).filter((record) => record.profileId === activeProfileId);
  expect(document.querySelectorAll("#homeRecords [data-review]")).toHaveLength(
    activeRecords.length,
  );
  expect($("saveState").textContent).toBe("Guardado");
  expect(
    JSON.parse(localStorage.getItem("bitacora_profile_v1"))
      .studentSignatureIntroduced,
  ).toBe(true);
  fireEvent.click($("newBtn"));
  expect($("studentSignatureDisclosure").open).toBe(false);
  expect($("studentGenericSignature").checked).toBe(true);
  expect(document.querySelectorAll("#days .day-card")).toHaveLength(0);

  const reviewButton = document.querySelector("#homeRecords [data-review]");
  expect(reviewButton).toBeTruthy();
  fireEvent.click(reviewButton);
  expect($("recordReviewDialog").open).toBe(true);
  expect($("recordReviewContent").textContent).toContain("Alumno de Prueba");
  expect($("recordReviewContent").textContent).toContain(
    "Revisé los datos del sistema y corregí errores.",
  );
  expect(document.querySelectorAll("#days .day-card")).toHaveLength(0);
  expect($("recordReviewPdf").textContent).toContain("Volver a descargar PDF");
  fireEvent.click($("recordReviewPdf"));
  expect($("recordReviewDialog").open).toBe(false);
  expect(document.querySelectorAll("#days .day-card")).toHaveLength(4);
  expect($("student").value).toBe("Alumno de Prueba");
  expect(
    document
      .querySelector('.step-panel[data-step="4"]')
      .classList.contains("active"),
  ).toBe(true);

  const beforeProfileEditSave = JSON.parse(
    localStorage.getItem("bitacora_dual_clean_v3"),
  ).length;
  fireEvent.click(document.querySelector(".profile-text-button"));
  fireEvent.input($("profileAreaCustom"), {
    target: { value: "Área actualizada solo para nuevas bitácoras" },
  });
  fireEvent.click($("profileSave"));
  expect($("student").value).toBe("Alumno de Prueba");
  fireEvent.click($("saveBtn"));
  await waitFor(() =>
    expect(
      JSON.parse(localStorage.getItem("bitacora_dual_clean_v3")),
    ).toHaveLength(beforeProfileEditSave),
  );
});

it("mantiene plegada y apagada la firma si ya se presentó y no se activó", async () => {
  localStorage.clear();
  localStorage.setItem(
    "bitacora_profile_v1",
    JSON.stringify({
      name: "Alumno sin firma",
      studentGenericSignature: false,
      studentSignatureIntroduced: true,
    }),
  );
  render(<App />);
  const $ = (id) => document.getElementById(id);
  await waitFor(() => expect($("studentSignatureDisclosure")).toBeTruthy());
  expect($("studentSignatureDisclosure").open).toBe(false);
  expect($("studentGenericSignature").checked).toBe(false);
  expect($("studentSignatureSummaryState").textContent).toContain(
    "desactivada",
  );
});

it("aplica cuatro jornadas sin labores desde el editor", async () => {
  localStorage.clear();
  localStorage.setItem("bitacora_dual_onboarding_v3","skipped");
  render(<App />);
  const $ = id => document.getElementById(id);
  await waitFor(()=>expect($("weekBtn")).toBeTruthy());
  fireEvent.change($("weekDate"),{target:{value:"2026-12-01"}});
  fireEvent.click($("weekBtn"));
  expect(document.querySelectorAll("#days .day-card")).toHaveLength(4);
  fireEvent.click(document.querySelector('[data-weekly-status="falta"]'));
  fireEvent.change($("weeklyAbsenceReason"),{target:{value:"illness"}});
  fireEvent.click(document.querySelector('[data-weekly-status="sin_labores"]'));
  expect($("weeklyAbsenceReason").value).toBe("");
  expect($("weeklyAbsenceApply").disabled).toBe(true);
  expect([...$("weeklyAbsenceReason").options].map(o=>o.value)).not.toContain("illness");
  fireEvent.change($("weeklyAbsenceReason"),{target:{value:"collective_vacation"}});
  fireEvent.click($("weeklyAbsenceApply"));
  expect([...document.querySelectorAll('#days [data-key="status"]')].map(el=>el.value)).toEqual(Array(4).fill("sin_labores"));
  expect([...document.querySelectorAll('#days [data-key="activity"]')].every(el=>el.value.includes("periodo vacacional"))).toBe(true);
  expect([...document.querySelectorAll('#days [data-key="start"],#days [data-key="end"]')].every(el=>!el.value)).toBe(true);
});
