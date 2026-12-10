import {hasCompleteWeek,fillWeeklyJourneys,WEEKLY_JOURNEY_OPTIONS} from "../services/weekly-absence.js";
import {eventsForSchool,specialEventById,specialEventText,EVENT_PHASE_LABELS,validSpecialEvent,specialEventTitle,bitacoraRowPresentation} from "../services/special-events.js";
import { validDate, validTime, weekDates, waitingWeekEntries, LIMBO_DAY_DESCRIPTION } from "../domain/records.js";
import {
  weekSetup,
  signatureName,
  schoolSignatureRole,
} from "../domain/presentation.js";
import {
  readProfile,
  readProfileData,
  rememberName,
  rememberProfile,
  rememberCompanyArea,
  initializeProfile,
  readActiveProfileId,
  listProfiles,
  listArchivedProfiles,
} from "../services/profile.js";
import companies from "../data/companies.json";
import messageConfig from "../data/generator-messages.json";
import {finalBitacoraMessages,mexicoDate} from "../services/generator-message-rules.js";
import {actingSigner} from "../domain/signing.js";
import schools from "../data/schools.json";
import absenceReasons from "../data/absence-reasons.json";
import nonWorkingReasons from "../data/non-working-reasons.json";
import { classifyReason } from "../services/reason-classifier.js";
import { parseBackup } from "../services/storage.js";
import { notify, notifyImported } from "../services/rare-notification.jsx";
import { createMatrixPayload, LIMBO_COMPANY } from "../services/delivery-registry.js";
import {prepareLetterPage,LETTER_PDF_POINTS} from "../services/print-sheet.js";
import {requiresFarewellBeforePdf,waitForFinalFarewell} from "../services/final-pdf-flow.js";
export function startEditor() {
  "use strict";
  return (() => {
    const $ = (s) => document.querySelector(s),
      deepCopy = (v) => JSON.parse(JSON.stringify(v)),
      escapeHtml = (v) =>
        String(v ?? "").replace(
          /[&<>"']/g,
          (c) =>
            ({
              "&": "&amp;",
              "<": "&lt;",
              ">": "&gt;",
              '"': "&quot;",
              "'": "&#039;",
            })[c],
        );
    const COUNCIL =
      "Consejo de Ciencia, Tecnología e Innovación del Estado de Guerrero (COCYTIEG)";
    const NATURAL_COMPANY = "El Buen Tzin S.A. de C.V. (100% Natural)";
    const LEGACY_COMPANY_ALIASES = {
      "100% Natural Aeropuerto S.A. de C.V. (100% Natural)": NATURAL_COMPANY,
    };
    const INHABIL_JUSTIFICATION =
      "Falta de acuerdo con el calendario escolar vigente";
    const STATUS_NOTICES = {
      falta:
        "Selecciona «Falta» solo cuando tú no asististe, aunque en la empresa sí hubo labores. Avisa a la directora de Vinculación y a tu jefe inmediato, y escribe el motivo de tu inasistencia.",
      sin_labores:
        "Selecciona «Sin labores» cuando por algún motivo no se realizaron actividades en tu empresa. No se usa cuando únicamente tú faltaste. Avisa a la directora de Vinculación y escribe la justificación correspondiente.",
      evento:
        "Esta opción sirve para registrar la participación en concursos, encuentros, olimpiadas y otras actividades académicas, culturales, cívicas, deportivas o de representación del plantel. Indica el tipo de actividad, la fase, la disciplina y, si corresponde, el resultado obtenido. Captura el horario para el registro interno. El nombre del evento aparecerá automáticamente en Área; el PDF no imprimirá el horario. La información se incluirá en tu bitácora y podrá consultarse en Registro Dual. Comunica tu participación a Vinculación y al responsable de tu formación.",
      inhabil:
        "Selecciona «Día inhábil» única y exclusivamente cuando la suspensión de actividades esté contemplada en el calendario escolar oficial aplicable a Educación Dual (DGETI, CBTis, SEP o su calendario interno). Si la empresa no trabajó por otro motivo, utiliza «Sin labores».",
    };
    const REASON_PRESETS = {
      falta: absenceReasons,
      sin_labores: nonWorkingReasons,
    };
    function reasonsForStatus(status) {
      return REASON_PRESETS[status] || [];
    }
    function reasonForId(status, id) {
      return reasonsForStatus(status).find((item) => item.id === id) || null;
    }
    function reasonIdForText(status, text) {
      const normalized = String(text || "").trim();
      return reasonsForStatus(status).find((item) => item.text === normalized)?.id || "";
    }
    function refreshReasonClassification(entry) {
      if (!["falta", "sin_labores"].includes(entry?.status)) return null;
      // La selección manual, incluso si se retoca la redacción, tiene prioridad.
      if (!entry.reasonMode && entry.reasonId) entry.reasonMode = "manual";
      if (entry.reasonMode === "manual") return reasonForId(entry.status, entry.reasonId);
      const found = classifyReason(entry.status, entry.activity);
      entry.reasonId = found?.id || "";
      entry.reasonMode = "auto";
      return found;
    }
    function updateReasonIndicator(host, index) {
      const entry = entries[index];
      const hint = host.querySelector(`[data-reason-detection="${index}"]`);
      if (!hint || !entry) return;
      const reason = reasonForId(entry.status, entry.reasonId);
      hint.textContent = entry.reasonMode === "manual" && reason
        ? "Motivo seleccionado manualmente: " + reason.label
        : reason ? "Detectado automáticamente: " + reason.label
        : "Sin coincidencia confiable: se registrará como Otro motivo.";
    }
    function showStatusNotice(status) {
      const message = STATUS_NOTICES[status];
      if (!message) return;
      const dialog = $("#statusDialog"),
        title = $("#statusTitle"),
        body = $("#statusMessage"),
        mark = $("#statusMark"),
        help = $("#statusHelp");
      const meta =
        status === "falta"
          ? { title: "Antes de registrar la falta", mark: "!" }
          : status === "sin_labores"
            ? { title: "Antes de marcar Sin labores", mark: "i" }
            : status === "evento"
              ? { title: "Antes de registrar un evento especial", mark: "i" }
              : { title: "Antes de marcar Día inhábil", mark: "★" };
      if (!dialog) {
        alert(meta.title + "\n\n" + message);
        return;
      }
      dialog.dataset.status = status;
      title.textContent = meta.title;
      body.textContent = message;
      mark.textContent = meta.mark;
      if (help) help.hidden = status !== "inhabil";
      if (typeof dialog.showModal === "function") dialog.showModal();
      else alert(meta.title + "\n\n" + message);
    }

    const COMPANY_PRESETS = Object.fromEntries(
      companies.map((c) => [c.name, c]),
    );
    // La preferencia visual no forma parte de las bitácoras ni de los respaldos.
    const areaPickerModes = new WeakMap();
    const AREA_OTHER = "__custom_area__";
    const AREA_SAVED_OTHER = "__saved_custom_area__";
    const AREA_APPLY_WEEK = "__apply_area_to_week__";
    function companyDefaults(company) {
      company = LEGACY_COMPANY_ALIASES[company] || company;
      return (
        COMPANY_PRESETS[company] || {
          start: "10:00",
          end: "14:00",
          area: "Área de Informática",
        }
      );
    }
    function applyCompanyDefaults() {
      const preset = companyDefaults($("#company").value);
      const profile = readProfileData();
      $("#defaultStart").value = profile.defaultStart || preset.start;
      $("#defaultEnd").value = profile.defaultEnd || preset.end;
    }

    const DEFAULTS = {
      student: "",
      company: "",
      school:
        "CENTRO DE BACHILLERATO TECNOLÓGICO INDUSTRIAL Y DE SERVICIOS NO. 134",
      specialty: "Programación",
      semester: "4",
      group: "B",
      studentGenericSignature: false,
      authorities: {
        elaboroName: "",
        elaboroRole: "Alumno de Educación Dual\nCBTis No. 134",
        voboName: "M. en A. Vepsania Marino Martínez",
        voboRole:
          "Jefa del Departamento de Vinculación con el Sector Productivo\nCBTis No. 134",
        autorizoName: "",
        autorizoRole: "",
        autorizoPaEnabled: false,
        autorizoPaName: "",
        autorizoPaRole: "",
      },
      instructor: {
        enabled: false,
        preset: "__custom__",
        name: "",
        roleMain: "",
        note: "Instructor Formador",
        paEnabled: false,
        paName: "",
        paRole: "",
      },
    };
    Object.assign(DEFAULTS, {
      school: schools[0].name,
      specialty: schools[0].specialties[0],
      semester: schools[0].semesters[0],
      group: schools[0].groups.includes("B") ? "B" : schools[0].groups[0],
    });
    Object.assign(DEFAULTS.authorities, {
      elaboroRole: "Alumno de Educación Dual\n" + signatureName(schools[0]),
      voboName: schools[0].voboName,
      voboRole: schools[0].voboRole,
    });
    const COUNCIL_AUTHORITY = companies.find((c) => c.name === COUNCIL)
      ?.representatives[0] || { name: "", role: "" };
    function soleCompanyRepresentative(companyName) {
      const representatives =
        companies.find((c) => c.name === companyName)?.representatives || [];
      return representatives.length === 1 ? representatives[0] : null;
    }
    const instructors = () =>
      companies.find((c) => c.name === $("#company").value)?.instructors || [];
    const SEED = {
      id: "week1-2026-09-01",
      title: "Semana 1 · 1 al 4 de septiembre de 2026",
      student: "Gio Antonio Canto Gómez",
      company: COUNCIL,
      specialty: "Programación",
      semester: "4",
      group: "B",
      studentGenericSignature: false,
      markdown: true,
      authorities: {
        elaboroName: "Gio Antonio Canto Gómez",
        elaboroRole: "Alumno de Educación Dual\nCBTis No. 134",
        voboName: "M. en A. Vepsania Marino Martínez",
        voboRole:
          "Jefa del Departamento de Vinculación con el Sector Productivo\nCBTis No. 134",
        autorizoName: COUNCIL_AUTHORITY.name,
        autorizoRole: COUNCIL_AUTHORITY.role,
      },
      instructor: {
        enabled: true,
        preset: "Ing. Emmanuel Sandoval Mejía",
        name: "Ing. Emmanuel Sandoval Mejía",
        roleMain: "Encargado de Informática",
        note: "Instructor Formador",
      },
      entries: [
        {
          date: "2026-09-01",
          start: "09:00",
          end: "14:00",
          area: "Sala de conferencias / Área de Informática",
          activity:
            "- Inicio de la modalidad dual y reunión de bienvenida con personal del Consejo.\n- Aplicación de cuestionario, integración de equipos y asignación al área de Informática.\n- Asignación del proyecto de software web para creación y validación de constancias.",
          status: "laboral",
        },
        {
          date: "2026-09-02",
          start: "09:00",
          end: "14:00",
          area: "Área de Informática",
          activity:
            "- Diseño del prototipo visual del frontend del **Sistema Automatizado de Gestión de Constancias (SAGC)**.\n- Elaboración de un diagrama de uso básico y definición del objetivo general.\n- Inicio del estudio de React, base de datos y procesos automatizados.",
          status: "laboral",
        },
        {
          date: "2026-09-03",
          start: "10:00",
          end: "14:00",
          area: "Área de Informática",
          activity:
            "- Adaptación del diseño del inicio de sesión mediante CSS e inicio del diseño de la base de datos.\n- Definición preliminar de Usuarios, Eventos, Plantillas, Constancias y Contador de Folios.",
          status: "laboral",
        },
        {
          date: "2026-09-04",
          start: "10:00",
          end: "14:00",
          area: "Área de Informática",
          activity:
            "- Continuación del diseño preliminar de la base de datos y del sistema de inicio de sesión.\n- Instalación y configuración de GitHub para control de versiones.",
          status: "laboral",
        },
      ],
      updatedAt: "2026-09-08T14:26:00.000Z",
    };
    const STORE_KEY = "bitacora_dual_clean_v3",
      SEEDED_KEY = "bitacora_dual_clean_v3_seeded",
      DRAFT_KEY = "bitacora_dual_draft_v1",
      ACTIVITY_LIMIT = 900,
      MAX_DAYS = 4,
      PAGE = { w: 297, h: 210 };
    const layout = {
      logo: { x: 68.5, y: 5.5, w: 160, h: 18.75 },
      strip: { x: 62.5, y: 31, w: 172, h: 5.7 },
      programY: 48.4,
      bitacoraY: 58.4,
      metaY: [67, 73, 79],
      table: {
        x: 10.5,
        y: 84,
        w: 276,
        headH: 7,
        colRatio: [0.075, 0.47, 0.11, 0.345],
      },
      signatures: {
        x: 10.5,
        y: 164,
        w: 276,
        colRatio: [0.18, 0.34, 0.28, 0.2],
        lineY: 184.6,
      },
    };
    const sizes = {
      strip: 11.5,
      title: 20,
      meta: 13,
      tableHead: 11,
      activity: 9,
      other: 9.5,
      signatureHead: 9.5,
      name: 8.3,
      role: 7.7,
      note: 7.3,
    };
    let entries = [],
      waitingAnswer = "",
      currentId = null,
      dirty = false,
      logoImage = null;
    let profileNameTimer, profileDefaultsTimer;
    const createId = () =>
      "bitacora-" + Date.now() + "-" + Math.random().toString(16).slice(2);
    function legacyProfileMatchIsUnique(activeId, activeName) {
      if (!activeId || !activeName) return false;
      const matches = [...listProfiles(), ...listArchivedProfiles()].filter(
        (profile) =>
          String(profile.name || "").trim().toLowerCase() === activeName,
      );
      return matches.length === 1 && matches[0].id === activeId;
    }

    function readStore() {
      try {
        const p = JSON.parse(localStorage.getItem(STORE_KEY) || "[]");
        const records = Array.isArray(p) ? p : [];
        const activeId = readActiveProfileId();
        const activeName = readProfileData().name.trim().toLowerCase();
        const canClaimLegacy = legacyProfileMatchIsUnique(activeId, activeName);
        let migrated = false;
        for (const record of records) {
          const studentName = String(record.student || "").trim().toLowerCase();
          if (
            !record.profileId &&
            canClaimLegacy &&
            studentName === activeName
          ) {
            record.profileId = activeId;
            migrated = true;
          }
        }
        if (migrated) localStorage.setItem(STORE_KEY, JSON.stringify(records));
        return records;
      } catch {
        return [];
      }
    }
    function recordsForActiveProfile() {
      const activeId = readActiveProfileId();
      const activeName = readProfileData().name.trim().toLowerCase();
      const canClaimLegacy = legacyProfileMatchIsUnique(activeId, activeName);
      return readStore().filter((record) =>
        activeId
          ? record.profileId === activeId ||
            (canClaimLegacy &&
              !record.profileId &&
              String(record.student || "").trim().toLowerCase() === activeName)
          : !record.profileId,
      );
    }
    function writeStore(v) {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(v));
        return true;
      } catch {
        showGuardAlert(
          "No se pudo guardar",
          "El almacenamiento no está disponible o está lleno. Exporta un respaldo antes de cerrar la página.",
        );
        return false;
      }
    }
    function ensureSeed() {
      if (!localStorage.getItem(SEEDED_KEY)) {
        if (!readStore().length) writeStore([SEED]);
        localStorage.setItem(SEEDED_KEY, "1");
      }
    }
    function setSaveState(t, k = "") {
      const n = $("#saveState");
      n.textContent = t;
      n.className = "pill" + (k ? " " + k : "");
    }
    function markDirty() {
      dirty = true;
      setSaveState("Sin guardar", "warn");
      queueDraftSave();
    }
    const representatives = () =>
      companies.find(c => c.name === $("#company").value)?.representatives || [];
    function populateInstructorSelect() {
      const s = $("#instructorPreset");
      s.innerHTML =
        '<option value="__custom__">Personalizar / otra persona…</option>';
      instructors().forEach((p) => {
        const o = document.createElement("option");
        o.value = p.name;
        o.textContent = p.name + " · " + p.roleMain;
        s.appendChild(o);
      });
    }
    function populatePaSelect(selectId, people, roleKey) {
      const select = $("#"+selectId);
      select.innerHTML = '<option value="__custom__">Personalizar / otra persona</option>';
      for (const person of people) {
        const option = document.createElement("option");
        option.value = person.name;
        option.textContent = person.name + " · " + (person[roleKey] || "");
        select.add(option);
      }
    }
    function populatePaSelects() {
      populatePaSelect("autorizoPaPreset", representatives(), "role");
      populatePaSelect("instructorPaPreset", instructors(), "roleMain");
      syncPaSelect("autorizo");
      syncPaSelect("instructor");
    }
    function syncPaSelect(kind) {
      const people = kind === "autorizo" ? representatives() : instructors();
      const prefix = kind === "autorizo" ? "autorizoPa" : "instructorPa";
      const name = $("#"+prefix+"Name").value;
      $("#"+prefix+"Preset").value = people.some(person=>person.name===name)
        ? name : "__custom__";
      $("#"+prefix+"PresetField").hidden = people.length === 0;
    }
    function syncPaUI() {
      const authOn = $("#autorizoPaEnabled").checked;
      const instructorOn = $("#instructorEnabled").checked && $("#instructorPaEnabled").checked;
      $("#autorizoPaFields").hidden = !authOn;
      $("#instructorPaFields").hidden = !instructorOn;
      for (const [prefix,on] of [["autorizoPa",authOn],["instructorPa",instructorOn]])
        for (const suffix of ["Preset","Name","Role"])
          $("#"+prefix+suffix).disabled = !on;
      $("#instructorPaEnabled").disabled = !$("#instructorEnabled").checked;
    }
    function applyPaPreset(kind) {
      const people = kind === "autorizo" ? representatives() : instructors();
      const prefix = kind === "autorizo" ? "autorizoPa" : "instructorPa";
      const person = people.find(p=>p.name===$("#"+prefix+"Preset").value);
      if (!person) return;
      $("#"+prefix+"Name").value = person.name;
      $("#"+prefix+"Role").value = kind === "autorizo" ? person.role : person.roleMain;
      rememberProfile(collectProfileDefaults());
      markDirty();updatePreview();
    }

    function setInstructorEnabledUI() {
      const on = $("#instructorEnabled").checked,
        isCouncil = instructors().length > 0;
      $("#instructorBox").classList.toggle("disabled", !on);
      [
        "instructorPreset",
        "instructorName",
        "instructorRoleMain",
        "instructorNote",
      ].forEach(
        (id) =>
          ($("#" + id).disabled =
            !on || (id === "instructorPreset" && !isCouncil)),
      );
      syncPaUI();
    }
    function applyInstructorPreset() {
      const p = instructors().find(
        (x) => x.name === $("#instructorPreset").value,
      );
      if (!p) return;
      $("#instructorName").value = p.name;
      $("#instructorRoleMain").value = p.roleMain;
      $("#instructorNote").value = "Instructor Formador";
      rememberProfile({ instructor: getIdentity().instructor });
      markDirty();
      updatePreview();
    }
    function isWaitingForCompany() {
      return $("#company")?.value === LIMBO_COMPANY;
    }
    function toggleWaitingLayout() {
      const waiting = isWaitingForCompany();
      if (waiting && !entries.length)
        $("#weekHint").textContent = "Selecciona únicamente el martes de inicio de la semana.";
      const notes = $("#waitingNotes");
      if (notes) {
        notes.hidden = !(waiting && waitingAnswer === "yes" && entries.length === MAX_DAYS);
        notes.style.display = notes.hidden ? "none" : "";
      }
      for (const item of [
        $("#defaultStart")?.closest(".field"),
        $("#defaultEnd")?.closest(".field"),
        $("#weekBtn"),
        $("#days")?.closest(".section"),
        $("#autorizoName")?.closest(".auth-box"),
        $("#instructorBox"),
        $("#restoreBtn"),
      ]) {
        if (item) item.style.display = waiting ? "none" : "";
      }
      const title = document.querySelector('[data-step="3"] .step-head h2');
      const description = document.querySelector('[data-step="3"] .step-head p');
      if (title) title.textContent = waiting ? "Firmas de seguimiento" : "Responsables";
      if (description) description.textContent = waiting
        ? "Solo firman la alumna o el alumno y la persona responsable de Vinculación del plantel."
        : "El alumno se completa automáticamente. El visto bueno escolar permanece precargado.";
      $("#company").dataset.waitingSelection = waiting ? "true" : "false";
    }
    function renderWaitingNotesFields() {
      const host = $("#waitingNotesFields");
      if (!host) return;
      host.innerHTML = entries.map((entry, i) => `
        <div class="field" style="margin:12px 0">
          <label for="waiting-note-${i}">Día ${i + 1} · ${escapeHtml(entry.date.split("-").reverse().join("/"))}</label>
          <textarea id="waiting-note-${i}" data-waiting-note="${i}"
            maxlength="${ACTIVITY_LIMIT}" rows="3" spellcheck="true"
            placeholder="Describe solo lo que ocurrió realmente.">${escapeHtml(entry.activity)}</textarea>
        </div>`).join("");
      host.querySelectorAll("[data-waiting-note]").forEach((input) => {
        input.addEventListener("input", () => {
          const i = Number(input.dataset.waitingNote);
          const previous = entries[i].activity;
          const before = buildPageModel();
          entries[i].activity = input.value;
          const after = buildPageModel();
          if (!after.fits && (before.fits || after.bottom > before.bottom + 0.01)) {
            entries[i].activity = previous;
            input.value = previous;
            notifySpaceLimit();
            return;
          }
          markDirty();
          updatePreview();
        });
      });
    }
    function blankEntry(date = "") {
      const company = $("#company").value;
      const preset = companyDefaults(company);
      const profile = readProfileData();
      return {
        date,
        status: "laboral",
        reasonId: "",
        start: $("#defaultStart").value || preset.start,
        end: $("#defaultEnd").value || preset.end,
        area: profile.areaByCompany?.[company] ||
          (profile.company === company ? profile.area : "") ||
          preset.area,
        activity: "",
      };
    }
    let guardResolver = null,
      draftTimer = null,
      lastSpaceNotice = 0;
    const confirmedShortNames = new Set();
    function settleGuard(value) {
      const d = $("#guardDialog"),
        resolve = guardResolver;
      guardResolver = null;
      if (d?.open) d.close();
      if (resolve) resolve(value);
    }
    function openGuardDialog(
      title,
      message,
      {
        confirm = false,
        kind = "warning",
        confirmText = "Entendido",
        cancelText = "Revisar",
      } = {},
    ) {
      const d = $("#guardDialog");
      if (!d) {
        if (confirm) return Promise.resolve(window.confirm(message));
        alert(title + "\n\n" + message);
        return Promise.resolve(false);
      }
      if (d.open) d.close();
      d.dataset.kind = kind;
      $("#guardTitle").textContent = title;
      $("#guardMessage").textContent = message;
      $("#guardMark").textContent = kind === "info" ? "i" : "!";
      $("#guardConfirm").textContent = confirmText;
      $("#guardCancel").textContent = cancelText;
      $("#guardCancel").hidden = !confirm;
      return new Promise((resolve) => {
        guardResolver = resolve;
        if (typeof d.showModal === "function") d.showModal();
        else
          resolve(confirm ? window.confirm(message) : (alert(message), false));
      });
    }
    function showGuardAlert(title, message, kind = "warning") {
      openGuardDialog(title, message, { kind });
      return false;
    }
    function showGuardConfirm(
      title,
      message,
      confirmText = "Está correcto",
      cancelText = "Revisar",
    ) {
      return openGuardDialog(title, message, {
        confirm: true,
        kind: "warning",
        confirmText,
        cancelText,
      });
    }
    function nameWords(value) {
      return (
        String(value || "")
          .trim()
          .match(
            /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:[.'’\-][A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*/g,
          ) || []
      );
    }
    function getShortNames(scope = "all") {
      const fields = [];
      if (scope === "student" || scope === "all")
        fields.push(["Alumno", $("#student")?.value || ""]);
      if (scope === "representatives" || scope === "all") {
        fields.push(
          ["Vo.Bo.", $("#voboName")?.value || ""],
          ["Autorizó", $("#autorizoName")?.value || ""],
        );
        if ($("#instructorEnabled")?.checked)
          fields.push([
            "Instructor formador",
            $("#instructorName")?.value || "",
          ]);
      }
      return fields
        .filter(([, value]) => value.trim() && nameWords(value).length < 3)
        .filter(
          ([label, value]) =>
            !confirmedShortNames.has(label + "|" + value.trim().toLowerCase()),
        );
    }
    async function confirmShortNames(scope = "all") {
      const short = getShortNames(scope);
      if (!short.length) return true;
      const list = short
        .map(([label, value]) => `${label}: ${value}`)
        .join("\n");
      const ok = await showGuardConfirm(
        "¿El nombre está completo?",
        `Solo tienes 1 nombre y un apellido o está incompleto:\n\n${list}\n\nVerifica que esté escrito correctamente. Si la persona no utiliza apellido materno o su nombre legal realmente tiene menos palabras, puedes hacer caso omiso y continuar.`,
        "Sí, está correcto",
        "Revisar",
      );
      if (ok)
        short.forEach(([label, value]) =>
          confirmedShortNames.add(label + "|" + value.trim().toLowerCase()),
        );
      return ok;
    }
    function activityWords(value) {
      return (
        String(value || "")
          .replace(/[*_`#>•]/g, " ")
          .match(
            /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2,}(?:['’\-][A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2,})*/g,
          ) || []
      );
    }
    function validateActivityText(value) {
      const words = activityWords(value);
      if (words.length < 4)
        return {
          ok: false,
          reason: `Tiene ${words.length} palabra${words.length === 1 ? "" : "s"}; se requieren al menos 4 palabras.`,
        };
      const lower = words.map((w) => w.toLowerCase());
      const unique = new Set(lower);
      const obvious = words.filter(
        (w) =>
          /(.)\1{3,}/i.test(w) || /(asdf|qwer|zxcv|hjkl|lorem|ipsum)/i.test(w),
      );
      if (
        unique.size < Math.min(3, Math.ceil(words.length * 0.5)) ||
        obvious.length >= Math.ceil(words.length * 0.5)
      )
        return {
          ok: false,
          reason:
            "El texto parece repetitivo o poco legible. Usa palabras completas que describan la actividad o la justificación.",
        };
      return { ok: true };
    }
    function validateWeekEntries() {
      if (entries.length !== MAX_DAYS)
        return {
          ok: false,
          title: "Faltan o te pasaste de días",
          message:
            "Recuerda que en tu modalidad dual tienes que registrar tus días de martes a viernes. Si no laboras uno de esos días, selecciona la casilla correspondiente.",
        };
      if (entries.some((e) => !String(e.date || "").trim()))
        return {
          ok: false,
          title: "Falta una fecha",
          message:
            "Cada una de las 4 jornadas debe tener una fecha antes de continuar.",
        };
      if (new Set(entries.map((e) => e.date)).size !== MAX_DAYS)
        return {
          ok: false,
          title: "Hay fechas repetidas",
          message: "Las 4 jornadas deben corresponder a fechas distintas.",
        };
      if (entries.some((e) => !validDate(e.date)))
        return {
          ok: false,
          title: "Revisa las fechas",
          message: "Hay una fecha que no existe. Corrígela antes de continuar.",
        };
      const actual = entries.map((e) => e.date).sort(),
        expected = weekDates(actual[0]);
      if (actual.some((date, i) => date !== expected[i]))
        return {
          ok: false,
          title: "Revisa la semana",
          message:
            "Las cuatro fechas deben ser de martes a viernes de la misma semana.",
        };
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        if (
          (e.status === "laboral" || (e.status === "evento" && e.eventMode === "con")) &&
          (!validTime(e.start) || !validTime(e.end) || e.end <= e.start)
        )
          return {
            ok: false,
            title: `Revisa el horario del día ${i + 1}`,
            message:
              "Completa entrada y salida. La salida debe ser después de la entrada.",
          };
        if (e.status === "evento" && !validSpecialEvent(e,$("#school").value))
          return {ok:false,title:"Revisa el evento del día "+(i+1),message:"Selecciona el evento, su fase y la disciplina. En «Otros», indica el nombre del evento. Completa el horario para el registro interno."};
        if (e.status === "inhabil") continue;
        const check = validateActivityText(e.activity);
        if (!check.ok)
          return {
            ok: false,
            title: `Revisa la jornada ${i + 1}`,
            message: `${check.reason}\n\nCada actividad o justificación debe tener al menos 4 palabras y ser legible.`,
          };
      }
      const model = buildPageModel();
      if (!model.fits)
        return {
          ok: false,
          title: "La semana ya no cabe en una hoja",
          message:
            "Reduce el texto de una o más jornadas. El sistema calcula el espacio de los cuatro días de forma compartida para conservar el PDF en una sola página.",
        };
      return { ok: true };
    }
    function activityLineMetrics(model = buildPageModel()) {
      const slack = Math.max(0, model.maxBottom - model.bottom);
      return model.rows.map((row) => {
        const labelLines = row.special ? 1 : 0,
          used = Math.max(0, row.activityLines.length - labelLines),
          maxTotal = Math.max(
            row.activityLines.length,
            Math.floor((row.h + slack - 3) / 3.38),
          ),
          max = Math.max(used, maxTotal - labelLines);
        return { used, max };
      });
    }
    function refreshLineLimits() {
      if (!entries.length) return;
      const metrics = activityLineMetrics();
      metrics.forEach((m, i) => {
        const el = document.querySelector(`[data-lines="${i}"]`);
        if (!el) return;
        const left = Math.max(0, m.max - m.used);
        el.textContent =
          entries[i]?.status === "inhabil"
            ? "Automático"
            : `Te queda${left === 1 ? "" : "n"} ${left} línea${left === 1 ? "" : "s"}`;
        el.classList.toggle("near", m.max > 0 && m.used >= m.max - 1);
        el.classList.toggle("full", m.max > 0 && m.used >= m.max);
      });
    }
    function notifySpaceLimit() {
      const now = Date.now();
      if (now - lastSpaceNotice < 1400) return;
      lastSpaceNotice = now;
      showGuardAlert(
        "Límite de espacio alcanzado",
        "Ese cambio haría que la bitácora dejara de caber en una sola hoja. El máximo de líneas de esta jornada se calcula con base en lo que ya ocupan las otras tres. Reduce texto en otra jornada si necesitas liberar más espacio aquí.",
      );
    }
    function draftStorageKey(profileId = readActiveProfileId()) {
      return profileId ? `${DRAFT_KEY}:${profileId}` : DRAFT_KEY;
    }
    function collectDraft(profileId = readActiveProfileId()) {
      return {
        version: 2,
        profileId,
        currentId,
        weekDate: $("#weekDate")?.value || "",
        defaultStart: $("#defaultStart")?.value || "10:00",
        defaultEnd: $("#defaultEnd")?.value || "14:00",
        markdown: $("#markdown")?.checked !== false,
        identity: getIdentity(),
        entries: deepCopy(entries),
        savedAt: new Date().toISOString(),
      };
    }
    function saveDraftNow(profileId = readActiveProfileId()) {
      clearTimeout(draftTimer);
      if (isWaitingForCompany()) {
        // El modo de espera es de un solo uso: no reabrirlo al volver al sitio.
        clearDraft(profileId);
        return;
      }
      try {
        localStorage.setItem(
          draftStorageKey(profileId),
          JSON.stringify(collectDraft(profileId)),
        );
        if (dirty) setSaveState("Borrador guardado", "warn");
      } catch {
        setSaveState("No se pudo guardar el borrador", "bad");
      }
    }
    function queueDraftSave() {
      clearTimeout(draftTimer);
      draftTimer = setTimeout(saveDraftNow, 180);
    }
    function clearDraft(profileId = readActiveProfileId()) {
      clearTimeout(draftTimer);
      try {
        localStorage.removeItem(draftStorageKey(profileId));
        if (!profileId) localStorage.removeItem(DRAFT_KEY);
      } catch {}
    }
    function restoreDraft() {
      try {
        const activeId = readActiveProfileId();
        const scopedKey = draftStorageKey(activeId);
        let raw = localStorage.getItem(scopedKey);
        let fromLegacyKey = false;
        if (!raw && scopedKey !== DRAFT_KEY) {
          raw = localStorage.getItem(DRAFT_KEY);
          fromLegacyKey = !!raw;
        }
        if (!raw) return false;
        const d = JSON.parse(raw);
        if (!d || !d.identity || !Array.isArray(d.entries)) return false;
        if (d.identity.company === LIMBO_COMPANY) {
          // Limpieza de borradores temporales creados en versiones anteriores.
          localStorage.removeItem(fromLegacyKey ? DRAFT_KEY : scopedKey);
          return false;
        }
        const activeName = readProfileData().name.trim().toLowerCase();
        const draftName = String(d.identity.student || "").trim().toLowerCase();
        if (d.profileId && d.profileId !== activeId) return false;
        if (!d.profileId && activeId && activeName && draftName !== activeName)
          return false;
        if (fromLegacyKey) {
          localStorage.setItem(scopedKey, raw);
          localStorage.removeItem(DRAFT_KEY);
        }
        currentId = d.currentId || null;
        entries = deepCopy(d.entries).slice(0, MAX_DAYS);
        fillIdentity(d.identity);
        $("#weekDate").value =
          weekDates(d.weekDate || entries[0]?.date)[0] || "";
        $("#defaultStart").value =
          d.defaultStart || companyDefaults($("#company").value).start;
        $("#defaultEnd").value =
          d.defaultEnd || companyDefaults($("#company").value).end;
        $("#markdown").checked = d.markdown !== false;
        renderDays();
        dirty = true;
        setSaveState("Borrador recuperado", "warn");
        updatePreview();
        return true;
      } catch {
        return false;
      }
    }
    window.bitacoraAlert = showGuardAlert;
    window.bitacoraConfirm = showGuardConfirm;
    window.bitacoraValidateWeek = validateWeekEntries;
    window.bitacoraValidateAuthorities = validateAuthoritiesForReview;
    window.bitacoraConfirmNames = confirmShortNames;

    function addSpecialEventFields(card,e,i) {
      if(e.status!=="evento")return;
      const school=$("#school").value, events=eventsForSchool(school);
      const selected=specialEventById(e.eventId,school);
      const option=(value,label,chosen)=>'<option value="'+escapeHtml(value)+'"'+(chosen?' selected':'')+'>'+escapeHtml(label)+'</option>';
      const eventOptions=events.map(item=>option(item.id,item.label,item.id===e.eventId)).join("");
      const phases=(selected?.phases||["no_aplica"]).map(value=>option(value,EVENT_PHASE_LABELS[value]||value,value===(e.eventPhase||"no_aplica"))).join("");
      const disciplines=(selected?.disciplines||["No aplica"]).map(value=>option(value,value,value===(e.eventDiscipline||"No aplica"))).join("");
      const field=(title,control)=>'<div class="field"><label>'+title+'</label>'+control+'</div>';
      const section=document.createElement("div");
      section.className="special-event-fields";
      section.innerHTML='<div class="special-event-grid">'+
        field("Evento",'<select data-event-field="eventId" data-event-index="'+i+'">'+option("","Selecciona el evento…",!e.eventId)+eventOptions+'</select>')+
        (e.eventId==="otros"?field("Nombre del evento",'<input data-event-field="eventName" data-event-index="'+i+'" maxlength="180" placeholder="Nombre del evento" value="'+escapeHtml(e.eventName||"")+'">'):"")+
        field("Fase",'<select data-event-field="eventPhase" data-event-index="'+i+'">'+phases+'</select>')+
        field("Disciplina",e.eventId==="otros"?
          '<input data-event-field="eventDiscipline" data-event-index="'+i+'" maxlength="100" placeholder="No aplica o disciplina" value="'+escapeHtml(e.eventDiscipline||"")+'">':
          '<select data-event-field="eventDiscipline" data-event-index="'+i+'">'+disciplines+'</select>')+
        field("Lugar o resultado obtenido (opcional)",'<input data-event-field="eventResult" data-event-index="'+i+'" maxlength="120" placeholder="Ej. 1.er lugar, finalista o participación" value="'+escapeHtml(e.eventResult||"")+'">')+
        '</div>';
      card.querySelector(".day-grid").after(section);
    }

    function addWeeklyAbsenceControl(host){
      if(isWaitingForCompany()||!hasCompleteWeek(entries))return;
      const section=document.createElement("div");
      section.className="weekly-absence";
      section.setAttribute("aria-label","Captura semanal rápida");
      const completed=WEEKLY_JOURNEY_OPTIONS.find(option=>entries.every(e=>e.status===option.status));
      section.innerHTML='<div class="weekly-absence-heading"><strong>Aplicar a toda la semana</strong><small>Captura las cuatro jornadas con un solo motivo.</small></div>'+
        '<div class="weekly-absence-options">'+WEEKLY_JOURNEY_OPTIONS.map(option=>
          '<button type="button" class="weekly-absence-option" data-kind="'+option.icon+'" data-weekly-status="'+option.status+'" aria-label="'+escapeHtml(option.title)+'" aria-pressed="false" aria-expanded="false" aria-controls="weeklyAbsenceFields"><span class="weekly-absence-icon" aria-hidden="true"></span><span class="weekly-absence-option-copy"><strong>'+escapeHtml(option.title)+'</strong><small>'+escapeHtml(option.description)+'</small></span><span class="weekly-absence-indicator" aria-hidden="true"></span></button>').join("")+'</div>'+
        (completed?'<small class="weekly-absence-summary" role="status">Las cuatro jornadas están registradas como '+(completed.status==="falta"?"falta":"sin labores")+'.</small>':'')+
        '<div id="weeklyAbsenceFields" class="weekly-absence-fields" hidden><label for="weeklyAbsenceReason"></label><div class="weekly-absence-select"><select id="weeklyAbsenceReason"></select></div><textarea id="weeklyAbsenceCustom" maxlength="900" aria-label="Motivo personalizado" placeholder="Describe el motivo de las jornadas" hidden></textarea><button type="button" id="weeklyAbsenceApply" class="btn primary" disabled>Aplicar a los cuatro días</button></div>';
      host.appendChild(section);
      const fields=section.querySelector("#weeklyAbsenceFields"), reason=section.querySelector("#weeklyAbsenceReason"),custom=section.querySelector("#weeklyAbsenceCustom"),apply=section.querySelector("#weeklyAbsenceApply");
      const options=[...section.querySelectorAll("[data-weekly-status]")];
      let status="";
      function update(){custom.hidden=reason.value!=="other";apply.disabled=!status||!reason.value||(reason.value==="other"&&!custom.value.trim());}
      options.forEach(button=>button.addEventListener("click",()=>{
        status=status===button.dataset.weeklyStatus?"":button.dataset.weeklyStatus;
        for(const option of options){
          const selected=option.dataset.weeklyStatus===status;
          option.setAttribute("aria-pressed",String(selected));
          option.setAttribute("aria-expanded",String(selected));
        }
        fields.hidden=!status;
        fields.querySelector("label").textContent=WEEKLY_JOURNEY_OPTIONS.find(option=>option.status===status)?.question||"";
        reason.innerHTML='<option value="">Selecciona el motivo…</option>'+
          reasonsForStatus(status).map(r=>'<option value="'+escapeHtml(r.id)+'">'+escapeHtml(r.label)+'</option>').join("")+
          '<option value="other">Otro motivo</option>';
        custom.value="";update();
        if(status&&!document.body.classList.contains("generator-mobile-active"))reason.focus();
      }));
      reason.addEventListener("change",update);custom.addEventListener("input",update);
      apply.addEventListener("click",()=>{
        let replacement;
        try{replacement=fillWeeklyJourneys(entries,status,reason.value,custom.value);}
        catch(error){showGuardAlert("Revisa el motivo",error.message);return;}
        const snapshot=entries,before=buildPageModel();
        entries=replacement;
        const after=buildPageModel();
        if(!after.fits&&(before.fits||after.bottom>before.bottom+.01)){entries=snapshot;notifySpaceLimit();return;}
        renderDays();markDirty();updatePreview();refreshLineLimits();
        window.dispatchEvent(new Event("bitacora-weekly-journeys-applied"));
      });
    }

    function renderDays() {
      const host = $("#days");
      host.innerHTML = "";
      if (!entries.length) {
        host.innerHTML =
          '<div class="empty">Selecciona una fecha y genera de martes a viernes, o agrega un día manualmente.</div>';
        return;
      }
      addWeeklyAbsenceControl(host);
      entries.forEach((e, i) => {
        if (e.status === "inhabil") e.activity = INHABIL_JUSTIFICATION;
        const card = document.createElement("div");
        card.className =
          "day-card" + (e.status !== "laboral" && e.status !== "evento" ? " nonwork" : "");
        const activityLabel =
          e.status === "evento" ? "Descripción del evento"
          : e.status === "falta"
            ? "Justificación de la falta"
            : e.status === "sin_labores"
              ? "Justificación de sin labores"
              : e.status === "inhabil"
                ? "Justificación de día inhábil"
                : "Actividad";
        const activityPlaceholder =
          e.status === "evento" ? "Describe las actividades que realizaste durante el evento."
          : e.status === "falta"
            ? "Explica el motivo de la inasistencia; puedes usar un motivo frecuente como base."
            : e.status === "sin_labores"
              ? "Explica por qué no hubo labores en la empresa; puedes usar un motivo frecuente como base."
              : e.status === "inhabil"
                ? INHABIL_JUSTIFICATION
                : "Puedes usar **negritas**, *cursivas* y listas con -";
        const companyAreas = companies.find((company) => company.name === $("#company").value)?.areas || [];
        const savedCustomArea = !!e.area && !companyAreas.includes(e.area);
        const areaMode = areaPickerModes.get(e);
        const editingCustom = !!companyAreas.length &&
          (areaMode === "custom" || (areaMode !== "select" && savedCustomArea));
        const areaSelectValue = savedCustomArea ? AREA_SAVED_OTHER : (e.area || "");
        const areaControl = e.status==="evento"
          ? `<input id="day-area-${i}" data-event-area="${i}" value="${escapeHtml(specialEventTitle(e))}" readonly aria-label="Área del evento">`
          : !companyAreas.length
          ? `<input id="day-area-${i}" data-index="${i}" data-key="area" value="${escapeHtml(e.area)}" maxlength="150" ${e.status !== "laboral" && !(e.status === "evento" && e.eventMode === "con") ? "disabled" : ""}>`
          : editingCustom
            ? `<div class="area-picker-control"><input class="area-custom-value" id="day-area-${i}" data-index="${i}" data-key="area" value="${escapeHtml(e.area)}" maxlength="150" placeholder="Escribe el área" ${e.status !== "laboral" && !(e.status === "evento" && e.eventMode === "con") ? "disabled" : ""}><button type="button" class="area-picker-back" data-area-options="${i}" title="Ver áreas disponibles" aria-label="Ver áreas disponibles" ${e.status !== "laboral" && !(e.status === "evento" && e.eventMode === "con") ? "disabled" : ""}>⌄</button></div>`
            : `<select class="area-picker-select" id="day-area-${i}" data-area-preset="${i}" title="${escapeHtml(e.area || "Selecciona un área")}" ${e.status !== "laboral" && !(e.status === "evento" && e.eventMode === "con") ? "disabled" : ""}>
              <option value="" ${!areaSelectValue ? "selected" : ""}>Selecciona un área…</option>
              ${companyAreas.map((area) => `<option value="${escapeHtml(area)}" ${areaSelectValue === area ? "selected" : ""}>${escapeHtml(area)}</option>`).join("")}
              ${savedCustomArea ? `<option value="${AREA_SAVED_OTHER}" selected disabled>Área personalizada</option>` : ""}
              <optgroup label="Opciones">
                <option value="${AREA_OTHER}">Otra área…</option>
                <option value="${AREA_APPLY_WEEK}" ${e.area ? "" : "disabled"}>Aplicar esta área a toda la semana</option>
              </optgroup>
            </select>`;
        const detectedReason = refreshReasonClassification(e);
        const absenceReasonId = e.reasonId || detectedReason?.id || reasonIdForText(e.status, e.activity);
        const absenceReasonOptions = reasonsForStatus(e.status).map(
          (item) =>
            `<option value="${escapeHtml(item.id)}" ${item.id === absenceReasonId ? "selected" : ""}>${escapeHtml(item.label)}</option>`,
        ).join("");
        const absenceReasonControl =
          ["falta", "sin_labores"].includes(e.status)
            ? `<div class="absence-reason"><div class="absence-reason-head"><label for="absenceReason-${i}">Motivo frecuente</label><span>Opcional</span></div><select id="absenceReason-${i}" data-absence-reason="${i}"><option value="">Selecciona un motivo para usarlo como base…</option>${absenceReasonOptions}</select><small>El texto se colocará en la justificación y podrás modificarlo libremente.</small><small data-reason-detection="${i}" aria-live="polite"></small></div>`
            : "";
        card.innerHTML = `<div class="day-grid"><div class="field"><label>Fecha</label><input data-index="${i}" data-key="date" type="date" value="${escapeHtml(e.date)}"></div><div class="field"><label>Tipo de día</label><select data-index="${i}" data-key="status"><option value="laboral" ${e.status === "laboral" ? "selected" : ""}>Con labores</option><option value="sin_labores" ${e.status === "sin_labores" ? "selected" : ""}>Sin labores</option><option value="inhabil" ${e.status === "inhabil" ? "selected" : ""}>Día inhábil</option><option value="falta" ${e.status === "falta" ? "selected" : ""}>Falta</option><option value="evento" ${e.status === "evento" ? "selected" : ""}>Evento especial</option></select></div><div class="field"><label>Entrada</label><input data-index="${i}" data-key="start" type="time" value="${escapeHtml(e.start)}" ${e.status !== "laboral" && !(e.status === "evento" && e.eventMode === "con") ? "disabled" : ""}></div><div class="field"><label>Salida</label><input data-index="${i}" data-key="end" type="time" value="${escapeHtml(e.end)}" ${e.status !== "laboral" && !(e.status === "evento" && e.eventMode === "con") ? "disabled" : ""}></div><div class="field"><div class="day-area-label"><label for="day-area-${i}">Área</label>${e.status!=="evento"&&!companyAreas.length ? `<button type="button" class="day-area-week" data-area-week="${i}" title="Aplicar esta área a toda la semana" aria-label="Aplicar esta área a toda la semana" ${e.status !== "laboral" && !(e.status === "evento" && e.eventMode === "con") ? "disabled" : ""}>Semana</button>` : ""}</div>${areaControl}</div><button class="icon-btn" data-delete="${i}" title="Eliminar día">×</button></div><div class="field" style="margin-top:9px">${absenceReasonControl}<label>${activityLabel}</label><textarea lang="es" spellcheck="true" data-index="${i}" data-key="activity" maxlength="${ACTIVITY_LIMIT}" placeholder="${escapeHtml(activityPlaceholder)}" ${e.status === "inhabil" ? "disabled" : ""}>${escapeHtml(e.activity)}</textarea><button type="button" class="btn spelling-trigger" data-spellcheck ${e.status === "inhabil" ? "disabled" : ""}>Revisar ortografía</button><div class="counter"><span class="line-budget" data-lines="${i}">Calculando…</span></div></div>`;
        host.appendChild(card);
        addSpecialEventFields(card,e,i);
        updateReasonIndicator(host, i);
      });
      host.querySelectorAll("[data-key]").forEach((input) => {
        const handler = () => {
          const i = +input.dataset.index,
            k = input.dataset.key;
          if (k === "status") {
            const snapshot = deepCopy(entries[i]),
              before = buildPageModel(),
              previous = entries[i].status,
              next = input.value;
            entries[i].status = next;
            if (previous !== next) { entries[i].reasonId = ""; entries[i].reasonMode = "auto"; }
            if (next === "evento" && previous !== next) {
              Object.assign(entries[i],{eventId:"",eventName:"",eventPhase:"no_aplica",eventDiscipline:"No aplica",eventMode:"con",eventResult:""});
              entries[i].activity = "";
            }
            if (next === "inhabil") entries[i].activity = INHABIL_JUSTIFICATION;
            else if (
              previous === "inhabil" &&
              entries[i].activity === INHABIL_JUSTIFICATION
            )
              entries[i].activity = "";
            const after = buildPageModel();
            if (!after.fits && after.bottom >= before.bottom - 0.01) {
              entries[i] = snapshot;
              renderDays();
              notifySpaceLimit();
              return;
            }
            showStatusNotice(next);
            renderDays();
            markDirty();
            updatePreview();
            refreshLineLimits();
            return;
          }
          if (k === "area" && input.value === "Otra área…") input.value = "";
          const previous = entries[i][k],
            before = buildPageModel();
          entries[i][k] = input.value;
          const after = buildPageModel();
          const exceedsSpace = k === "area"
            ? !after.fits && (before.fits || after.bottom > before.bottom + 0.01)
            : !after.fits && after.bottom >= before.bottom - 0.01;
          if (exceedsSpace) {
            entries[i][k] = previous;
            input.value = previous ?? "";
            if (k === "activity") {
              const c = host.querySelector(`[data-count="${i}"]`);
              if (c) c.textContent = String(previous ?? "").length;
              notifySpaceLimit();
            } else
              showGuardAlert(
                "Límite de espacio alcanzado",
                "Ese cambio haría que el PDF rebasara una hoja. Reduce el contenido de otra jornada antes de ampliar este campo.",
              );
            refreshLineLimits();
            return;
          }
          if (k === "activity") {
            const c = host.querySelector(`[data-count="${i}"]`);
            if (c) c.textContent = input.value.length;
            const reasonSelect = host.querySelector(
              `[data-absence-reason="${i}"]`,
            );
            refreshReasonClassification(entries[i]);
            if (reasonSelect)
              reasonSelect.value = entries[i].reasonId || "";
            updateReasonIndicator(host, i);
          }
          if (k === "area") {
            const commonAreas = [
              ...new Set(
                entries
                  .filter((entry) => entry.status === "laboral")
                  .map((entry) => String(entry.area || "").trim())
                  .filter(Boolean),
              ),
            ];
            if (commonAreas.length === 1)
              rememberCompanyArea($("#company").value, commonAreas[0]);
          }
          markDirty();
          updatePreview();
          refreshLineLimits();
        };
        if (input.tagName === "SELECT")
          input.addEventListener("change", handler);
        else input.addEventListener("input", handler);
      });
      async function applyAreaToWeek(i) {
        const area = String(entries[i]?.area || "").trim();
        if (!area) {
          showGuardAlert("Falta el área", "Selecciona o escribe el área antes de aplicarla.");
          return;
        }
        const workingDays = entries.filter((entry) => entry.status === "laboral");
        if (workingDays.some((entry) => entry.area && entry.area.trim() !== area)) {
          const confirmed = await openGuardDialog(
            "¿Aplicar área a toda la semana?",
            "Se reemplazarán las áreas distintas de los demás días con labores.",
            { confirm: true, confirmText: "Aplicar a toda la semana", cancelText: "Cancelar" },
          );
          if (!confirmed) return;
        }
        const snapshot = workingDays.map((entry) => entry.area);
        const before = buildPageModel();
        workingDays.forEach((entry) => { entry.area = area; });
        const after = buildPageModel();
        if (!after.fits && (before.fits || after.bottom > before.bottom + 0.01)) {
          workingDays.forEach((entry, index) => { entry.area = snapshot[index]; });
          notifySpaceLimit();
          return;
        }
        rememberCompanyArea($("#company").value, area);
        renderDays();
        markDirty();
        updatePreview();
      }


      host.querySelectorAll("[data-event-field]").forEach(input=>{
        const key=input.dataset.eventField;
        input.addEventListener(input.tagName==="INPUT"?"input":"change",()=>{
          const i=Number(input.dataset.eventIndex),e=entries[i],school=$("#school").value;
          if(!e||e.status!=="evento")return;
          const before={...e};
          const oldEvent=specialEventById(e.eventId,school);
          const oldSuggested=specialEventText(oldEvent,e.eventPhase,e.eventDiscipline,e.eventName,e.eventResult);
          e[key]=input.value;
          if(key==="eventId"){
            const event=specialEventById(e.eventId,school);
            e.eventName="";
            e.eventResult="";
            e.eventPhase=event?.phases?.[0]||"no_aplica";
            e.eventDiscipline=event?.disciplines?.[0]||"No aplica";
          }
          const event=specialEventById(e.eventId,school);
          const suggested=specialEventText(event,e.eventPhase,e.eventDiscipline,e.eventName,e.eventResult);
          if(!String(e.activity||"").trim()||e.activity===oldSuggested)
            e.activity=suggested;
          const model=buildPageModel();
          if(!model.fits){
            entries[i]=before;
            notifySpaceLimit();
            renderDays();
            return;
          }
          if(input.tagName==="INPUT"){
            const area=host.querySelector('textarea[data-index="'+i+'"][data-key="activity"]');
            if(area)area.value=e.activity||"";
            const eventArea=host.querySelector('[data-event-area="'+i+'"]');
            if(eventArea)eventArea.value=specialEventTitle(e);
          }else renderDays();
          markDirty();
          updatePreview();
          refreshLineLimits();
        });
      });

      host.querySelectorAll("[data-area-preset]").forEach((select) =>
        select.addEventListener("change", async () => {
          const i = +select.dataset.areaPreset;
          const next = select.value;
          if (next === AREA_APPLY_WEEK) {
            select.value = entries[i].area && !companies.find((company) =>
              company.name === $("#company").value)?.areas?.includes(entries[i].area)
                ? AREA_SAVED_OTHER : entries[i].area || "";
            await applyAreaToWeek(i);
            return;
          }
          if (next === AREA_OTHER) {
            areaPickerModes.set(entries[i], "custom");
            entries[i].area = "";
            renderDays();
            host.querySelector(`input[data-index="${i}"][data-key="area"]`)?.focus();
            markDirty();
            updatePreview();
            return;
          }
          const previous = entries[i].area;
          const before = buildPageModel();
          entries[i].area = next;
          const after = buildPageModel();
          if (!after.fits && (before.fits || after.bottom > before.bottom + 0.01)) {
            entries[i].area = previous;
            notifySpaceLimit();
          } else {
            areaPickerModes.delete(entries[i]);
            if (next) rememberCompanyArea($("#company").value, next);
            markDirty();
            updatePreview();
          }
          renderDays();
        }),
      );

      host.querySelectorAll("[data-area-options]").forEach((button) =>
        button.addEventListener("click", () => {
          const i = +button.dataset.areaOptions;
          areaPickerModes.set(entries[i], "select");
          renderDays();
          host.querySelector(`[data-area-preset="${i}"]`)?.focus();
        }),
      );

      host.querySelectorAll("[data-area-week]").forEach((button) =>
        button.addEventListener("click", () => applyAreaToWeek(+button.dataset.areaWeek)),
      );
      host.querySelectorAll("[data-absence-reason]").forEach((select) =>
        select.addEventListener("change", async () => {
          const i = +select.dataset.absenceReason,
            preset = reasonForId(entries[i]?.status, select.value);
          if (!["falta", "sin_labores"].includes(entries[i]?.status)) return;
          if (!preset) {
            if (!select.value) {
              entries[i].reasonId = "";
              entries[i].reasonMode = "auto";
              refreshReasonClassification(entries[i]);
              const updated = host.querySelector(`[data-absence-reason="${i}"]`);
              if (updated) updated.value = entries[i].reasonId || "";
              updateReasonIndicator(host, i);
              markDirty();
            }
            return;
          }
          const current = String(entries[i].activity || "").trim(),
            currentPresetId = reasonIdForText(entries[i].status, current);
          if (current && !currentPresetId && current !== preset.text) {
            const replace = await openGuardDialog(
              "¿Reemplazar la justificación?",
              "Ya escribiste una justificación personalizada. Si continúas, el motivo frecuente reemplazará ese texto; después podrás editarlo libremente.",
              {
                confirm: true,
                confirmText: "Usar motivo",
                cancelText: "Conservar mi texto",
              },
            );
            if (!replace) {
              select.value = reasonIdForText(entries[i].status, current);
              return;
            }
          }
          const previous = entries[i].activity,
            before = buildPageModel();
          entries[i].activity = preset.text;
          entries[i].reasonId = preset.id;
          entries[i].reasonMode = "manual";
          const after = buildPageModel();
          if (!after.fits && after.bottom >= before.bottom - 0.01) {
            entries[i].activity = previous;
            entries[i].reasonId = currentPresetId;
            entries[i].reasonMode = currentPresetId ? "manual" : "auto";
            select.value = currentPresetId;
            notifySpaceLimit();
            return;
          }
          const textarea = host.querySelector(
            `textarea[data-index="${i}"][data-key="activity"]`,
          );
          if (textarea) textarea.value = preset.text;
          updateReasonIndicator(host, i);
          markDirty();
          updatePreview();
          refreshLineLimits();
        }),
      );
      host.querySelectorAll("[data-delete]").forEach((b) =>
        b.addEventListener("click", () => {
          entries.splice(+b.dataset.delete, 1);
          renderDays();
          markDirty();
          updatePreview();
          refreshLineLimits();
        }),
      );
      refreshLineLimits();
    }
    async function generateWeek({ mobileArea, mobileNoWork = false, mobileHours = false, preserveExisting = false } = {}) {
      const setup = weekSetup(
        $("#weekDate").value,
        isWaitingForCompany() || mobileNoWork ? "10:00" : $("#defaultStart").value,
        isWaitingForCompany() || mobileNoWork ? "14:00" : $("#defaultEnd").value,
      );
      const error = $("#weekError");
      error.hidden = !setup.error;
      error.textContent = setup.error || "";
      ["weekDate", "defaultStart", "defaultEnd"].forEach((id) =>
        $("#" + id).removeAttribute("aria-invalid"),
      );
      if (setup.error) {
        $("#" + setup.field).setAttribute("aria-invalid", "true");
        $("#" + setup.field).focus();
        return false;
      }
      if (preserveExisting && !isWaitingForCompany() &&
          entries.length === setup.dates.length && setup.dates.every((date,index)=>entries[index]?.date===date)) {
        if (mobileArea !== undefined || mobileHours) {
          if (entries.some(e=>e.status==="laboral" && e.activity?.trim() &&
                ((mobileArea!==undefined && e.area!==mobileArea) || (mobileHours && (e.start!==$("#defaultStart").value || e.end!==$("#defaultEnd").value)))) &&
              !(await showGuardConfirm("¿Actualizar toda la semana?", "Se reemplazarán los datos individuales de horario o área de las jornadas laborales."))) return false;
          const snapshot = deepCopy(entries), before = buildPageModel();
          entries.forEach(e=>{if(e.status==="laboral"){if(mobileArea!==undefined)e.area=mobileArea;if(mobileHours){e.start=$("#defaultStart").value;e.end=$("#defaultEnd").value;}}});
          const after=buildPageModel();
          if(!after.fits&&(before.fits||after.bottom>before.bottom+.01)){entries=snapshot;notifySpaceLimit();return false;}
          renderDays();markDirty();updatePreview();refreshLineLimits();
        }
        return true;
      }
      if (
        !isWaitingForCompany() &&
        entries.some((e) => e.activity?.trim()) &&
        !(await openGuardDialog(
          "¿Reemplazar las jornadas?",
          "La semana nueva reemplazará las actividades actuales.",
          { confirm: true, confirmText: "Reemplazar" },
        ))
      )
        return false;
      if (isWaitingForCompany() && waitingAnswer &&
          entries.length === MAX_DAYS &&
          setup.dates.every((date, index) => entries[index]?.date === date)) return true;
      entries = isWaitingForCompany()
        ? waitingWeekEntries(setup.dates[0])
        : setup.dates.map((date) => blankEntry(date));
      if (!isWaitingForCompany() && mobileArea !== undefined) entries.forEach(e=>{e.area=mobileArea;});
      waitingAnswer = "";
      $("#weekHint").textContent = isWaitingForCompany()
        ? "Semana registrada. Si no tienes información adicional, puedes continuar a las firmas."
        : `Del ${setup.dates[0].split("-").reverse().join("/")} al ${setup.dates[3].split("-").reverse().join("/")}. Ajusta abajo solo lo que cambie.`;
      renderDays();
      markDirty();
      updatePreview();
      if (isWaitingForCompany()) {
        const wantsToRegister = await openGuardDialog(
          "¿Quieres registrar algo durante la espera?",
          "Puedes agregar actividades o gestiones de seguimiento realizadas en esos días. Si no tienes nada que registrar, continuarás directamente a las firmas.",
          { confirm: true, confirmText: "Sí, registrar", cancelText: "No, ir a firmas" },
        );
        waitingAnswer = wantsToRegister ? "yes" : "no";
        if (wantsToRegister) {
          renderWaitingNotesFields();
          toggleWaitingLayout();
          $("#waitingNotesFields textarea")?.focus();
        } else {
          toggleWaitingLayout();
          window.dispatchEvent(new Event("bitacora-waiting-week-ready"));
        }
      }
      return true;
    }
    window.bitacoraMobileWeekInfo = () => ({
      waiting: isWaitingForCompany(),
      areas: companies.find(company=>company.name===$("#company").value)?.areas || [],
      area: entries.length && entries.every(e=>e.date && e.area===entries[0].area) && entries[0].area ? entries[0].area : blankEntry().area || "",
      dates: entries.map(e=>e.date)
    });
    window.bitacoraGenerateMobileWeek = options => generateWeek({...options,preserveExisting:true});
    window.bitacoraPrepareWaitingWeek = async () => {
      if (!isWaitingForCompany()) return true;
      const dates = weekDates($("#weekDate").value);
      if (waitingAnswer && dates.length === MAX_DAYS &&
          $("#weekDate").value === dates[0] && entries.length === MAX_DAYS &&
          dates.every((date, index) => entries[index]?.date === date)) return true;
      await generateWeek(); // Esta primera acción presenta la pregunta, no salta la respuesta «Sí».
      return false;
    };
    function updateStudentSignaturePreview() {
      const sample = $("#studentSignatureSample"),
        preview = $("#studentSignaturePreview"),
        toggle = $("#studentGenericSignature"),
        state = $("#studentSignatureSummaryState");
      if (!sample || !preview) return;
      sample.textContent = $("#student")?.value.trim() || "Nombre del alumno";
      preview.classList.toggle("enabled", toggle?.checked === true);
      if (state) {
        const introduced = readProfileData().studentSignatureIntroduced === true;
        state.textContent = toggle?.checked
          ? "Firma genérica activada"
          : introduced
            ? "Firma genérica desactivada"
            : "Revísala antes de guardar tu primera bitácora.";
      }
    }
    function syncStudentSignatureDisclosure(profile = readProfileData()) {
      const disclosure = $("#studentSignatureDisclosure");
      if (!disclosure) return;
      disclosure.open = profile.studentSignatureIntroduced !== true;
      updateStudentSignaturePreview();
    }
    function getIdentity() {
      return {
        student: $("#student").value.trim(),
        company: $("#company").value.trim(),
        school: $("#school").value.trim(),
        specialty: $("#specialty").value,
        semester: $("#semester").value,
        group: $("#group").value,
        studentGenericSignature: $("#studentGenericSignature")?.checked === true,
        authorities: {
          elaboroName: $("#elaboroName").value.trim(),
          elaboroRole: $("#elaboroRole").value.trim(),
          voboName: $("#voboName").value.trim(),
          voboRole: $("#voboRole").value.trim(),
          autorizoName: $("#autorizoName").value.trim(),
          autorizoRole: $("#autorizoRole").value.trim(),
          autorizoPaEnabled: $("#autorizoPaEnabled").checked,
          autorizoPaName: $("#autorizoPaName").value.trim(),
          autorizoPaRole: $("#autorizoPaRole").value.trim(),
        },
        instructor: {
          enabled: $("#instructorEnabled").checked,
          preset: $("#instructorPreset").value,
          name: $("#instructorName").value.trim(),
          roleMain: $("#instructorRoleMain").value.trim(),
          note: $("#instructorNote").value.trim() || "Instructor Formador",
          paEnabled: $("#instructorPaEnabled").checked,
          paName: $("#instructorPaName").value.trim(),
          paRole: $("#instructorPaRole").value.trim(),
        },
      };
    }
    function syncCompanyContext(changed = false) {
      const config = companies.find((c) => c.name === $("#company").value);
      populateInstructorSelect();
      populatePaSelects();
      if (changed) {
        $("#instructorEnabled").checked = !!config?.instructorEnabledByDefault;
        $("#autorizoPaEnabled").checked = false;
        $("#autorizoPaName").value = "";
        $("#autorizoPaRole").value = "";
        $("#instructorPaEnabled").checked = false;
        $("#instructorPaName").value = "";
        $("#instructorPaRole").value = "";
      }
      const council = $("#company").value === COUNCIL;
      $("#instructorPresetField").hidden = !instructors().length;
      $("#instructorContext").textContent = council
        ? "Selecciona un instructor precargado del Consejo"
        : "Captura manual para esta empresa";
      if (changed && council) {
        $("#autorizoName").value = COUNCIL_AUTHORITY.name;
        $("#autorizoRole").value = COUNCIL_AUTHORITY.role;
      } else if (
        changed &&
        $("#autorizoName").value.trim() === COUNCIL_AUTHORITY.name
      ) {
        $("#autorizoName").value = "";
        $("#autorizoRole").value = "";
      }
      $("#instructorPreset").value = instructors().some(
        (p) => p.name === $("#instructorName").value,
      )
        ? $("#instructorName").value
        : "__custom__";
      setInstructorEnabledUI();
      if (changed) applyCompanyDefaults();
    }
    function savedOption(id, value) {
      const select = $("#" + id);
      if (
        value &&
        !Array.from(select.options).some((o) => o.value === String(value))
      )
        select.add(new Option(value, value));
    }
    function fillIdentity(r) {
      savedOption("company", LEGACY_COMPANY_ALIASES[r.company] || r.company);
      savedOption("school", r.school);
      $("#student").value = r.student ?? "";
      $("#company").value =
        LEGACY_COMPANY_ALIASES[r.company] || (r.company ?? "");
      $("#school").value = r.school ?? DEFAULTS.school;
      configureSchool(false);
      ["specialty", "semester", "group"].forEach((id) =>
        savedOption(id, r[id]),
      );
      $("#specialty").value = r.specialty ?? DEFAULTS.specialty;
      $("#semester").value = String(r.semester ?? 4);
      const restoredGroup = String(r.group ?? "B")
        .trim()
        .toUpperCase();
      $("#group").value = restoredGroup;
      const signatureToggle = $("#studentGenericSignature");
      if (signatureToggle) signatureToggle.checked = r.studentGenericSignature === true;
      updateStudentSignaturePreview();
      const a = { ...DEFAULTS.authorities, ...(r.authorities || {}) };
      const companyRepresentative = soleCompanyRepresentative(
        $("#company").value,
      );
      $("#elaboroName").value = $("#student").value.trim();
      $("#elaboroRole").value =
        a.elaboroRole ||
        "Alumno de Educación Dual\n" +
          (schools.find((s) => s.name === $("#school").value) || schools[0])
            .shortName;
      $("#voboName").value = a.voboName || "";
      $("#voboRole").value = a.voboRole || "";
      $("#autorizoName").value =
        a.autorizoName || companyRepresentative?.name || "";
      $("#autorizoRole").value =
        a.autorizoRole || companyRepresentative?.role || "";
      $("#autorizoPaEnabled").checked = a.autorizoPaEnabled === true;
      $("#autorizoPaName").value = a.autorizoPaName || "";
      $("#autorizoPaRole").value = a.autorizoPaRole || "";
      const ins = { ...DEFAULTS.instructor, ...(r.instructor || {}) };
      $("#instructorEnabled").checked =
        r.instructor?.enabled ??
        !!companies.find((c) => c.name === $("#company").value)
          ?.instructorEnabledByDefault;
      $("#instructorPreset").value = instructors().some(
        (p) => p.name === ins.preset,
      )
        ? ins.preset
        : "__custom__";
      $("#instructorName").value = ins.name || "";
      $("#instructorRoleMain").value = ins.roleMain || "";
      $("#instructorNote").value = ins.note || "Instructor Formador";
      $("#instructorPaEnabled").checked = ins.paEnabled === true;
      $("#instructorPaName").value = ins.paName || "";
      $("#instructorPaRole").value = ins.paRole || "";
      syncCompanyContext();
      syncPaUI();
      toggleWaitingLayout();
    }
    function autoTitle() {
      const dates = entries
        .map((e) => e.date)
        .filter(Boolean)
        .sort();
      if (!dates.length) return "Bitácora semanal";
      const f = (s) => {
          const [y, m, d] = s.split("-").map(Number);
          return new Date(y, m - 1, d);
        },
        a = new Intl.DateTimeFormat("es-MX", {
          day: "numeric",
          month: "long",
        }).format(f(dates[0])),
        b = new Intl.DateTimeFormat("es-MX", {
          day: "numeric",
          month: "long",
          year: "numeric",
        }).format(f(dates.at(-1)));
      return `Semana · ${a} al ${b}`;
    }
    function collectProfileDefaults() {
      const identity = getIdentity();
      if (isWaitingForCompany()) {
        // Esta selección solo identifica la bitácora actual: conservar la empresa,
        // los responsables y horarios del perfil para la próxima semana.
        return {
          name: identity.student, school: identity.school, specialty: identity.specialty,
          semester: identity.semester, group: identity.group,
          markdown: $("#markdown").checked,
          studentGenericSignature: identity.studentGenericSignature,
        };
      }
      return {
        name: identity.student,
        school: identity.school,
        specialty: identity.specialty,
        semester: identity.semester,
        group: identity.group,
        company: identity.company,
        defaultStart: $("#defaultStart").value,
        defaultEnd: $("#defaultEnd").value,
        markdown: $("#markdown").checked,
        studentGenericSignature: identity.studentGenericSignature,
        authorities: {
          voboName: identity.authorities.voboName,
          voboRole: identity.authorities.voboRole,
          autorizoName: identity.authorities.autorizoName,
          autorizoRole: identity.authorities.autorizoRole,
          autorizoPaEnabled: identity.authorities.autorizoPaEnabled,
          autorizoPaName: identity.authorities.autorizoPaName,
          autorizoPaRole: identity.authorities.autorizoPaRole,
        },
        instructor: identity.instructor,
      };
    }
    function collectRecord() {
      return {
        id: currentId || createId(),
        profileId: readActiveProfileId(),
        title: autoTitle(),
        ...getIdentity(),
        markdown: $("#markdown").checked,
        entries: deepCopy(entries),
        updatedAt: new Date().toISOString(),
      };
    }
    function newBlank(clear = true) {
      if (clear) clearDraft();
      currentId = null;
      entries = [];
      waitingAnswer = "";
      $("#weekDate").value = "";
      const profile = readProfileData();
      const savedAuthorities = Object.fromEntries(
        Object.entries(profile.authorities || {}).filter(
          ([, value]) => String(value || "").trim(),
        ),
      );
      $("#markdown").checked = profile.markdown !== false;
      fillIdentity({
        ...DEFAULTS,
        student: profile.name || readProfile(),
        company: profile.company || DEFAULTS.company,
        school: profile.school || DEFAULTS.school,
        specialty: profile.specialty || DEFAULTS.specialty,
        semester: profile.semester || DEFAULTS.semester,
        group: profile.group || DEFAULTS.group,
        studentGenericSignature: profile.studentGenericSignature === true,
        authorities: {
          ...DEFAULTS.authorities,
          ...savedAuthorities,
        },
        instructor: {
          ...DEFAULTS.instructor,
          ...(profile.instructor || {}),
        },
      });
      applyCompanyDefaults();
      syncStudentSignatureDisclosure(profile);
      renderDays();
      dirty = false;
      setSaveState("Nueva");
      updatePreview();
    }
    function loadRecord(r) {
      currentId = r.id;
      entries = deepCopy(r.entries || []).slice(0, MAX_DAYS);
      waitingAnswer = r.company === LIMBO_COMPANY
        ? (entries.some((entry) => entry.activity !== LIMBO_DAY_DESCRIPTION) ? "yes" : "no")
        : "";
      $("#weekDate").value = weekDates(entries[0]?.date)[0] || "";
      $("#markdown").checked = r.markdown !== false;
      fillIdentity(r);
      if (waitingAnswer === "yes") renderWaitingNotesFields();
      toggleWaitingLayout();
      renderDays();
      dirty = false;
      setSaveState("Guardado");
      updatePreview();
      saveDraftNow();
    }
    function hasMissingJustification() {
      return entries.some(
        (e) =>
          (e.status === "falta" || e.status === "sin_labores") &&
          !String(e.activity || "").trim(),
      );
    }
    function validateAuthoritiesForReview() {
      const required = [
        ["elaboroName", "el nombre de quien elabora"],
        ["elaboroRole", "el cargo de quien elabora"],
        ["voboName", "el nombre de quien da el visto bueno"],
        ["voboRole", "el cargo de quien da el visto bueno"],
        ...(!isWaitingForCompany() ? [
          ["autorizoName", "el nombre de quien autoriza"],
          ["autorizoRole", "el cargo de quien autoriza"],
        ] : []),
      ];
      if (!isWaitingForCompany() && $("#autorizoPaEnabled").checked) {
        required.push(["autorizoPaName","el nombre del suplente que autoriza"],["autorizoPaRole","el cargo del suplente que autoriza"]);
      }
      if (!isWaitingForCompany() && $("#instructorEnabled").checked && $("#instructorPaEnabled").checked) {
        required.push(["instructorPaName","el nombre del instructor suplente"],["instructorPaRole","el cargo del instructor suplente"]);
      }
      const missing = required.find(
        ([id]) => !String($("#" + id)?.value || "").trim(),
      );
      if (!missing) {
        const duplicate =
          !isWaitingForCompany() && $("#autorizoPaEnabled").checked &&
          $("#autorizoPaName").value.trim().toLowerCase()===$("#autorizoName").value.trim().toLowerCase()
          ? "La persona suplente que autoriza debe ser distinta de la titular."
          : !isWaitingForCompany() && $("#instructorEnabled").checked && $("#instructorPaEnabled").checked &&
            $("#instructorPaName").value.trim().toLowerCase()===$("#instructorName").value.trim().toLowerCase()
            ? "El instructor suplente debe ser distinto del titular." : "";
        return duplicate ? {ok:false,title:"Revisa al suplente",message:duplicate} : {ok:true};
      }
      return {
        ok: false,
        field: missing[0],
        title: "Faltan datos de responsables",
        message:
          "Completa " +
          missing[1] +
          " antes de pasar a revisión. El instructor formador no es obligatorio en esta verificación.",
      };
    }
    function checkIdentity() {
      const required = [
        "student",
        "company",
        "school",
        "specialty",
        "semester",
        "group",
        "voboName",
        "voboRole",
        ...(!isWaitingForCompany() ? ["autorizoName", "autorizoRole"] : []),
      ];
      if (!isWaitingForCompany() && $("#instructorEnabled").checked)
        required.push("instructorName", "instructorRoleMain");
      if (!isWaitingForCompany() && $("#autorizoPaEnabled").checked)
        required.push("autorizoPaName","autorizoPaRole");
      if (!isWaitingForCompany() && $("#instructorEnabled").checked && $("#instructorPaEnabled").checked)
        required.push("instructorPaName","instructorPaRole");
      const missing = required.find((id) => !$("#" + id).value.trim());
      if (!missing) return true;
      showGuardAlert(
        "Falta un dato",
        "Completa los datos del alumno, la empresa y quienes firman antes de guardar o descargar.",
      );
      return false;
    }
    async function saveRecord() {
      if (!checkIdentity()) return;
      const check = validateWeekEntries();
      if (!check.ok) {
        showGuardAlert(check.title, check.message);
        return;
      }
      if (!(await confirmShortNames(isWaitingForCompany() ? "student" : "all"))) return;
      persistRecord(collectRecord());
    }
    function persistRecord(r, quiet = false) {
      const all = readStore(),
        i = all.findIndex((x) => x.id === r.id);
      if (i >= 0) all[i] = r;
      else all.unshift(r);
      if (!writeStore(all)) return false;
      currentId = r.id;
      dirty = false;
      setSaveState("Guardado");
      renderRecords();
      saveDraftNow();
      const profileAreas = [
        ...new Set(
          (r.entries || [])
            .filter((entry) => entry.status === "laboral")
            .map((entry) => String(entry.area || "").trim())
            .filter(Boolean),
        ),
      ];
      rememberProfile({
        ...collectProfileDefaults(),
        studentSignatureIntroduced: true,
        ...(profileAreas.length === 1 ? { area: profileAreas[0] } : {}),
      });
      $("#historyDisclosure").open = false;
      $("#backupDisclosure").open = false;
      if (!quiet)
        notify(
          "success",
          "Bitácora guardada",
          "La encontrarás en Registros guardados.",
        );
      return true;
    }
    let reviewingRecordId = "";
    function reviewStatusLabel(status) {
      return status === "sin_labores"
        ? "Sin labores"
        : status === "inhabil"
          ? "Día inhábil"
          : status === "falta"
            ? "Falta"
            : "Con labores";
    }
    function reviewUpdatedAt(value) {
      const date = new Date(value || "");
      if (!Number.isFinite(+date)) return "";
      return new Intl.DateTimeFormat("es-MX", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
    }
    function openRecordReview(record) {
      if (!record) return;
      reviewingRecordId = record.id || "";
      const dialog = $("#recordReviewDialog"),
        title = $("#recordReviewTitle"),
        meta = $("#recordReviewMeta"),
        content = $("#recordReviewContent");
      if (!dialog || !title || !meta || !content) return;

      const school =
          schools.find((item) => item.name === record.school)?.shortName ||
          record.school ||
          "Sin plantel",
        company =
          companies.find((item) => item.name === record.company)?.shortName ||
          record.company ||
          "Sin empresa",
        days = Array.isArray(record.entries) ? record.entries : [],
        dates = days
          .map((entry) => entry.date)
          .filter(Boolean)
          .sort(),
        period = dates.length
          ? formatDate(dates[0]) +
            (dates.length > 1 ? " – " + formatDate(dates.at(-1)) : "")
          : "Sin periodo",
        authorities = record.authorities || {},
        instructor = record.instructor || {};

      title.textContent = record.title || "Bitácora guardada";
      meta.textContent =
        period +
        (record.updatedAt
          ? " · Guardada " + reviewUpdatedAt(record.updatedAt)
          : "");

      const identityRows = [
        ["Alumno", record.student || "Sin alumno"],
        ["Plantel", school],
        ["Especialidad", record.specialty || "Sin especialidad"],
        ["Semestre", record.semester ? String(record.semester) + "°" : "—"],
        ["Grupo", record.group || "—"],
        ["Empresa", company],
      ]
        .map(
          ([label, value]) =>
            '<div class="record-review-field"><span>' +
            escapeHtml(label) +
            "</span><strong>" +
            escapeHtml(value) +
            "</strong></div>",
        )
        .join("");

      const dayCards = days.length
        ? days
            .map((entry) => {
              const laboral = (entry.status || "laboral") === "laboral";
              const when = laboral
                ? [formatTime(entry.start), formatTime(entry.end)]
                    .filter(Boolean)
                    .join(" – ")
                : "Sin horario";
              return (
                '<article class="record-review-day">' +
                '<div class="record-review-day-head"><div><strong>' +
                escapeHtml(formatDate(entry.date) || "Sin fecha") +
                '</strong><span>' +
                escapeHtml(reviewStatusLabel(entry.status)) +
                '</span></div><small>' +
                escapeHtml(when) +
                "</small></div>" +
                (laboral && entry.area
                  ? '<div class="record-review-area">' +
                    escapeHtml(entry.area) +
                    "</div>"
                  : "") +
                '<p class="record-review-activity">' +
                escapeHtml(entry.activity || "Sin actividad registrada.").replace(
                  /\n/g,
                  "<br>",
                ) +
                "</p></article>"
              );
            })
            .join("")
        : '<div class="record-review-empty">Este registro no contiene jornadas.</div>';

      const people = [
        ["Elaboró", authorities.elaboroName || record.student || "—", authorities.elaboroRole || ""],
        ["Vo.Bo.", authorities.voboName || "—", authorities.voboRole || ""],
        ["Autorizó", actingSigner({name:authorities.autorizoName,role:authorities.autorizoRole,enabled:authorities.autorizoPaEnabled,paName:authorities.autorizoPaName,paRole:authorities.autorizoPaRole}).name || "—", (authorities.autorizoPaEnabled ? "P. A. · Por ausencia del "+authorities.autorizoName+"\n"+authorities.autorizoPaRole : authorities.autorizoRole) || ""],
        ...(instructor.enabled
          ? [["Instructor formador", actingSigner({name:instructor.name,role:instructor.roleMain,enabled:instructor.paEnabled,paName:instructor.paName,paRole:instructor.paRole}).name || "—", instructor.paEnabled ? "P. A. · Por ausencia del "+instructor.name+"\n"+instructor.paRole : instructor.roleMain || ""]]
          : []),
      ]
        .map(
          ([label, name, role]) =>
            '<div class="record-review-person"><span>' +
            escapeHtml(label) +
            "</span><strong>" +
            escapeHtml(name) +
            "</strong>" +
            (role
              ? "<small>" +
                escapeHtml(role).replace(/\n/g, "<br>") +
                "</small>"
              : "") +
            "</div>",
        )
        .join("");

      content.innerHTML =
        '<section class="record-review-section"><h3>Datos generales</h3><div class="record-review-grid">' +
        identityRows +
        "</div></section>" +
        '<section class="record-review-section"><div class="record-review-section-head"><h3>Jornadas</h3><span>' +
        days.length +
        " de " +
        MAX_DAYS +
        '</span></div><div class="record-review-days">' +
        dayCards +
        "</div></section>" +
        '<section class="record-review-section"><div class="record-review-section-head"><h3>Responsables</h3><span>' +
        (record.studentGenericSignature
          ? "Firma genérica del alumno activada"
          : "Firma genérica del alumno desactivada") +
        '</span></div><div class="record-review-people">' +
        people +
        "</div></section>";

      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }
    function closeRecordReview() {
      const dialog = $("#recordReviewDialog");
      if (!dialog) return;
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
    }
    function bindRecordReviewButtons(host) {
      host.querySelectorAll("[data-review]").forEach(
        (button) =>
          (button.onclick = () => {
            const record = readStore().find(
              (item) => item.id === button.dataset.review,
            );
            if (record) openRecordReview(record);
          }),
      );
    }
    function renderRecordList(host, all, management = false) {
      if (!host) return;
      host.innerHTML = "";
      if (!all.length) {
        host.innerHTML =
          '<div class="empty">Aún no tienes bitácoras guardadas.</div>';
        return;
      }
      all.forEach((record) => {
        const node = document.createElement("div");
        node.className = "record" + (management ? "" : " home-record");
        node.innerHTML =
          `<div><strong>${escapeHtml(record.title || "Bitácora")}</strong><small>${escapeHtml(record.student || "Sin alumno")} · ${(record.entries || []).length} día(s)</small></div><div class="record-actions"><button class="record-review-button" data-review="${escapeHtml(record.id)}" type="button">Revisar</button>${
            management
              ? `<button data-open="${escapeHtml(record.id)}" type="button" aria-label="Abrir para editar" title="Abrir para editar">↗</button><button data-copy="${escapeHtml(record.id)}" type="button" aria-label="Duplicar" title="Duplicar">⧉</button><button data-remove="${escapeHtml(record.id)}" type="button" aria-label="Eliminar" title="Eliminar">⌫</button>`
              : ""
          }</div>`;
        host.appendChild(node);
      });
      bindRecordReviewButtons(host);
      if (!management) return;
      host.querySelectorAll("[data-open]").forEach(
        (button) =>
          (button.onclick = () => {
            const record = readStore().find(
              (item) => item.id === button.dataset.open,
            );
            if (record) loadRecord(record);
          }),
      );
      host.querySelectorAll("[data-copy]").forEach(
        (button) =>
          (button.onclick = () => {
            const source = readStore().find(
              (item) => item.id === button.dataset.copy,
            );
            if (!source) return;
            const copy = deepCopy(source);
            copy.id = createId();
            copy.updatedAt = new Date().toISOString();
            const records = readStore();
            records.unshift(copy);
            writeStore(records);
            renderRecords();
            loadRecord(copy);
          }),
      );
      host.querySelectorAll("[data-remove]").forEach(
        (button) =>
          (button.onclick = () => {
            if (confirm("¿Eliminar este registro?")) {
              writeStore(
                readStore().filter(
                  (item) => item.id !== button.dataset.remove,
                ),
              );
              renderRecords();
            }
          }),
      );
    }
    function renderRecords() {
      const all = recordsForActiveProfile()
        .slice()
        .sort((a, b) =>
          String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")),
        );
      renderRecordList($("#records"), all, true);
      renderRecordList($("#homeRecords"), all, false);

      const state = $("#homeHistoryState"),
        latest = $("#homeHistoryLatest");
      if (state) state.textContent = String(all.length);
      if (latest)
        latest.textContent = all.length
          ? `Última: ${all[0].title || "Bitácora guardada"}`
          : "Cuando guardes una semana, aparecerá aquí.";
    }
    function exportBackup() {
      const blob = new Blob([JSON.stringify(recordsForActiveProfile(), null, 2)], {
          type: "application/json",
        }),
        url = URL.createObjectURL(blob),
        a = document.createElement("a");
      a.href = url;
      a.download = "respaldo_bitacoras_dual.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }
    async function importBackup(file) {
      try {
        if (file.size > 5_000_000) throw new Error("El respaldo supera 5 MB.");
        const { records } = parseBackup(await file.text());
        if (
          !(await openGuardDialog(
            "Importar respaldo",
            `Se agregarán ${records.length} registros. Tus registros actuales se conservarán.`,
            { confirm: true, confirmText: "Importar" },
          ))
        )
          return;
        const all = readStore(),
          ids = new Set(all.map((r) => r.id));
        for (const record of records) {
          const copy = deepCopy(record);
          if (ids.has(copy.id)) copy.id = createId();
          ids.add(copy.id);
          copy.profileId = readActiveProfileId();
          all.push(copy);
        }
        if (!writeStore(all)) return;
        renderRecords();
        notifyImported();
      } catch (error) {
        showGuardAlert(
          "No se importó el respaldo",
          error.message || "El archivo JSON no es válido.",
        );
      }
    }

    const measureContext = document.createElement("canvas").getContext("2d"),
      ptToMm = (pt) => (pt * 25.4) / 72;
    function fontCss(s, st = "normal") {
      const px = (s * 96) / 72,
        w = st.includes("bold") ? 700 : 400,
        it = st.includes("italic") ? "italic " : "";
      return `${it}${w} ${px}px "Times New Roman", Times, serif`;
    }
    function measureMm(t, s, st = "normal") {
      measureContext.font = fontCss(s, st);
      return (measureContext.measureText(t).width * 25.4) / 96;
    }
    function parseInline(text, on) {
      if (!on) return [{ text, style: "normal" }];
      const out = [];
      let i = 0;
      while (i < text.length) {
        if (text.startsWith("**", i) || text.startsWith("__", i)) {
          const tok = text.slice(i, i + 2),
            end = text.indexOf(tok, i + 2);
          if (end >= 0) {
            out.push({ text: text.slice(i + 2, end), style: "bold" });
            i = end + 2;
            continue;
          }
        }
        if (text[i] === "*" || text[i] === "_") {
          const tok = text[i],
            end = text.indexOf(tok, i + 1);
          if (end > i + 1) {
            out.push({ text: text.slice(i + 1, end), style: "italic" });
            i = end + 1;
            continue;
          }
        }
        let n = i + 1;
        while (
          n < text.length &&
          !text.startsWith("**", n) &&
          !text.startsWith("__", n) &&
          text[n] !== "*" &&
          text[n] !== "_"
        )
          n++;
        out.push({ text: text.slice(i, n), style: "normal" });
        i = n;
      }
      return out.filter((x) => x.text);
    }
    function wrapStyled(text, max, s, on = true) {
      const lines = [];
      String(text || "")
        .split("\n")
        .forEach((raw) => {
          if (!raw) {
            lines.push([]);
            return;
          }
          let c = raw,
            prefix = "";
          const b = raw.match(/^\s*[-•]\s+(.+)$/),
            num = raw.match(/^\s*(\d+[.)])\s+(.+)$/);
          if (b) {
            prefix = "• ";
            c = b[1];
          } else if (num) {
            prefix = num[1] + " ";
            c = num[2];
          }
          const seg = [
              ...(prefix ? [{ text: prefix, style: "normal" }] : []),
              ...parseInline(c, on),
            ],
            tokens = [];
          seg.forEach((x) =>
            x.text
              .split(/(\s+)/)
              .filter(Boolean)
              .forEach((t) => tokens.push({ text: t, style: x.style })),
          );
          let cur = [],
            w = 0;
          tokens.forEach((t) => {
            const tw = measureMm(t.text, s, t.style);
            if (w + tw <= max || !cur.length) {
              cur.push(t);
              w += tw;
            } else if (/^\s+$/.test(t.text)) {
              lines.push(cur);
              cur = [];
              w = 0;
            } else {
              lines.push(cur);
              cur = [{ ...t, text: t.text.trimStart() }];
              w = measureMm(cur[0].text, s, cur[0].style);
            }
          });
          if (cur.length) lines.push(cur);
        });
      return lines.length ? lines : [[]];
    }
    function wrapPlain(t, m, s, st = "normal") {
      return wrapStyled(t, m, s, false).map((line) =>
        line.map((x) => ({ ...x, style: st })),
      );
    }
    function formatDate(iso) {
      if (!iso) return "";
      const [y, m, d] = iso.split("-").map(Number);
      return new Intl.DateTimeFormat("es-MX", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(new Date(y, m - 1, d));
    }
    function formatTime(t) {
      if (!t) return "";
      const [h, m] = t.split(":").map(Number);
      return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "p.m." : "a.m."}`;
    }
    function companySignatureName(company) {
      return signatureName(
        companies.find((c) => c.name === company) || { name: company },
      );
    }
    function authoritySignatureRoles(role, company) {
      let lines = String(role || "")
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean);
      if (company === COUNCIL)
        lines = lines.filter(
          (x) => !/^cocy?ti?e?g$/i.test(x.replace(/[^a-z]/gi, "")),
        );
      const companyName = companySignatureName(company);
      if (companyName) lines.push(companyName);
      return lines;
    }
    function buildPageModel() {
      const t = layout.table,
        widths = t.colRatio.map((r) => r * t.w),
        xs = [t.x];
      widths.forEach((w) => xs.push(xs.at(-1) + w));
      const bodyTop = t.y + t.headH,
        maxBottom = layout.signatures.y - 5,
        on = $("#markdown").checked,
        rows = entries.map((e) => {
          const presentation=bitacoraRowPresentation(e,isWaitingForCompany()),
            st=presentation.status,
            special=st!=="laboral",
            label=presentation.label,
            dateLines = wrapPlain(
              formatDate(e.date),
              widths[0] - 2.6,
              sizes.other,
              "bold",
            ),
            activityLines = special
              ? [
                  ...wrapPlain(label, widths[1] - 3.2, sizes.activity, "bold"),
                  ...wrapStyled(
                    e.activity,
                    widths[1] - 3.2,
                    sizes.activity,
                    on,
                  ),
                ]
              : wrapStyled(e.activity, widths[1] - 3.2, sizes.activity, on),
            timeLines = presentation.event ? [] : !presentation.showTime
              ? wrapPlain("-", widths[2] - 2.6, sizes.other)
              : wrapPlain(
                  formatTime(e.start) + " - " + formatTime(e.end),
                  widths[2] - 2.6,
                  sizes.other,
                ),
            areaLines = wrapPlain(presentation.area, widths[3] - 3.2, sizes.other),
            h = Math.max(
              10.5,
              dateLines.length * 3.65 + 3,
              activityLines.length * 3.38 + 3,
              timeLines.length * 3.65 + 3,
              areaLines.length * 3.65 + 3,
            );
          return {
            e,
            st,
            special,
            fill:presentation.fill,
            label,
            dateLines,
            activityLines,
            timeLines,
            areaLines,
            h,
          };
        }),
        bottom = bodyTop + rows.reduce((s, r) => s + r.h, 0);
      return {
        xs,
        widths,
        rows,
        bodyTop,
        bottom,
        maxBottom,
        fits: bottom <= maxBottom,
      };
    }
    const mm = (v, p) => v * p;
    function setFont(c, s, st, p) {
      const px = ptToMm(s) * p,
        w = st.includes("bold") ? 700 : 400,
        it = st.includes("italic") ? "italic " : "";
      c.font = `${it}${w} ${px}px "Times New Roman", Times, serif`;
    }
    function drawText(c, t, x, y, s, st, a, col, p, maxWidth) {
      if (maxWidth)
        s = Math.min(s, (s*maxWidth)/Math.max(measureMm(t,s,st),0.01));
      setFont(c, s, st, p);
      c.fillStyle = col || "#000";
      c.textAlign = a || "left";
      c.textBaseline = "alphabetic";
      c.fillText(t, mm(x, p), mm(y, p));
    }
    function drawGenericStudentSignature(c, text, cx, y, maxWidth, p) {
      const value = String(text || "").trim();
      if (!value) return;
      c.save();
      const px = ptToMm(15) * p;
      c.font = `italic 500 ${px}px "Segoe Script", "Snell Roundhand", "Brush Script MT", cursive`;
      const measured = Math.max(c.measureText(value).width, 1),
        scaleX = Math.min(1, mm(maxWidth, p) / measured);
      c.translate(mm(cx, p), mm(y, p));
      c.rotate(-0.035);
      c.scale(scaleX, 1);
      c.fillStyle = "#1646a8";
      c.textAlign = "center";
      c.textBaseline = "alphabetic";
      c.fillText(value, 0, 0);
      c.restore();
    }
    function line(c, x1, y1, x2, y2, w, col, p) {
      c.beginPath();
      c.moveTo(mm(x1, p), mm(y1, p));
      c.lineTo(mm(x2, p), mm(y2, p));
      c.lineWidth = mm(w || 0.22, p);
      c.strokeStyle = col || "#333";
      c.stroke();
    }
    function rect(c, x, y, w, h, fill, stroke, lw, p) {
      if (fill) {
        c.fillStyle = fill;
        c.fillRect(mm(x, p), mm(y, p), mm(w, p), mm(h, p));
      }
      if (stroke) {
        c.lineWidth = mm(lw || 0.22, p);
        c.strokeStyle = stroke;
        c.strokeRect(mm(x, p), mm(y, p), mm(w, p), mm(h, p));
      }
    }
    function drawStudentDataMatrix(c, identity, p) {
      const value = createMatrixPayload(identity);
      if (!value || !globalThis.bwipjs?.toCanvas) return false;

      const code = document.createElement("canvas");
      try {
        globalThis.bwipjs.toCanvas(code, {
          bcid: "datamatrix",
          text: value,
          scale: 10,
          padding: 0,
          includetext: false,
        });
      } catch {
        return false;
      }

      const size = 22,
        quiet = 1.8,
        x = 2.4,
        y = 2.4;
      rect(
        c,
        x - quiet,
        y - quiet,
        size + quiet * 2,
        size + quiet * 2,
        "#fff",
        null,
        0,
        p,
      );
      c.save();
      c.imageSmoothingEnabled = false;
      c.drawImage(
        code,
        mm(x, p),
        mm(y, p),
        mm(size, p),
        mm(size, p),
      );
      c.restore();
      return true;
    }
    function styled(c, lines, x, y, s, lh, p) {
      lines.forEach((ln, ri) => {
        let cx = x;
        ln.forEach((seg) => {
          drawText(
            c,
            seg.text,
            cx,
            y + ri * lh,
            s,
            seg.style,
            "left",
            "#000",
            p,
          );
          cx += measureMm(seg.text, s, seg.style);
        });
      });
    }
    function centered(c, lines, cx, top, h, s, lh, p) {
      const total = lines.length * lh,
        first = top + (h - total) / 2 + lh * 0.78;
      lines.forEach((ln, i) => {
        const t = ln.map((x) => x.text).join(""),
          styles = [...new Set(ln.map((x) => x.style))],
          st = styles.length === 1 ? styles[0] : "normal";
        drawText(c, t, cx, first + i * lh, s, st, "center", "#000", p);
      });
    }
    function drawPdfPage(canvas, p) {
      const model = buildPageModel(),
        id = { ...getIdentity(), entries: deepCopy(entries) };
      const c=prepareLetterPage(canvas,p);
      const matrixReady = drawStudentDataMatrix(c, id, p);
      if (logoImage && logoImage.complete && logoImage.naturalWidth)
        c.drawImage(
          logoImage,
          mm(layout.logo.x + (layout.logo.w * 0.0375) / 2, p),
          mm(
            layout.logo.y +
              (layout.logo.h -
                (layout.logo.w * 0.9625) /
                  (logoImage.naturalWidth / logoImage.naturalHeight)) /
                2,
            p,
          ),
          mm(layout.logo.w * 0.9625, p),
          mm(
            (layout.logo.w * 0.9625) /
              (logoImage.naturalWidth / logoImage.naturalHeight),
            p,
          ),
        );
      rect(
        c,
        layout.strip.x,
        layout.strip.y,
        layout.strip.w,
        layout.strip.h,
        "#808080",
        null,
        0,
        p,
      );
      drawText(
        c,
        (id.school || "INSTITUCIÓN EDUCATIVA").toUpperCase(),
        layout.strip.x + layout.strip.w / 2,
        layout.strip.y + 4.35,
        sizes.strip,
        "bold",
        "center",
        "#fff",
        p,
      );
      const A = "PROGRAMA DE FORMACIÓN ",
        B = "DUAL",
        tw =
          measureMm(A, sizes.title, "bold") + measureMm(B, sizes.title, "bold"),
        sx = (PAGE.w - tw) / 2;
      drawText(
        c,
        A,
        sx,
        layout.programY,
        sizes.title,
        "bold",
        "left",
        "#000",
        p,
      );
      drawText(
        c,
        B,
        sx + measureMm(A, sizes.title, "bold"),
        layout.programY,
        sizes.title,
        "bold",
        "left",
        "#bd8d2d",
        p,
      );
      drawText(
        c,
        "BITÁCORA SEMANAL",
        PAGE.w / 2,
        layout.bitacoraY,
        sizes.title,
        "bold",
        "center",
        "#000",
        p,
      );
      drawText(
        c,
        "Nombre del alumno: " + id.student,
        layout.table.x,
        layout.metaY[0],
        sizes.meta,
        "bold",
        "left",
        "#000",
        p,
      );
      drawText(
        c,
        "Nombre de la empresa: " + id.company,
        layout.table.x,
        layout.metaY[1],
        sizes.meta,
        "bold",
        "left",
        "#000",
        p,
      );
      drawText(
        c,
        `Especialidad: ${id.specialty}    Semestre: ${id.semester}°    Grupo: ${id.group}`,
        layout.table.x,
        layout.metaY[2],
        sizes.meta,
        "bold",
        "left",
        "#000",
        p,
      );
      const t = layout.table,
        { xs, widths, rows } = model;
      rect(c, t.x, t.y, t.w, t.headH, null, "#333", 0.22, p);
      for (let i = 1; i < xs.length - 1; i++)
        line(c, xs[i], t.y, xs[i], model.bottom, 0.22, "#333", p);
      [
        "FECHA",
        "ACTIVIDADES REALIZADAS",
        "HORARIOS",
        "ÁREA DONDE REALIZÓ LA ACTIVIDAD",
      ].forEach((h, i) =>
        drawText(
          c,
          h,
          i === 0 || i === 2 ? xs[i] + widths[i] / 2 : xs[i] + 1.2,
          t.y + 5.25,
          sizes.tableHead,
          "bold",
          i === 0 || i === 2 ? "center" : "left",
          "#000",
          p,
        ),
      );
      let y = t.y + t.headH;
      rows.forEach((r) => {
        rect(
          c,
          t.x,
          y,
          t.w,
          r.h,
          r.fill,
          "#333",
          0.22,
          p,
        );
        centered(
          c,
          r.dateLines,
          xs[0] + widths[0] / 2,
          y,
          r.h,
          sizes.other,
          3.65,
          p,
        );
        r.st === "evento"
          ? (drawText(c, "EVENTO", xs[1] + widths[1] / 2, y + 3.7, sizes.activity, "bold", "center", "#000", p),
             styled(c, r.activityLines.slice(1), xs[1] + 1.5, y + 3.7 + 3.38, sizes.activity, 3.38, p))
          : r.special
          ? centered(
              c,
              r.activityLines,
              xs[1] + widths[1] / 2,
              y,
              r.h,
              sizes.activity,
              3.65,
              p,
            )
          : styled(
              c,
              r.activityLines,
              xs[1] + 1.5,
              y + 3.7,
              sizes.activity,
              3.38,
              p,
            );
        centered(
          c,
          r.timeLines,
          xs[2] + widths[2] / 2,
          y,
          r.h,
          sizes.other,
          3.65,
          p,
        );
        centered(
          c,
          r.areaLines,
          xs[3] + widths[3] / 2,
          y,
          r.h,
          sizes.other,
          3.65,
          p,
        );
        y += r.h;
      });
      const s = layout.signatures,
        sw = isWaitingForCompany() ? [s.w / 2, s.w / 2] : s.colRatio.map((r) => r * s.w),
        sx2 = [s.x];
      sw.forEach((w) => sx2.push(sx2.at(-1) + w));
      const companyName = companySignatureName(id.company);
      const authSigner = actingSigner({
        name:id.authorities.autorizoName,role:id.authorities.autorizoRole,
        enabled:id.authorities.autorizoPaEnabled,
        paName:id.authorities.autorizoPaName,paRole:id.authorities.autorizoPaRole
      });
      const instructorSigner = actingSigner({
        name:id.instructor.name,role:id.instructor.roleMain,
        enabled:id.instructor.paEnabled,
        paName:id.instructor.paName,paRole:id.instructor.paRole
      });
      const cells = [
          {
            h: "Elaboró",
            n: id.authorities.elaboroName,
            r: schoolSignatureRole(
              id.authorities.elaboroRole,
              schools.find((s) => s.name === id.school) || { name: id.school },
            ),
            on: true,
          },
          {
            h: "Vo.Bo",
            n: id.authorities.voboName,
            r: schoolSignatureRole(
              id.authorities.voboRole,
              schools.find((s) => s.name === id.school) || { name: id.school },
            ),
            on: true,
          },
          {
            h: "Autorizó",
            n: authSigner.name,
            r: authSigner.byAbsence
              ? [authSigner.role.split("\n")[0],authSigner.absenceLine,companyName].filter(Boolean)
              : authoritySignatureRoles(id.authorities.autorizoRole,id.company),
            on: true,
          },
          {
            h: "Vo.Bo",
            n: instructorSigner.name,
            r: instructorSigner.byAbsence
              ? [instructorSigner.role.split("\n")[0],instructorSigner.absenceLine,id.instructor.note,companyName].filter(Boolean)
              : [id.instructor.roleMain, id.instructor.note, companyName].filter(Boolean),
            on: id.instructor.enabled,
          },
        ];
      cells.forEach((cell, i) => {
        if (!cell.on || (isWaitingForCompany() && i >= 2)) return;
        const cx = sx2[i] + sw[i] / 2;
        drawText(
          c,
          cell.h,
          cx,
          s.y + 5.4,
          sizes.signatureHead,
          "bold",
          "center",
          "#000",
          p,
        );
        if (i < 3)
          drawText(
            c,
            [
              "FIRMA DEL ALUMNO:",
              "FIRMA DE VINCULACIÓN:",
              "FIRMA DEL ASESOR DE LA EMPRESA:",
            ][i],
            cx,
            s.y + 9.1,
            5.4,
            "normal",
            "center",
            "#555",
            p,
          );
        if (i === 0 && id.studentGenericSignature)
          drawGenericStudentSignature(
            c,
            id.student,
            cx,
            s.lineY - 1.3,
            sw[i] * 0.7,
            p,
          );
        line(
          c,
          cx - sw[i] * 0.39,
          s.lineY,
          cx + sw[i] * 0.39,
          s.lineY,
          0.22,
          "#222",
          p,
        );
        drawText(
          c,
          cell.n,
          cx,
          s.lineY + 3.55,
          sizes.name,
          "bold",
          "center",
          "#000",
          p,
          sw[i]-3,
        );
        cell.r
          .slice(0, 4)
          .forEach((r, j) =>
            drawText(
              c,
              r,
              cx,
              s.lineY + 6.4 + j * 2.75,
              r.toLowerCase() === "instructor formador"
                ? sizes.note
                : sizes.role,
              r.toLowerCase() === "instructor formador" ? "normal" : "italic",
              "center",
              r.toLowerCase() === "instructor formador" ? "#555" : "#000",
              p,
              sw[i]-3,
            ),
          );
      });
      return { ...model, matrixReady };
    }
    let previewTimer;
    function updatePreview() {
      clearTimeout(previewTimer);
      previewTimer = setTimeout(() => {
        const m = buildPageModel(),
          s = $("#fitState");
        s.className = "pill" + (m.fits ? "" : " bad");
        s.textContent = m.fits
          ? "Cabe en una página"
          : "Excede el espacio fijo";
        $("#pdfBtn").disabled = !m.fits || !entries.length;
        $("#mobilePdf").disabled = !m.fits || !entries.length;
        if ($("#preview").getClientRects().length)
          drawPdfPage(
            $("#preview"),
            Math.min(6, Math.max(3, devicePixelRatio * 3)),
          );
      }, 120);
    }
    const previewObserver = new IntersectionObserver((items) => {
      if (items.some((item) => item.isIntersecting)) updatePreview();
    });
    previewObserver.observe($("#preview"));

    function dataUrlToBytes(url) {
      const bin = atob(url.split(",")[1]),
        b = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
      return b;
    }
    function asciiBytes(t) {
      const b = new Uint8Array(t.length);
      for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i) & 255;
      return b;
    }
    function concatBytes(parts) {
      const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
      let o = 0;
      parts.forEach((p) => {
        out.set(p, o);
        o += p.length;
      });
      return out;
    }
    function createPdf(jpeg, w, h) {
      const pw = LETTER_PDF_POINTS.w,
        ph = LETTER_PDF_POINTS.h,
        content = asciiBytes(
          `q\n${pw.toFixed(4)} 0 0 ${ph.toFixed(4)} 0 0 cm\n/Im0 Do\nQ\n`,
        ),
        obj = [];
      obj[1] = asciiBytes("<< /Type /Catalog /Pages 2 0 R >>");
      obj[2] = asciiBytes("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
      obj[3] = asciiBytes(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw.toFixed(4)} ${ph.toFixed(4)}] /Resources << /ProcSet [/PDF /ImageC] /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`,
      );
      obj[4] = concatBytes([
        asciiBytes(`<< /Length ${content.length} >>\nstream\n`),
        content,
        asciiBytes("endstream"),
      ]);
      obj[5] = concatBytes([
        asciiBytes(
          `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
        ),
        jpeg,
        asciiBytes("\nendstream"),
      ]);
      const chunks = [asciiBytes("%PDF-1.4\n%PDF\n")],
        off = [0];
      let pos = chunks[0].length;
      for (let i = 1; i <= 5; i++) {
        off[i] = pos;
        const x = concatBytes([
          asciiBytes(i + " 0 obj\n"),
          obj[i],
          asciiBytes("\nendobj\n"),
        ]);
        chunks.push(x);
        pos += x.length;
      }
      let xr = "xref\n0 6\n0000000000 65535 f \n";
      for (let i = 1; i <= 5; i++)
        xr += String(off[i]).padStart(10, "0") + " 00000 n \n";
      xr += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${pos}\n%%EOF\n`;
      chunks.push(asciiBytes(xr));
      return concatBytes(chunks);
    }
    function safeFileName() {
      return (
        (autoTitle()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-zA-Z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "") || "Bitacora_semanal") + ".pdf"
      );
    }
    function isMobileLike() {
      return (
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
        matchMedia("(max-width: 720px) and (pointer: coarse)").matches
      );
    }
    async function deliverPdf(blob, name) {
      const file = new File([blob], name, { type: "application/pdf" });
      if (
        isMobileLike() &&
        navigator.share &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        try {
          await navigator.share({
            files: [file],
            title: "Bitácora semanal",
            text: "PDF de la bitácora semanal",
          });
          return "shared";
        } catch (err) {
          if (err && err.name === "AbortError") return "cancelled";
        }
      }
      const url = URL.createObjectURL(blob);
      if (isMobileLike()) {
        const a = document.createElement("a");
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = "Abrir PDF";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        return "opened";
      }
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      return "downloaded";
    }
    // Conserva un enlace real como alternativa al intento automático en Safari.
    let finalPdfUrl=null;
    function startMobileFinalDelivery(blob,name){
      if(finalPdfUrl)URL.revokeObjectURL(finalPdfUrl);
      const url=URL.createObjectURL(blob);
      finalPdfUrl=url;
      const dialog=$("#finalPdfReadyDialog");
      const download=$("#finalPdfDownload");
      const share=$("#finalPdfShare");
      const file=new File([blob],name,{type:"application/pdf"});
      if(download){
        download.href=url;
        download.download=name;
        if(/iPhone|iPad|iPod/i.test(navigator.userAgent))
          download.target="_blank";
        else download.removeAttribute("target");
      }
      if(share){
        const supported=Boolean(navigator.share&&
          (!navigator.canShare||navigator.canShare({files:[file]})));
        share.hidden=!supported;
        share.onclick=async()=>{
          try{
            await navigator.share({files:[file],title:"Bitácora semanal"});
          }catch(err){
            if(err?.name!=="AbortError")
              notify("error","No se pudo compartir","Usa el botón Guardar o abrir PDF.");
          }
        };
      }
      // El click intenta iniciar la descarga; el diálogo posterior permite
      // retomarla con un gesto explícito si el navegador la bloquea.
      const anchor=document.createElement("a");
      anchor.href=url;
      anchor.download=name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      if(dialog){
        requestAnimationFrame(()=>{
          if(typeof dialog.showModal==="function"&&!dialog.open)dialog.showModal();
        });
      }
      return "attempted";
    }
    function showDeliveryTips() {
      const d = $("#deliveryDialog");
      if (!d) return;
      if (typeof d.showModal === "function") {
        if (!d.open)
          requestAnimationFrame(() => {
            if (!d.open) d.showModal();
          });
      } else {
        alert(
          "PDF listo. Recomendación: imprime 3 copias y reúne las firmas. Si activaste la firma genérica del alumno, confirma que tu plantel o empresa la acepte; las firmas de terceros deben recabarse conforme al procedimiento oficial.",
        );
      }
    }
    function canvasToJpegBytes(canvas, quality = 0.96) {
      return new Promise((resolve, reject) => {
        canvas.toBlob(
          async (blob) => {
            if (!blob) {
              reject(new Error("No se pudo generar la imagen del PDF."));
              return;
            }
            try {
              resolve(new Uint8Array(await blob.arrayBuffer()));
            } catch (err) {
              reject(err);
            }
          },
          "image/jpeg",
          quality,
        );
      });
    }
    let pdfRequestActive=false;
    async function downloadPdf() {
      if(pdfRequestActive)return;
      pdfRequestActive=true;
      try{
      if (!checkIdentity()) return;
      const check = validateWeekEntries();
      if (!check.ok) {
        showGuardAlert(check.title, check.message);
        return;
      }
      if (!(await confirmShortNames(isWaitingForCompany() ? "student" : "all"))) return;
      const m = buildPageModel();
      if (!m.fits) {
        showGuardAlert(
          "La semana no cabe en una hoja",
          "Reduce un poco el texto antes de exportar.",
        );
        return;
      }
      const saved = persistRecord(collectRecord(), true);
      // La despedida se activa por fecha de emisión y plantel, no manualmente.
      const scheduledFarewell=finalBitacoraMessages(messageConfig,{
        date:mexicoDate(),
        profile:{school:$("#school")?.value||"",specialty:$("#specialty")?.value||""},
        profileId:readActiveProfileId(),
        storage:window.localStorage,
        sessionStorage:window.sessionStorage
      }).some(event=>event.trigger?.type==="graduation");
      const mobileFinal=requiresFarewellBeforePdf({
        mobile:isMobileLike(),final:scheduledFarewell,saved
      });
      const b = $("#pdfBtn"),
        mb = $("#mobilePdf"),
        old = b.textContent,
        oldm = mb.textContent;
      b.disabled = mb.disabled = true;
      b.textContent = mb.textContent = "Generando…";
      try {
        if(mobileFinal){
          b.textContent=mb.textContent="Esperando despedida…";
          await waitForFinalFarewell({
            school:$("#school")?.value||"",
            specialty:$("#specialty")?.value||""
          });
          b.textContent=mb.textContent="Generando…";
        }
        const canvas = document.createElement("canvas");
        const rendered = drawPdfPage(canvas, 11.81);
        if (!rendered.matrixReady)
          throw new Error(
            "No se pudo generar el Data Matrix de identificación. Recarga la página antes de descargar el PDF.",
          );
        const jpeg = await canvasToJpegBytes(canvas, 0.96),
          bytes = createPdf(jpeg, canvas.width, canvas.height),
          blob = new Blob([bytes], { type: "application/pdf" });
        canvas.width = 1;
        canvas.height = 1;
        const delivered=mobileFinal
          ? startMobileFinalDelivery(blob,safeFileName())
          : await deliverPdf(blob,safeFileName());
        if(delivered!=="cancelled"&&saved){
          if(scheduledFarewell){
            if(!mobileFinal){
              // En escritorio: primero se descarga el PDF y después se muestra
              // el evento correspondiente a la fecha programada.
              window.dispatchEvent(new CustomEvent("bitacora-final-bitacora",{detail:{
                school:$("#school")?.value||"",specialty:$("#specialty")?.value||""
              }}));
            }
          }else{
            showDeliveryTips();
          }
        }
      } catch (err) {
        console.error(err);
        notify(
          "error",
          "No se pudo generar el PDF",
          err?.message?.includes("Data Matrix")
            ? err.message
            : "Vuelve a intentarlo. Tu bitácora sigue aquí.",
        );
      } finally {
        b.textContent = old;
        mb.textContent = oldm;
        b.disabled = mb.disabled = false;
      }
      }finally{
        pdfRequestActive=false;
      }
    }
    function restoreAuthorities() {
      fillIdentity({
        ...DEFAULTS,
        student: $("#student").value,
        company: $("#company").value,
        specialty: $("#specialty").value,
        semester: $("#semester").value,
        group: $("#group").value,
      });
      markDirty();
      updatePreview();
    }
    function configureMobileLabels() {
      if (!isMobileLike()) return;
      $("#pdfBtn").textContent = "Guardar PDF";
      $("#mobilePdf").textContent = "Compartir / guardar PDF";
    }
    function attachEvents() {
      $("#guardConfirm")?.addEventListener("click", () => settleGuard(true));
      $("#guardCancel")?.addEventListener("click", () => settleGuard(false));
      $("#guardDialog")?.addEventListener("cancel", (e) => {
        e.preventDefault();
        settleGuard(false);
      });
      $("#recordReviewClose")?.addEventListener("click", closeRecordReview);
      $("#recordReviewX")?.addEventListener("click", closeRecordReview);
      $("#recordReviewDialog")?.addEventListener("cancel", (event) => {
        event.preventDefault();
        closeRecordReview();
      });
      $("#recordReviewPdf")?.addEventListener("click", () => {
        const record = readStore().find(
          (item) => item.id === reviewingRecordId,
        );
        closeRecordReview();
        if (!record) return;
        loadRecord(record);
        window.dispatchEvent(new CustomEvent("bitacora-open-pdf-review"));
      });
      $("#statusClose")?.addEventListener("click", () =>
        $("#statusDialog")?.close(),
      );
      $("#statusDialog")?.addEventListener("cancel", () =>
        $("#statusDialog")?.close(),
      );
      $("#newBtn").onclick = newBlank;
      $("#saveBtn").onclick = saveRecord;
      $("#pdfBtn").onclick = downloadPdf;
      $("#mobilePdf").onclick = downloadPdf;
      $("#mobileSave").onclick = saveRecord;
      $("#generatorMessagesBtn")?.addEventListener("click",()=>window.dispatchEvent(new Event("bitacora-open-messages")));
      $("#weekBtn").onclick = generateWeek;
      $("#weekDate").addEventListener("change", async () => {
        if (!isWaitingForCompany() || !$("#weekDate").value) return;
        await generateWeek();
      });
      $("#addDayBtn").onclick = () => {
        if (entries.length >= MAX_DAYS) {
          showGuardAlert(
            "Máximo de 4 días",
            "La bitácora debe contener exactamente cuatro jornadas. No puedes agregar una quinta.",
          );
          return;
        }
        entries.push(blankEntry());
        renderDays();
        markDirty();
        updatePreview();
      };
      $("#markdown").onchange = () => {
        rememberProfile({ markdown: $("#markdown").checked });
        markDirty();
        updatePreview();
      };
      $("#studentGenericSignature")?.addEventListener("change", () => {
        rememberProfile({
          studentGenericSignature: $("#studentGenericSignature").checked,
        });
        updateStudentSignaturePreview();
        markDirty();
        updatePreview();
      });
      $("#instructorPreset").onchange = applyInstructorPreset;
      $("#autorizoPaPreset").onchange = () => applyPaPreset("autorizo");
      $("#instructorPaPreset").onchange = () => applyPaPreset("instructor");
      for (const id of ["autorizoPaEnabled","instructorPaEnabled"]) {
        $("#"+id).addEventListener("change",()=>{
          syncPaUI();
          rememberProfile(collectProfileDefaults());
          markDirty();updatePreview();
        });
      }
      $("#instructorEnabled").onchange = () => {
        setInstructorEnabledUI();
        rememberProfile({ instructor: getIdentity().instructor });
        markDirty();
        updatePreview();
      };
      [
        "student",
        "company",
        "school",
        "specialty",
        "semester",
        "group",
        "weekDate",
        "defaultStart",
        "defaultEnd",
        "voboName",
        "voboRole",
        "autorizoName",
        "autorizoRole",
        "instructorName",
        "instructorRoleMain",
        "instructorNote",
        "autorizoPaName","autorizoPaRole","instructorPaName","instructorPaRole",
      ].forEach((id) => {
        const el = $("#" + id);
        el.addEventListener("input", () => {
          markDirty();
          updatePreview();
        });
        el.addEventListener("change", () => {
          markDirty();
          updatePreview();
        });
      });
      $("#student").addEventListener("input", () => {
        clearTimeout(profileNameTimer);
        const name=$("#student")?.value||"";
        profileNameTimer = setTimeout(() => rememberName(name),400);
        $("#elaboroName").value = $("#student").value.trim();
        updateStudentSignaturePreview();
      });
      const queueProfileDefaults = () => {
        clearTimeout(profileDefaultsTimer);
        profileDefaultsTimer = setTimeout(
          () => rememberProfile(collectProfileDefaults()),
          300,
        );
      };
      ["school", "specialty", "semester", "group"].forEach((id) =>
        $("#" + id).addEventListener("change", queueProfileDefaults),
      );
      ["defaultStart", "defaultEnd"].forEach((id) => {
        $("#" + id).addEventListener("input", queueProfileDefaults);
        $("#" + id).addEventListener("change", queueProfileDefaults);
      });
      [
        "voboName",
        "voboRole",
        "autorizoName",
        "autorizoRole",
        "instructorName",
        "instructorRoleMain",
        "instructorNote",
        "autorizoPaName","autorizoPaRole","instructorPaName","instructorPaRole",
      ].forEach((id) => {
        $("#" + id).addEventListener("input", queueProfileDefaults);
        $("#" + id).addEventListener("change", queueProfileDefaults);
      });
      window.addEventListener("bitacora-apply-profile", (event) => {
        const payload = event.detail || {};
        const profile = payload.profile || payload || readProfileData();
        clearTimeout(profileNameTimer);
        clearTimeout(profileDefaultsTimer);

        if (payload.reason === "switch" || payload.reason === "delete") {
          if (payload.fromProfileId) saveDraftNow(payload.fromProfileId);
          currentId = null;
          entries = [];
          renderRecords();
          if (!restoreDraft()) newBlank(false);
          return;
        }

        if (payload.reason === "edit") {
          const a=profile.authorities||{}, ins=profile.instructor||{};
          $("#autorizoPaEnabled").checked=a.autorizoPaEnabled===true;
          $("#autorizoPaName").value=a.autorizoPaName||"";
          $("#autorizoPaRole").value=a.autorizoPaRole||"";
          $("#instructorPaEnabled").checked=ins.paEnabled===true;
          $("#instructorPaName").value=ins.paName||"";
          $("#instructorPaRole").value=ins.paRole||"";
          populatePaSelects();syncPaUI();
          renderRecords();markDirty();updatePreview();
          return;
        }

        currentId = null;
        renderRecords();

        $("#student").value = profile.name || "";
        $("#elaboroName").value = profile.name || "";

        const schoolName = profile.school || DEFAULTS.school;
        savedOption("school", schoolName);
        $("#school").value = schoolName;
        configureSchool(true);

        for (const id of ["specialty", "semester", "group"]) {
          const value = profile[id] || DEFAULTS[id] || "";
          if (value) savedOption(id, value);
          $("#" + id).value = value;
        }

        if (profile.company) savedOption("company", profile.company);
        $("#company").value = profile.company || "";
        syncCompanyContext(false);

        const preset = companyDefaults($("#company").value);
        $("#defaultStart").value = profile.defaultStart || preset.start;
        $("#defaultEnd").value = profile.defaultEnd || preset.end;

        const authorities = profile.authorities || {};
        $("#voboName").value =
          authorities.voboName || DEFAULTS.authorities.voboName;
        $("#voboRole").value =
          authorities.voboRole || DEFAULTS.authorities.voboRole;
        $("#autorizoName").value = authorities.autorizoName || "";
        $("#autorizoRole").value = authorities.autorizoRole || "";
        $("#autorizoPaEnabled").checked = authorities.autorizoPaEnabled === true;
        $("#autorizoPaName").value = authorities.autorizoPaName || "";
        $("#autorizoPaRole").value = authorities.autorizoPaRole || "";

        const instructor = profile.instructor || {};
        $("#instructorEnabled").checked = instructor.enabled === true;
        populateInstructorSelect();
        $("#instructorPreset").value = instructors().some(
          (person) => person.name === instructor.name,
        )
          ? instructor.name
          : "__custom__";
        $("#instructorName").value = instructor.name || "";
        $("#instructorRoleMain").value = instructor.roleMain || "";
        $("#instructorNote").value =
          instructor.note || "Instructor Formador";
        $("#instructorPaEnabled").checked = instructor.paEnabled === true;
        $("#instructorPaName").value = instructor.paName || "";
        $("#instructorPaRole").value = instructor.paRole || "";
        populatePaSelects();
        setInstructorEnabledUI();

        $("#markdown").checked = profile.markdown !== false;
        const signatureToggle = $("#studentGenericSignature");
        if (signatureToggle)
          signatureToggle.checked = profile.studentGenericSignature === true;

        const tecnmPreset = $("#tecnmAutorizoPreset");
        if (tecnmPreset) {
          const isTec =
            $("#company").value ===
            "Instituto Tecnológico de Chilpancingo (ITCH)";
          const field = tecnmPreset.closest(".field");
          if (field) field.hidden = !isTec;
          tecnmPreset.value = Array.from(tecnmPreset.options).some(
            (option) => option.value === authorities.autorizoName,
          )
            ? authorities.autorizoName
            : "__custom__";
        }

        updateStudentSignaturePreview();
        toggleWaitingLayout();
        markDirty();
        updatePreview();
      });
      $("#company").addEventListener("change", () => {
        const wasWaiting = $("#company").dataset.waitingSelection === "true";
        syncCompanyContext(true);
        if (wasWaiting !== isWaitingForCompany()) {
          // Conservar la bitácora anterior: la siguiente se guarda como registro nuevo.
          currentId = null;
          entries = [];
          waitingAnswer = "";
          $("#weekDate").value = "";
          $("#weekHint").textContent = isWaitingForCompany()
            ? "Selecciona únicamente el martes con el que comienza la semana."
            : "Usaremos este horario de martes a viernes. Puedes ajustar cada día después.";
        }
        toggleWaitingLayout();
        const company = companies.find((c) => c.name === $("#company").value);
        if (company?.representatives?.length === 1) {
          $("#autorizoName").value = company.representatives[0].name;
          $("#autorizoRole").value = company.representatives[0].role;
        }
        rememberProfile(collectProfileDefaults());
        renderDays();
        markDirty();
        updatePreview();
      });
      $("#restoreBtn").onclick = restoreAuthorities;
      $("#backupBtn").onclick = exportBackup;
      $("#importFile").onchange = (e) => {
        const f = e.target.files?.[0];
        if (f) importBackup(f);
        e.target.value = "";
      };
      $("#resetBtn").onclick = () => {
        if (
          confirm(
            "Esto eliminará únicamente las bitácoras guardadas del perfil activo. Los demás perfiles no se modificarán. ¿Continuar?",
          )
        ) {
          const activeIds = new Set(
            recordsForActiveProfile().map((record) => record.id),
          );
          const remaining = readStore().filter(
            (record) => !activeIds.has(record.id),
          );
          writeStore(remaining);
          renderRecords();
          newBlank();
        }
      };
      $("#deliveryClose").onclick = () => $("#deliveryDialog").close();
      $("#finalPdfClose")?.addEventListener("click",()=>$("#finalPdfReadyDialog")?.close());
      window.addEventListener("pagehide", () => saveDraftNow());
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") saveDraftNow();
      });
    }
    function setOptions(id, values) {
      const el = $("#" + id),
        previous = el.value;
      el.replaceChildren(...values.map((value) => new Option(value, value)));
      if (values.includes(previous)) el.value = previous;
    }
    function configureSchool(reset) {
      const school =
        schools.find((s) => s.name === $("#school").value) || schools[0];
      setOptions("specialty", school.specialties);
      setOptions("semester", school.semesters);
      setOptions("group", school.groups);
      if (reset) {
        $("#voboName").value = school.voboName;
        $("#voboRole").value = school.voboRole;
        $("#elaboroRole").value =
          "Alumno de Educación Dual\n" + signatureName(school);
      }
    }
    function configureCatalogs() {
      setOptions(
        "school",
        schools.map((s) => s.name),
      );
      setOptions("company", ["", ...companies.map((c) => c.name)]);
      $("#company").options[0].textContent = "Selecciona una empresa";
      $("#school").addEventListener("change", () => {
        configureSchool(true);
        if (entries.some(entry => entry.status === "evento")) renderDays();
        markDirty();
        updatePreview();
      });
    }
    function init() {
      configureCatalogs();
      populateInstructorSelect();
      ensureSeed();
      renderRecords();
      attachEvents();
      configureMobileLabels();
      logoImage = new Image();
      logoImage.onload = updatePreview;
      logoImage.src = "Assets/Edu.png";
      if (!restoreDraft()) newBlank(false);
      initializeProfile($("#student").value);
      syncStudentSignatureDisclosure(readProfileData());
    }
    init();
    return () => {
      clearTimeout(previewTimer);
      clearTimeout(draftTimer);
      clearTimeout(profileNameTimer);
      clearTimeout(profileDefaultsTimer);
      previewObserver.disconnect();
    };
  })();
}
