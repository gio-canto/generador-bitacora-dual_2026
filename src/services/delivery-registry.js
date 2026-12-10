import {normalizeAbsenceReview} from "./absence-justifications.js";
import {normalizeAnnouncement} from "./delivery-announcements.js";
import companies from "../data/companies.json";
import { decodeWeekStatistics, encodeWeekStatistics } from "./matrix-statistics.js";

export const DELIVERY_KEY = "bitacora_dual_delivery_registry_v9";
export const PREVIOUS_DELIVERY_KEY = "bitacora_dual_delivery_registry_v8";
export const LEGACY_DELIVERY_KEYS = [
  "bitacora_dual_delivery_registry_v7",
  "bitacora_dual_delivery_registry_v6",
  "bitacora_dual_delivery_registry_v5",
  "bitacora_dual_delivery_registry_v4",
  "bitacora_dual_delivery_registry_v3",
  "bitacora_dual_delivery_registry_v2",
  "bitacora_dual_delivery_registry_v1",
];
export const DELIVERY_SCHEMA = 9;
export const LIMBO_COMPANY = "En espera de reubicación";

const uid = () =>
  globalThis.crypto?.randomUUID?.() ||
  `delivery-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const clean = (value, max = 220) =>
  String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

export function normalizeName(value) {
  return clean(value, 180)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-MX");
}

// Detecta el intercambio de grupos completos de nombres y apellidos,
// preservando el orden interno de las palabras de cada grupo.
export function isNameOrderInverted(scannedName, registeredName) {
  const parts = (value) =>
    normalizeName(value)
      .replace(/[.,;]+/g, " ")
      .split(/\s+/)
      .filter(Boolean);
  const scanned = parts(scannedName);
  const registered = parts(registeredName);
  if (scanned.length < 2 || scanned.length !== registered.length)
    return false;
  if (scanned.every((word, index) => word === registered[index]))
    return false;
  for (let split = 1; split < registered.length; split++) {
    const rotated = [...registered.slice(split), ...registered.slice(0, split)];
    if (scanned.every((word, index) => word === rotated[index])) return true;
  }
  return false;
}

function normalizeMatrixText(value, max = 180) {
  return clean(value, max)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\|/g, "/")
    .toLocaleLowerCase("es-MX");
}

function encodeMatrixField(value) {
  const bytes = new TextEncoder().encode(clean(value));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return globalThis
    .btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function decodeMatrixField(value) {
  const base64 = String(value || "")
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = globalThis.atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return clean(new TextDecoder().decode(bytes));
}

function validIsoDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));
}

function datePlusDays(value, days) {
  if (!validIsoDate(value)) return "";
  const date = new Date(`${value}T12:00:00Z`);
  if (!Number.isFinite(+date)) return "";
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function compactDate(value) {
  return validIsoDate(value) ? value.replaceAll("-", "") : "";
}

function expandCompactDate(value) {
  const raw = String(value || "");
  if (!/^\d{8}$/.test(raw)) return "";
  const iso = `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
  return validIsoDate(iso) ? iso : "";
}

export function companyMatrixValue(value) {
  const name = clean(value, 220);
  const preset = companies.find((company) => company.name === name);
  return normalizeMatrixText(preset?.shortName || name, 80);
}

export function matrixPeriodFromData(data = {}) {
  const dates = Array.isArray(data.entries)
    ? data.entries
        .map((entry) => clean(entry?.date, 10))
        .filter(validIsoDate)
        .sort()
    : [];
  const startDate =
    clean(data.startDate, 10) ||
    dates[0] ||
    (validIsoDate(data.weekDate) ? clean(data.weekDate, 10) : "");
  const endDate =
    clean(data.endDate, 10) ||
    dates.at(-1) ||
    (startDate ? datePlusDays(startDate, 3) : "");
  return {
    startDate: validIsoDate(startDate) ? startDate : "",
    endDate: validIsoDate(endDate) ? endDate : "",
  };
}

// El registro del alumno conserva su empresa; esta opción solo identifica
// un periodo sin empresa asignada, con entrega exenta de tardanza.
export function isLimboMatrixPayload(payload) {
  return payload?.version === 4 &&
    validIsoDate(payload.startDate) &&
    validIsoDate(payload.endDate) &&
    payload.startDate <= payload.endDate &&
    normalizeMatrixText(payload.company, 80) === companyMatrixValue(LIMBO_COMPANY);
}

export function createMatrixPayload(data = {}) {
  const name = normalizeMatrixText(data.name ?? data.student, 180);
  if (!name) return "";
  const { startDate, endDate } = matrixPeriodFromData(data);
  const compactStatistics = encodeWeekStatistics(data.entries);
  return [
    "BD26",
    compactStatistics.startsWith("S6:") ? "5" : "4",
    name,
    normalizeMatrixText(data.specialty, 120),
    companyMatrixValue(data.company),
    compactDate(startDate),
    compactDate(endDate),
    ...(compactStatistics ? [compactStatistics] : []),
  ].join("|");
}

export function parseMatrixPayload(rawValue) {
  const raw = clean(rawValue, 900);
  const empty = {
    version: 0,
    name: "",
    specialty: "",
    company: "",
    startDate: "",
    endDate: "",
  };
  if (!raw) return empty;

  const parts = raw.split("|");
  if (
    parts[0]?.toUpperCase() === "BD26" &&
    (parts[1] === "4" || parts[1] === "5") &&
    parts.length >= 7
  ) {
    const statistics = decodeWeekStatistics(parts[7]);
    return {
      version: Number(parts[1]),
      name: clean(parts[2], 180),
      specialty: clean(parts[3], 120),
      company: clean(parts[4], 80),
      startDate: expandCompactDate(parts[5]),
      endDate: expandCompactDate(parts[6]),
      ...(statistics ? { statistics } : {}),
    };
  }

  if (
    parts[0]?.toUpperCase() === "BD26" &&
    parts[1] === "3" &&
    parts.length >= 5
  ) {
    try {
      return {
        version: 3,
        name: decodeMatrixField(parts[2]),
        specialty: decodeMatrixField(parts[3]),
        company: decodeMatrixField(parts.slice(4).join("|")),
        startDate: "",
        endDate: "",
      };
    } catch {
      return empty;
    }
  }

  if (/^BD26\|/i.test(raw)) {
    return {
      ...empty,
      version: 1,
      name: clean(raw.slice(5), 180),
    };
  }

  return {
    ...empty,
    name: clean(raw, 180),
  };
}

export function createRegistryContext(data = {}) {
  return {
    school: clean(data.school),
    generation: clean(data.generation, 100),
  };
}

export function contextIsComplete(context) {
  return Boolean(clean(context?.school));
}

export function createDeliveryState() {
  return {
    schemaVersion: DELIVERY_SCHEMA,
    context: createRegistryContext(),
    students: [],
    weeks: [],
    announcements: [],
    settings: {
      tutorialDone: false,
    },
    updatedAt: new Date().toISOString(),
  };
}

export function normalizeGroup(value) {
  const raw = clean(value, 30);
  // Semestre y grupo en listas institucionales antiguas: «5°A» → «A».
  const withSemester = raw.match(/^[1-8]\s*(?:[º°ª]|(?:er|do|to|mo)\.?)[\s.\-]*([A-Za-z][A-Za-z0-9 -]*)$/i);
  return clean(withSemester ? withSemester[1] : raw, 30);
}

export function studentAliases(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value.map(item => clean(item, 120)).filter(alias => {
    const key = normalizeName(alias);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 25);
}

/** Se exige unicidad global para que un alias nunca registre a la persona equivocada. */
export function addStudentAlias(students, studentId, rawAlias) {
  const alias = clean(rawAlias, 120);
  const key = normalizeName(alias);
  const target = students.find(student => student.id === studentId);
  if (!target) throw new Error("No se encontró el alumno.");
  if (!key || key === normalizeName(target.name)) return students;
  if (students.some(student => student.id !== studentId &&
    (normalizeName(student.name) === key || (student.aliases || []).some(other => normalizeName(other) === key))))
    throw new Error("Este alias corresponde a otro alumno del padrón.");
  if ((target.aliases || []).some(other => normalizeName(other) === key)) return students;
  if ((target.aliases || []).length >= 25) throw new Error("El alumno alcanzó el límite de 25 alias.");
  return students.map(student => student.id === studentId
    ? {...student, aliases: studentAliases([...(student.aliases || []), alias])} : student);
}

export function createStudent(data = {}) {
  const dualStatus = data.dualStatus === "desisted" ? "desisted" : "active";
  return {
    id: typeof data.id === "string" && data.id ? data.id : uid(),
    name: clean(data.name, 180),
    aliases: studentAliases(data.aliases).filter(alias => normalizeName(alias) !== normalizeName(data.name)),
    specialty: clean(data.specialty, 120),
    company: clean(data.company, 220),
    group: normalizeGroup(data.group || data.semesterGroup),
    gender: ["male", "female", "nonbinary", "other", "undisclosed"].includes(data.gender)
      ? data.gender : "",
    usageMode: ["other", "unknown"].includes(data.usageMode) ? data.usageMode : "unknown",
    dualStatus,
    desistedAt:
      dualStatus === "desisted" && typeof data.desistedAt === "string"
        ? clean(data.desistedAt, 40)
        : "",
    createdAt:
      typeof data.createdAt === "string"
        ? data.createdAt
        : new Date().toISOString(),
  };
}

/** Aprendizaje supervisado: conserva pares de campos OCR confirmados, no fotografías. */
export function learnExternalExample(state, studentId, observed = {}, reviewed = {}) {
  const student=state.students.find(item=>item.id===studentId);
  if(!student)throw new Error("Selecciona el alumno antes de aprender una lectura.");
  const students=observed.name
    ?addStudentAlias(state.students,studentId,observed.name)
    :state.students;
  const example={
    studentId,method:clean(observed.method,20),
    observedName:clean(observed.name,120),
    confirmedName:clean(student.name,120),
    observedCompany:clean(observed.company,160),
    confirmedCompany:clean(reviewed.company,160),
    reviewedAt:new Date().toISOString(),
  };
  const previous=Array.isArray(state.ocrLearning?.examples)?state.ocrLearning.examples:[];
  const signature=value=>[value.studentId,normalizeName(value.observedName),
    normalizeName(value.observedCompany),normalizeName(value.confirmedCompany)].join("|");
  const examples=[...previous.filter(value=>signature(value)!==signature(example)),example].slice(-100);
  return {...state,students,ocrLearning:{examples}};
}

export function studentIsActive(student) {
  return student?.dualStatus !== "desisted";
}

export function studentAppliesToWeek(student, week) {
  if (!student) return false;
  return studentIsActive(student) || Boolean(week?.deliveries?.[student.id]);
}

export function markStudentDesisted(student, at = new Date().toISOString()) {
  if (!student || typeof student !== "object") return student;
  return {
    ...student,
    dualStatus: "desisted",
    desistedAt: clean(at, 40) || new Date().toISOString(),
  };
}

export function reactivateStudent(student) {
  if (!student || typeof student !== "object") return student;
  return {
    ...student,
    dualStatus: "active",
    desistedAt: "",
  };
}

/** En Registro Dual las jornadas válidas van de martes a viernes. */
export function validDualWeekPeriod(startDate,endDate) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(startDate)||!/^\d{4}-\d{2}-\d{2}$/.test(endDate))return false;
  const start=new Date(startDate+"T12:00:00Z");
  const end=new Date(endDate+"T12:00:00Z");
  if(!Number.isFinite(+start)||!Number.isFinite(+end)||
    start.toISOString().slice(0,10)!==startDate||end.toISOString().slice(0,10)!==endDate||
    start.getUTCDay()!==2)return false;
  start.setUTCDate(start.getUTCDate()+3);
  return start.toISOString().slice(0,10)===endDate;
}

export function createWeek(data = {}) {
  const startDate = clean(data.startDate, 10);
  const endDate =
    clean(data.endDate, 10) || (startDate ? datePlusDays(startDate, 3) : "");
  return {
    id: typeof data.id === "string" && data.id ? data.id : uid(),
    label: clean(data.label, 100) || "Semana",
    startDate: validIsoDate(startDate) ? startDate : "",
    endDate: validIsoDate(endDate) ? endDate : "",
    dueAt: clean(data.dueAt, 40),
    createdAt:
      typeof data.createdAt === "string"
        ? data.createdAt
        : new Date().toISOString(),
    closedAt: typeof data.closedAt === "string" ? data.closedAt : "",
    deliveries:
      data.deliveries && typeof data.deliveries === "object"
        ? { ...data.deliveries }
        : {},
  };
}

function normalizeStudent(value, fallback = {}) {
  if (!value || typeof value !== "object") return null;
  const name = clean(value.name, 180);
  if (!name) return null;
  return createStudent({
    ...value,
    name,
    specialty: value.specialty || fallback.specialty,
    company: value.company || fallback.company,
  });
}

function normalizeExternalReview(value){
 if(!value||typeof value!=="object"||!Array.isArray(value.days)||value.days.length!==4)return null;
 const statuses=["laboral","falta","sin_labores","inhabil","evento",""];
 return {
   filename:clean(value.filename,180),
   method:["ocr","pdf-text","docx-text","mixed","manual"].includes(value.method)?value.method:"manual",
   pages:Number.isInteger(value.pages)?Math.min(16,Math.max(1,value.pages)):1,
   reviewedAt:clean(value.reviewedAt,40),
   name:clean(value.name,120),
   company:clean(value.company,160),
   days:value.days.map(day=>({
     date:validIsoDate(day?.date)?day.date:"",
     status:statuses.includes(day?.status)?day.status:"",
     start:clean(day?.start,5),end:clean(day?.end,5),
     hours:day?.hours!==""&&Number.isFinite(Number(day?.hours))&&Number(day.hours)>=0&&Number(day.hours)<=24?clean(day.hours,16):"",
     area:clean(day?.area,150),activity:clean(day?.activity,900),
     timeBlocks:Array.isArray(day?.timeBlocks)?day.timeBlocks.slice(0,12).map(block=>({
       start:clean(block?.start,5),end:clean(block?.end,5),
       hours:clean(block?.hours,16),raw:clean(block?.raw,80)
     })):[],
   })),
 };
}

function normalizeDelivery(value) {
  if (!value || typeof value !== "object") return null;
  const status = ["entregado", "entregado_tarde", "no_entregado", "no_aplica"].includes(
    value.status,
  )
    ? value.status
    : "entregado";
  const registeredAt = clean(value.registeredAt, 40);
  if (!registeredAt && status !== "no_aplica" && status !== "no_entregado") return null;
  const limboExempt = value.limboExempt === true &&
    ["entregado", "entregado_tarde"].includes(status);
  return {
    status: limboExempt ? "entregado" : status,
    registeredAt,
    source: ["camera", "manual", "import"].includes(value.source)
      ? value.source
      : "manual",
    ...(limboExempt ? { limboExempt: true } : {}),
    ...(normalizeExternalReview(value.externalReview) ? {externalReview:normalizeExternalReview(value.externalReview)} : {}),
    ...( ["generator", "other", "unknown"].includes(value.usageSource)
      ? { usageSource: value.usageSource } : {}),
    ...(Number.isInteger(value.matrixVersion) && value.matrixVersion > 0
      ? { matrixVersion: value.matrixVersion } : {}),
    ...(value.statistics && [5,6].includes(value.statistics.version) &&
      Array.isArray(value.statistics.entries) && value.statistics.entries.length === 4 &&
      value.statistics.entries.every((day) =>
        ["laboral", "falta", "sin_labores", "inhabil", "evento"].includes(day?.status) &&
        Number.isInteger(day.minutes) && day.minutes >= 0 && day.minutes <= 2046 &&
        Number.isInteger(day.reasonCode) && day.reasonCode >= 0 && day.reasonCode <= 63)
      ? { statistics: { version: value.statistics.version, entries: value.statistics.entries.map((day) => ({
          status: day.status, minutes: day.minutes, reasonCode: day.reasonCode,
          reasonId: clean(day.reasonId, 80),
          ...normalizeAbsenceReview(day),
          ...(day.status === "evento" && value.statistics.version === 6 ? {
            eventPhase: clean(day.eventPhase, 24),
            eventDiscipline: clean(day.eventDiscipline, 100),
            eventMode: day.eventMode === "con" ? "con" : "sin",
            ...(typeof day.eventResult === "string" && day.eventResult.trim()
              ? { eventResult: clean(day.eventResult, 120) } : {}),
          } : {}),
          ...(["kept", "classified"].includes(day.reasonReview) ? {
            reasonReview: day.reasonReview,
            reasonReviewedAt: clean(day.reasonReviewedAt, 40),
          } : {}),
        })) } } : {}),
  };
}

function normalizeWeek(value) {
  if (!value || typeof value !== "object") return null;
  const week = createWeek(value);
  week.deliveries = Object.fromEntries(
    Object.entries(value.deliveries || {})
      .map(([studentId, delivery]) => [
        studentId,
        normalizeDelivery(delivery),
      ])
      .filter(([, delivery]) => delivery),
  );
  return week;
}

function inferLegacyContext(raw) {
  const first =
    (Array.isArray(raw?.students) &&
      raw.students.find((student) => student?.school)) ||
    {};
  return createRegistryContext({
    school: raw?.context?.school || first.school,
    generation: raw?.context?.generation || "",
  });
}

export function sanitizeDeliveryState(raw) {
  const base = createDeliveryState();
  if (!raw || typeof raw !== "object") return base;

  const legacyDefaults = {
    specialty: clean(raw?.context?.specialty, 120),
    company: clean(raw?.context?.company, 220),
  };
  const students = Array.isArray(raw.students)
    ? raw.students
        .map((student) => normalizeStudent(student, legacyDefaults))
        .filter(Boolean)
    : [];
  const weeks = Array.isArray(raw.weeks)
    ? raw.weeks.map(normalizeWeek).filter(Boolean)
    : [];

  return {
    ...base,
    ...raw,
    schemaVersion: DELIVERY_SCHEMA,
    context: createRegistryContext(
      raw.context && typeof raw.context === "object"
        ? raw.context
        : inferLegacyContext(raw),
    ),
    students,
    weeks,
    ocrLearning:{examples:(Array.isArray(raw.ocrLearning?.examples)?raw.ocrLearning.examples:[])
      .filter(example=>example&&typeof example==="object"&&students.some(s=>s.id===example.studentId))
      .slice(-100).map(example=>({
        studentId:clean(example.studentId,100),method:clean(example.method,20),
        observedName:clean(example.observedName,120),
        confirmedName:clean(example.confirmedName,120),
        observedCompany:clean(example.observedCompany,160),
        confirmedCompany:clean(example.confirmedCompany,160),
        reviewedAt:clean(example.reviewedAt,40)
      }))},
    announcements:Array.isArray(raw.announcements) ? raw.announcements.slice(0,200)
      .map(normalizeAnnouncement).filter(Boolean) : [],
    settings: {
      ...base.settings,
      ...(raw.settings && typeof raw.settings === "object"
        ? raw.settings
        : {}),
    },
    updatedAt: clean(raw.updatedAt, 40) || base.updatedAt,
  };
}

export function readDeliveryState(storage = globalThis.localStorage) {
  try {
    for (const key of [
      DELIVERY_KEY,
      PREVIOUS_DELIVERY_KEY,
      ...LEGACY_DELIVERY_KEYS,
    ]) {
      const raw = storage?.getItem(key);
      if (!raw) continue;
      const migrated = sanitizeDeliveryState(JSON.parse(raw));
      if (key !== DELIVERY_KEY)
        storage?.setItem(DELIVERY_KEY, JSON.stringify(migrated));
      return migrated;
    }
  } catch {
    // Un archivo local dañado no debe bloquear el subsistema.
  }
  return createDeliveryState();
}

export function writeDeliveryState(state, storage = globalThis.localStorage) {
  const next = {
    ...sanitizeDeliveryState(state),
    updatedAt: new Date().toISOString(),
  };
  storage?.setItem(DELIVERY_KEY, JSON.stringify(next));
  return next;
}

export function parsePortableDeliveryFile(text) {
  if (String(text || "").length > 8_000_000)
    throw new Error("El archivo supera el límite de 8 MB.");
  const parsed = JSON.parse(text);
  if (
    !parsed ||
    typeof parsed !== "object" ||
    !Array.isArray(parsed.students) ||
    !Array.isArray(parsed.weeks)
  )
    throw new Error("El archivo no contiene un registro de entregas compatible.");
  return sanitizeDeliveryState(parsed);
}

export function portableDeliveryFile(state) {
  return {
    kind: "bitacora-dual-delivery-registry",
    exportedAt: new Date().toISOString(),
    ...sanitizeDeliveryState(state),
  };
}

export function deliveryStatus(week, studentId) {
  const delivery = week?.deliveries?.[studentId];
  if (!delivery) return "no_entregado";
  if (delivery.status === "no_aplica") return "no_aplica";
  if (delivery.status === "no_entregado") return "no_entregado";
  return delivery.limboExempt === true ? "entregado" :
    delivery.status === "entregado_tarde" ? "entregado_tarde" : "entregado";
}

export function statusFromTimestamp(week, timestamp) {
  if (!week?.dueAt) return "entregado";
  const due = new Date(week.dueAt);
  const delivered = new Date(timestamp);
  if (!Number.isFinite(+due) || !Number.isFinite(+delivered))
    return "entregado";
  return delivered > due ? "entregado_tarde" : "entregado";
}

export function registerDelivery(week, studentId, timestamp, source = "manual", metadata = {}) {
  const registeredAt = timestamp || new Date().toISOString();
  // Solo el lector de un Data Matrix de "En espera de reubicación" activa
  // automáticamente la excepción. La captura manual mantiene sus reglas.
  const limboExempt = source === "camera" && metadata.limboExempt === true;
  return {
    ...week,
    deliveries: {
      ...week.deliveries,
      [studentId]: {
        status: limboExempt ? "entregado" : statusFromTimestamp(week, registeredAt),
        registeredAt,
        source,
        ...(limboExempt ? { limboExempt: true } : {}),
        ...(Number.isInteger(metadata.matrixVersion) ? { matrixVersion: metadata.matrixVersion } : {}),
        ...(metadata.statistics ? { statistics: metadata.statistics } : {}),
        ...( ["generator","other","unknown"].includes(metadata.usageSource) ? { usageSource: metadata.usageSource } : {}),
      },
    },
  };
}

export function updateWeekDueAt(week, dueAt) {
  if (!week || typeof week !== "object") return week;
  const nextDueAt = clean(dueAt, 40);
  const nextWeek = {
    ...week,
    dueAt: nextDueAt,
    deliveries: { ...(week.deliveries || {}) },
  };

  for (const [studentId, delivery] of Object.entries(nextWeek.deliveries)) {
    if (
      !delivery ||
      delivery.status === "no_aplica" ||
      delivery.limboExempt === true ||
      delivery.source !== "camera" ||
      !delivery.registeredAt
    )
      continue;
    nextWeek.deliveries[studentId] = {
      ...delivery,
      status: statusFromTimestamp(nextWeek, delivery.registeredAt),
    };
  }

  return nextWeek;
}

export function setDeliveryStatus(
  week,
  studentId,
  status,
  timestamp = "",
  source = "manual",
) {
  if (status === "no_entregado") return removeDelivery(week, studentId);
  if (!["entregado", "entregado_tarde", "no_aplica"].includes(status))
    return week;

  const previous = week?.deliveries?.[studentId];
  const registeredAt =
    timestamp || previous?.registeredAt || new Date().toISOString();
  const limboExempt = previous?.limboExempt === true && status !== "no_aplica";

  return {
    ...week,
    deliveries: {
      ...week.deliveries,
      [studentId]: {
        status: limboExempt ? "entregado" : status,
        registeredAt,
        source,
        ...(limboExempt ? { limboExempt: true } : {}),
        ...(status !== "no_aplica" && previous?.statistics ? { statistics: previous.statistics } : {}),
        ...(status !== "no_aplica" && previous?.matrixVersion ? { matrixVersion: previous.matrixVersion } : {}),
        ...(status !== "no_aplica" && previous?.usageSource ? { usageSource: previous.usageSource } : {}),
        ...(status !== "no_aplica" && previous?.externalReview ? {externalReview:previous.externalReview} : {}),
      },
    },
  };
}

export function removeDelivery(week, studentId) {
  const deliveries = { ...(week?.deliveries || {}) };
  delete deliveries[studentId];
  return { ...week, deliveries };
}

export function mergeStudents(current, incoming) {
  const result = [...current];
  let added = 0;
  let updated = 0;
  let skipped = 0;

  for (const item of incoming) {
    const name = clean(item?.name, 180);
    if (!name) {
      skipped++;
      continue;
    }

    const key = normalizeName(name);
    const index = result.findIndex(
      (student) => normalizeName(student.name) === key,
    );
    if (index >= 0) {
      result[index] = {
        ...result[index],
        name,
        specialty:
          clean(item?.specialty, 120) || result[index].specialty || "",
        company: clean(item?.company, 220) || result[index].company || "",
        group: normalizeGroup(item?.group || item?.semesterGroup) || normalizeGroup(result[index].group || result[index].semesterGroup),
        gender: item?.gender || result[index].gender || "",
        usageMode: item?.usageMode || result[index].usageMode || "unknown",
      };
      updated++;
    } else {
      result.push(createStudent(item));
      added++;
    }
  }

  return { students: result, added, updated, skipped };
}

function matrixMetadataMatchesStudent(student, payload) {
  if (payload.version >= 4) {
    if (normalizeName(student.specialty) !== normalizeName(payload.specialty))
      return false;
    // Durante la espera la alumna conserva su empresa registrada en el
    // padrón: el código de "En espera" se reconoce sin modificarla.
    if (isLimboMatrixPayload(payload)) return true;
    return companyMatrixValue(student.company) ===
      normalizeMatrixText(payload.company, 80);
  }

  if (payload.version === 3) {
    return (
      normalizeName(student.specialty) === normalizeName(payload.specialty) &&
      normalizeName(student.company) === normalizeName(payload.company)
    );
  }

  return true;
}

function editDistance(left, right) {
  const a = String(left || "");
  const b = String(right || "");
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let row = 1; row <= a.length; row++) {
    const current = [row];
    for (let column = 1; column <= b.length; column++) {
      const cost = a[row - 1] === b[column - 1] ? 0 : 1;
      current[column] = Math.min(
        current[column - 1] + 1,
        previous[column] + 1,
        previous[column - 1] + cost,
      );
    }
    previous = current;
  }
  return previous[b.length];
}

function allowedNameDistance(length) {
  if (length <= 6) return 1;
  if (length <= 12) return 2;
  return Math.max(2, Math.floor(length * 0.16));
}

export function findStudentSuggestionsByMatrixValue(
  students,
  rawValue,
  limit = 3,
) {
  const payload = parseMatrixPayload(rawValue);
  const scannedName = normalizeName(payload.name);
  if (!scannedName) return [];

  const safeLimit = Math.max(1, Math.min(5, Number(limit) || 3));
  return students
    .map((student) => {
      const storedName = normalizeName(student?.name);
      if (!storedName || storedName === scannedName) return null;
      if (!matrixMetadataMatchesStudent(student, payload)) return null;

      if (isNameOrderInverted(scannedName, storedName))
        return { student, distance: 0, similarity: 1, nameOrderInverted: true };

      const distance = editDistance(scannedName, storedName);
      const longest = Math.max(scannedName.length, storedName.length);
      const similarity = longest ? 1 - distance / longest : 0;
      if (distance > allowedNameDistance(longest) || similarity < 0.72)
        return null;

      return { student, distance, similarity };
    })
    .filter(Boolean)
    .sort(
      (a, b) =>
        a.distance - b.distance ||
        b.similarity - a.similarity ||
        a.student.name.localeCompare(b.student.name, "es", {
          sensitivity: "base",
        }),
    )
    .slice(0, safeLimit);
}

export function matrixValueToName(rawValue) {
  return parseMatrixPayload(rawValue).name;
}

export function findStudentByMatrixValue(students, rawValue) {
  const payload = parseMatrixPayload(rawValue);
  const nameKey = normalizeName(payload.name);
  if (!nameKey) return null;

  const byName = students.filter(
    (student) => normalizeName(student.name) === nameKey,
  );
  // Siempre se prefiere el nombre tal como aparece en la base.
  if (byName.length) {
    if (payload.version >= 3) {
      const matches = byName.filter((student) =>
        matrixMetadataMatchesStudent(student, payload),
      );
      // El código de espera no contiene una empresa real para desambiguar;
      // la coincidencia exacta debe ser única dentro de la especialidad.
      return isLimboMatrixPayload(payload)
        ? matches.length === 1 ? matches[0] : null
        : matches[0] || null;
    }
    return byName.length === 1 ? byName[0] : null;
  }

  // Alias confirmados en escaneos anteriores; se exige coincidencia única
  // y metadatos compatibles para matrices modernas.
  const byAlias = students.filter(student =>
    (student.aliases || []).some(alias => normalizeName(alias) === nameKey) &&
    (payload.version < 3 || matrixMetadataMatchesStudent(student, payload)));
  if (byAlias.length === 1) return byAlias[0];
  if (byAlias.length > 1) return null;

  // Las inversiones deben ser únicas y corroborarse por especialidad y empresa.
  // Los códigos antiguos pasan a sugerencias para confirmación manual.
  if (payload.version < 3) return null;
  const inverted = students.filter(
    (student) =>
      isNameOrderInverted(payload.name, student?.name) &&
      matrixMetadataMatchesStudent(student, payload),
  );
  return inverted.length === 1 ? inverted[0] : null;
}

export function findWeekByMatrixValue(weeks, rawValue, fallbackWeekId = "") {
  const payload = parseMatrixPayload(rawValue);
  if (payload.startDate && payload.endDate) {
    return (
      weeks.find(
        (week) =>
          week.startDate === payload.startDate &&
          week.endDate === payload.endDate,
      ) || null
    );
  }
  if (fallbackWeekId)
    return weeks.find((week) => week.id === fallbackWeekId) || null;
  return weeks.length === 1 ? weeks[0] : null;
}

export function matrixPeriodLabel(rawValue) {
  const { startDate, endDate } = parseMatrixPayload(rawValue);
  if (!startDate || !endDate) return "";
  return `${startDate} → ${endDate}`;
}

export function weekSummary(week, students) {
  const applicableStudents = (Array.isArray(students) ? students : []).filter(
    (student) => studentAppliesToWeek(student, week),
  );
  const summary = {
    entregado: 0,
    entregado_tarde: 0,
    no_entregado: 0,
    no_aplica: 0,
    total: applicableStudents.length,
  };
  applicableStudents.forEach((student) => {
    summary[deliveryStatus(week, student.id)]++;
  });
  summary.registered = summary.entregado + summary.entregado_tarde;
  summary.applicable = summary.total - summary.no_aplica;
  summary.percent = summary.applicable
    ? Math.round((summary.registered / summary.applicable) * 100)
    : summary.total
      ? 100
      : 0;
  return summary;
}

export function exportDeliveryState(state) {
  const body = JSON.stringify(portableDeliveryFile(state), null, 2);
  downloadText(
    body,
    `registro-entrega-bitacoras-${new Date().toISOString().slice(0, 10)}.json`,
    "application/json",
  );
}

export function exportWeekCsv(state, weekId) {
  const week = state.weeks.find((item) => item.id === weekId);
  if (!week) return;
  const escape = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const rows = [
    [
      "Alumno",
      "Especialidad",
      "Empresa",
      "Situación dual",
      "Estado",
      "Fecha y hora",
      "Origen",
    ],
    ...state.students
      .filter((student) => studentAppliesToWeek(student, week))
      .map((student) => {
        const delivery = week.deliveries?.[student.id];
        const status = deliveryStatus(week, student.id);
        return [
          student.name,
          student.specialty,
          student.company,
          studentIsActive(student) ? "Activo" : "Desistido de Dual",
          status === "entregado_tarde"
            ? "Entregado a destiempo"
            : status === "entregado"
              ? "Entregado"
              : status === "no_aplica"
                ? "No aplica"
                : "No entregado",
          delivery?.registeredAt || "",
          delivery?.source || "",
        ];
      }),
  ];
  const csv =
    "\ufeff" + rows.map((row) => row.map(escape).join(",")).join("\r\n");
  downloadText(
    csv,
    `${week.label.replace(/[^a-z0-9áéíóúñü _-]/gi, "").replace(/\s+/g, "-") || "semana"}-entregas.csv`,
    "text/csv;charset=utf-8",
  );
}

function downloadText(text, filename, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// Los estados distintos de "No aplica" permiten capturar jornadas, incluso si
// la bitácora está pendiente de entrega. Eso no convierte la entrega en recibida.
export function saveManualDelivery(week, studentId, status, { statistics = null, usageSource = "unknown", timestamp = "" } = {}) {
  if (status === "no_aplica") return setDeliveryStatus(week, studentId, status, timestamp, "manual");
  if (!["entregado", "entregado_tarde", "no_entregado"].includes(status))
    throw new Error("Selecciona un estado de entrega válido.");
  if (!["generator", "other", "unknown"].includes(usageSource))
    throw new Error("Selecciona el método de elaboración de la bitácora.");

  const registeredAt = timestamp || week.deliveries?.[studentId]?.registeredAt || new Date().toISOString();
  return {
    ...week,
    deliveries: {
      ...week.deliveries,
      [studentId]: {
        status,
        registeredAt,
        source: "manual",
        usageSource,
        ...(week.deliveries?.[studentId]?.externalReview ? {externalReview:week.deliveries[studentId].externalReview}:{}),
        ...(statistics ? {statistics:{
          ...statistics,
          entries:statistics.entries.map((day,index)=>{
            const previous = week.deliveries?.[studentId]?.statistics?.entries?.[index];
            const same=previous&&previous.status===day.status&&previous.reasonCode===day.reasonCode;
            return {...day,...normalizeAbsenceReview(same?previous:day),...(same&&previous.reasonReview?{reasonReview:previous.reasonReview,reasonReviewedAt:previous.reasonReviewedAt}:{})};
          }),
        }} : {}),
      },
    },
  };
}


/** Confirma una lectura externa revisada: nunca registra el archivo original. */
export function saveExternalDelivery(week,studentId,{statistics=null,metadata,timestamp=""}={}){
 if(!week||week.closedAt)throw new Error("Reabre la semana antes de registrar una lectura externa.");
 if(!studentId||!metadata)throw new Error("Selecciona alumno, semana y archivo.");
 const externalReview=normalizeExternalReview(metadata);
 if(!externalReview)throw new Error("Revisa el contenido de las jornadas externas.");
 const registeredAt=timestamp||new Date().toISOString();
 return {
   ...week,
   deliveries:{...week.deliveries,
     [studentId]:{
       status:statusFromTimestamp(week,registeredAt),
       registeredAt,
       source:"import",
       usageSource:"other",
       externalReview,
       ...(statistics?{statistics}:{}),
     }
   }
 };
}
