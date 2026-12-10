import AbsenceReview from "./AbsenceReview.jsx";
import MobileAbsenceInbox from "./MobileAbsenceInbox.jsx";
import {groupAbsences,reviewAbsenceDays,pendingAbsenceReviews,decideAbsenceReview,normalizeAbsenceReview} from "../services/absence-justifications.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { Blobatar } from "blobatar/react";
import schools from "../data/schools.json";
import companies from "../data/companies.json";
import {
  ArrowLeft,
  ArrowRight,
  Bug,
  Camera,
  CheckCircle,
  CopySimple,
  Clock,
  DownloadSimple,
  FileArrowUp,
  FilePdf,
  FileXls,
  Plus,
  PencilSimple,
  Scan,
  Trash,
  UploadSimple,
  Users,
  Info,
  MinusCircle,
  WarningCircle,
  XCircle,
  ChartBar,
  House,
  CalendarDots,
  DotsThree,
  List,
} from "@phosphor-icons/react";
import {
  contextIsComplete,
  createRegistryContext,
  createWeek,
  validDualWeekPeriod,
  addStudentAlias,
  studentAliases,
  normalizeName,
  deliveryStatus,
  exportDeliveryState,
  exportWeekCsv,
  findStudentByMatrixValue,
  findStudentSuggestionsByMatrixValue,
  findWeekByMatrixValue,
  isNameOrderInverted,
  isLimboMatrixPayload,
  markStudentDesisted,
  matrixPeriodLabel,
  mergeStudents,
  parseMatrixPayload,
  parsePortableDeliveryFile,
  readDeliveryState,
  reactivateStudent,
  registerDelivery,
  saveManualDelivery,
  removeDelivery,
  setDeliveryStatus,
  statusFromTimestamp,
  studentAppliesToWeek,
  studentIsActive,
  updateWeekDueAt,
  weekSummary,
  writeDeliveryState,
} from "../services/delivery-registry.js";
import { VERSION } from "../domain/records.js";
import {currentGreeting} from "../services/day-greeting.js";
import DeliveryStatistics from "./DeliveryStatistics.jsx";
import DeliveryAnnouncements from "./DeliveryAnnouncements.jsx";
import {announcementOverview} from "../services/delivery-announcements.js";
import {generateStudentDossierPdf} from "../services/student-dossier-report.js";
import {generateStatisticsReportPdf} from "../services/statistics-report.js";
import {calculateStudentInsights} from "../services/student-insights.js";
import ManualDeliveryDialog from "./ManualDeliveryDialog.jsx";
import ExternalBitacoraDialog from "./ExternalBitacoraDialog.jsx";
import ReasonInbox from "./ReasonInbox.jsx";
import { decideReasonReview } from "../services/reason-reviews.js";
import RegistryQuickSidebar from "./RegistryQuickSidebar.jsx";
import {acknowledgeBackupReminder,observeBackupActivity,shouldRemindBackup} from "../services/backup-reminder.js";
import { parseStudentSpreadsheet } from "../services/student-spreadsheet.js";
import {decodePdfPages,PDFJS_SOURCES,scanFileKind} from "../services/scanned-pdf.js";
import { generateDeliveryReportPdf } from "../services/delivery-report.js";
import { generateStudentRosterPdf, ROSTER_MODES } from "../services/student-roster-report.js";
import {
  createScannerIssue,
  formatScannerDiagnostic,
  scannerCodeForCameraError,
  scannerDecoderErrorKind,
  scannerDiagnosticSnapshot,
} from "../services/scanner-diagnostics.js";
import { notify } from "../services/rare-notification.jsx";
import "../delivery-registry.css";
import "../delivery-unified-glass.css";
import "../delivery-quick-sidebar.css";
import "../delivery-desktop-restoration.css";
import "../delivery-mobile-polish.css";
import "../delivery-glass-navigation-v0601.css";

const ZXING_SOURCES = [
  "https://cdn.jsdelivr.net/npm/@zxing/browser@0.2.1/umd/zxing-browser.min.js",
  "https://unpkg.com/@zxing/browser@0.2.1/umd/zxing-browser.min.js",
];
const XLSX_SOURCES = [
  "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js",
  "https://unpkg.com/xlsx@0.18.5/dist/xlsx.full.min.js",
];
let zxingLoadPromise = null;
let xlsxLoadPromise = null;
let pdfjsLoadPromise = null;

function loadExternalScript(src, timeout = 8000) {
  return new Promise((resolve, reject) => {
    const existing = [...document.scripts].find((script) => script.src === src);
    if (existing?.dataset.loaded === "true") {
      resolve();
      return;
    }

    // Reintentar si quedó una etiqueta externa fallida. La app ya no
    // descarga SDK de Excel o escáner al abrir; solo en la función necesaria.
    if (existing) existing.remove();
    const script = document.createElement("script");
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("El lector tardó demasiado en cargar."));
    }, timeout);

    const cleanup = () => {
      clearTimeout(timer);
      script.removeEventListener("load", onLoad);
      script.removeEventListener("error", onError);
    };
    const onLoad = () => {
      script.dataset.loaded = "true";
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      script.remove();
      reject(new Error("No se pudo cargar el lector Data Matrix."));
    };

    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });
    script.src = src;
    script.async = true;
    document.head.appendChild(script);
  });
}

async function ensureZxingBrowser() {
  if (window.ZXingBrowser) {
    window.__deliveryZxingSource ||= "preloaded";
    return window.ZXingBrowser;
  }
  if (!zxingLoadPromise) {
    zxingLoadPromise = (async () => {
      for (const src of ZXING_SOURCES) {
        try {
          await loadExternalScript(src);
          if (window.ZXingBrowser) {
            window.__deliveryZxingSource = src;
            return window.ZXingBrowser;
          }
        } catch {
          // Prueba el siguiente origen.
        }
      }
      throw new Error("No se pudo cargar ZXing Browser.");
    })().catch((error) => {
      zxingLoadPromise = null;
      throw error;
    });
  }
  return zxingLoadPromise;
}

// Importar alumnos desde Excel no debe bloquear el arranque de Registro Dual.
// Si el servidor del proveedor está caído, el resto de la app sigue disponible.
async function ensureXlsx(){
  if(window.XLSX)return window.XLSX;
  if(!xlsxLoadPromise){
    xlsxLoadPromise=(async()=>{
      for(const src of XLSX_SOURCES){
        try{
          await loadExternalScript(src);
          if(window.XLSX)return window.XLSX;
        }catch{/* Prueba origen secundario. */}
      }
      throw new Error("No se pudo cargar Excel. Comprueba tu conexión y vuelve a intentar.");
    })().catch(error=>{xlsxLoadPromise=null;throw error;});
  }
  return xlsxLoadPromise;
}
async function ensurePdfJs(){
  if(window.pdfjsLib?.getDocument)return window.pdfjsLib;
  if(!pdfjsLoadPromise){
    pdfjsLoadPromise=(async()=>{
      for(const [src,worker] of PDFJS_SOURCES){
        try{
          await loadExternalScript(src,12000);
          if(window.pdfjsLib?.getDocument){
            window.pdfjsLib.GlobalWorkerOptions.workerSrc=worker;
            return window.pdfjsLib;
          }
        }catch{/* Probar el proveedor alternativo. */}
      }
      throw new Error("No se pudo cargar el lector PDF. Necesitas conexión para la primera lectura.");
    })().catch(error=>{pdfjsLoadPromise=null;throw error;});
  }
  return pdfjsLoadPromise;
}

const statusMeta = {
  entregado: { label: "Entregado a tiempo", icon: CheckCircle },
  entregado_tarde: { label: "Entregado a destiempo", icon: Clock },
  no_entregado: { label: "No entregado", icon: XCircle },
  no_aplica: { label: "No aplica", icon: MinusCircle },
};

function formatDateTime(value) {
  if (!value) return "Sin registro";
  const date = new Date(value);
  if (!Number.isFinite(+date)) return "Sin registro";
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function toDateTimeLocalValue(value) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(+date)) return "";
  const pad = (number) => String(number).padStart(2, "0");
  return (
    date.getFullYear() +
    "-" +
    pad(date.getMonth() + 1) +
    "-" +
    pad(date.getDate()) +
    "T" +
    pad(date.getHours()) +
    ":" +
    pad(date.getMinutes())
  );
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value + "T12:00:00");
  if (!Number.isFinite(+date)) return value;
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatPeriod(startDate, endDate) {
  if (!startDate && !endDate) return "Sin periodo";
  if (!endDate || startDate === endDate) return formatDate(startDate || endDate);
  return formatDate(startDate) + " – " + formatDate(endDate);
}

const tutorialSteps = [
  {
    title: "Escuela",
    text: "Selecciona el plantel del registro.",
    visual: "school",
  },
  {
    title: "Alumnos",
    text: "Agrega nombre, especialidad y empresa.",
    visual: "students",
  },
  {
    title: "Semana",
    text: "Define la fecha y hora límite.",
    visual: "week",
  },
  {
    title: "Escaneo",
    text: "Escanea las bitácoras en cualquier orden. El periodo del Data Matrix decide la semana y la hora decide si fue a tiempo o a destiempo.",
    visual: "scan",
  },
];

function shortSchool(name) {
  return schools.find((item) => item.name === name)?.shortName || name || "";
}

function shortCompany(name) {
  return companies.find((item) => item.name === name)?.shortName || name || "";
}

function resultBoxFromPoints(video, points) {
  if (
    !video ||
    !points?.length ||
    !video.videoWidth ||
    !video.videoHeight ||
    !video.clientWidth ||
    !video.clientHeight
  )
    return null;
  const xs = points
    .map((point) => Number(point?.getX?.() ?? point?.x))
    .filter(Number.isFinite);
  const ys = points
    .map((point) => Number(point?.getY?.() ?? point?.y))
    .filter(Number.isFinite);
  if (!xs.length || !ys.length) return null;

  const scale = Math.max(
    video.clientWidth / video.videoWidth,
    video.clientHeight / video.videoHeight,
  );
  const shownW = video.videoWidth * scale;
  const shownH = video.videoHeight * scale;
  const offsetX = (video.clientWidth - shownW) / 2;
  const offsetY = (video.clientHeight - shownH) / 2;
  const minX = Math.min(...xs) * scale + offsetX;
  const maxX = Math.max(...xs) * scale + offsetX;
  const minY = Math.min(...ys) * scale + offsetY;
  const maxY = Math.max(...ys) * scale + offsetY;
  const pad = Math.max(
    8,
    Math.min(video.clientWidth, video.clientHeight) * 0.018,
  );
  return {
    left: Math.max(0.5, ((minX - pad) / video.clientWidth) * 100),
    top: Math.max(0.5, ((minY - pad) / video.clientHeight) * 100),
    width: Math.min(
      99,
      Math.max(9, ((maxX - minX + pad * 2) / video.clientWidth) * 100),
    ),
    height: Math.min(
      99,
      Math.max(9, ((maxY - minY + pad * 2) / video.clientHeight) * 100),
    ),
  };
}

function normalizeHeader(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function pickColumn(row, aliases) {
  const wanted = new Set(aliases.map(normalizeHeader));
  for (const [key, value] of Object.entries(row || {})) {
    if (wanted.has(normalizeHeader(key)) && String(value || "").trim())
      return String(value).trim();
  }
  return "";
}

function normalizeImportedGender(value) {
  const gender = normalizeHeader(value);
  if (["hombre","masculino","male","m"].includes(gender)) return "male";
  if (["mujer","femenino","female","f"].includes(gender)) return "female";
  if (["nobinario","nonbinary","nb"].includes(gender)) return "nonbinary";
  if (["otro","other"].includes(gender)) return "other";
  if (["prefieronodecir","noresponde","undisclosed"].includes(gender)) return "undisclosed";
  return "";
}

function spreadsheetRowsToStudents(rows) {
  return rows
    .map((row) => {
      const values = Object.values(row || {});
      const name =
        pickColumn(row, [
          "nombre",
          "nombre completo",
          "alumno",
          "estudiante",
          "nombre del alumno",
        ]) ||
        String(values.find((value) => String(value || "").trim()) || "").trim();
      return {
        name,
        specialty: pickColumn(row, ["especialidad", "carrera"]),
        company: pickColumn(row, ["empresa", "organismo", "empresa u organismo"]),
        gender: normalizeImportedGender(pickColumn(row, ["género", "genero", "sexo"])),
      };
    })
    .filter((student) => student.name);
}

function ScanSound({ tone }) {
  const chimeRef = useRef(null);

  useEffect(() => {
    const src = location.pathname.includes("/registro-entrega/")
      ? "../Assets/asset_chime.mp3"
      : "Assets/asset_chime.mp3";
    const audio = new Audio(src);
    audio.preload = "auto";
    audio.volume = 0.9;
    chimeRef.current = audio;
    return () => {
      audio.pause();
      chimeRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!tone) return;

    if (tone === "ok") {
      const audio = chimeRef.current;
      if (!audio) return;
      try {
        audio.currentTime = 0;
        const played = audio.play();
        played?.catch?.(() => {});
      } catch {
        // El registro no depende del audio.
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "square";
      oscillator.frequency.value = tone === "seen" ? 760 : 420;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.1, ctx.currentTime + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.15);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start();
      oscillator.stop(ctx.currentTime + 0.16);
      oscillator.addEventListener("ended", () => ctx.close());
    } catch {
      // El escaneo sigue funcionando aunque el navegador bloquee audio.
    }
  }, [tone]);

  return null;
}

export default function DeliveryRegistry({ onClose }) {
  const initialState = useMemo(() => readDeliveryState(), []);
  const initiallyStarted =
    contextIsComplete(initialState.context) ||
    initialState.students.length > 0 ||
    initialState.weeks.length > 0;
  const [state, setState] = useState(initialState);
  const [view, setView] = useState(initiallyStarted ? "home" : "welcome");
  const [layoutPreference,setLayoutPreference]=useState(()=>{
    try {const saved=localStorage.getItem("registro-dual-layout");
      return ["auto","mobile","desktop"].includes(saved)?saved:"auto";}catch{return "auto";}
  });
  const [compactViewport,setCompactViewport]=useState(()=>
    typeof window!=="undefined"&&(window.matchMedia?.("(max-width: 760px)")?.matches ?? window.innerWidth<=760));
  useEffect(()=>{
    if(typeof window==="undefined")return;
    const query=window.matchMedia?.("(max-width: 760px)");
    const update=()=>setCompactViewport(query?.matches ?? window.innerWidth<=760);
    update();
    if(query?.addEventListener){query.addEventListener("change",update);
      return ()=>query.removeEventListener("change",update);}
    window.addEventListener("resize",update);
    return ()=>window.removeEventListener("resize",update);
  },[]);
  const isMobileLayout=layoutPreference==="mobile"||(layoutPreference==="auto"&&compactViewport);
  const [greeting,setGreeting]=useState(currentGreeting);
  useEffect(()=>{
    if(!isMobileLayout||view!=="home")return;
    const updateGreeting=()=>setGreeting(currentGreeting());
    updateGreeting();
    const interval=window.setInterval(updateGreeting,60*1000);
    document.addEventListener("visibilitychange",updateGreeting);
    return ()=>{
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange",updateGreeting);
    };
  },[isMobileLayout,view]);
  // Al cambiar de pestaña, volver al encabezado. Si se conserva la posición
  // de la vista anterior, Safari muestra títulos ocultos bajo la topbar.
  useEffect(()=>{
    if(!isMobileLayout||typeof document==="undefined")return;
    if(document.scrollingElement)document.scrollingElement.scrollTop=0;
    document.documentElement.scrollTop=0;
    document.body.scrollTop=0;
  },[view,isMobileLayout]);
  const changeLayout=(mode)=>{
    setLayoutPreference(mode);
    try{localStorage.setItem("registro-dual-layout",mode);}catch{/* Vista funcional sin almacenamiento */}
  };
  const [activeWeekId, setActiveWeekId] = useState(
    initialState.weeks.at(-1)?.id || "",
  );
  const [contextForm, setContextForm] = useState(() =>
    createRegistryContext(initialState.context),
  );
  const [setupStep, setSetupStep] = useState(0);
  const [setupIntent,setSetupIntent] = useState(initiallyStarted ? "manage" : "onboarding");
  const [setupReturnView,setSetupReturnView] = useState("home");
  const [importPreview,setImportPreview] = useState(null);
  const [manualTarget,setManualTarget] = useState(null);
  const [externalOpen,setExternalOpen] = useState(false);
  const [weekCaptureQueue,setWeekCaptureQueue] = useState([]);
  const [weekCaptureTotal,setWeekCaptureTotal] = useState(0);
  const [weekCaptureBackupAfter,setWeekCaptureBackupAfter] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [studentForm, setStudentForm] = useState({
    name: "",
    specialty: "",
    company: "",
    group: "",
    gender: "",
    usageMode: "unknown",
    aliasesText: "",
  });
  const [weekForm, setWeekForm] = useState({
    label: "",
    startDate: "",
    dueAt: "",
  });
  const [dueAtEditing, setDueAtEditing] = useState(false);
  const [dueAtValue, setDueAtValue] = useState("");
  const [editingStudentId, setEditingStudentId] = useState("");
  const [studentActionId, setStudentActionId] = useState("");
  const [notice, setNotice] = useState(null);
  const [quickOpen,setQuickOpen] = useState(false);
  const [backupReminderOpen,setBackupReminderOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [specialtyFilter, setSpecialtyFilter] = useState("all");
  const [companyFilter, setCompanyFilter] = useState("all");
  const [groupBy, setGroupBy] = useState("none");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportMode, setReportMode] = useState("simple");
  const [reportStudentId,setReportStudentId] = useState("");
  const [reportStudentSearch,setReportStudentSearch] = useState("");
  const [reportStatsPeriod,setReportStatsPeriod] = useState("all");
  const [reportWeekId, setReportWeekId] = useState(
    initialState.weeks.at(-1)?.id || "",
  );
  const [reportBusy, setReportBusy] = useState(false);
  const [rosterSort,setRosterSort] = useState("alphabetical");
  const [rosterIncludeDesisted,setRosterIncludeDesisted] = useState(false);
  const [rosterBusy,setRosterBusy] = useState(false);
  const [scanQueue, setScanQueue] = useState([]);
  const [absencePanel,setAbsencePanel]=useState(false);
  const scanGroups=item=>groupAbsences(item.statistics,{pendingOnly:true}).map(g=>({...g,indices:g.indices.filter(i=>!(item.absencePromptedIndices||[]).includes(i))})).filter(g=>g.indices.length);
  const scanAbsence=scanQueue.find(item=>!item.absencePromptDone&&scanGroups(item).length);
  const pendingAbsences=pendingAbsenceReviews(state);
  const [fuzzyPrompt, setFuzzyPrompt] = useState(null);
  const [rememberScannedAlias,setRememberScannedAlias] = useState(false);
  const [missingWeekScan,setMissingWeekScan] = useState(null);
  const [missingWeekLabel,setMissingWeekLabel] = useState("");
  const [missingWeekDueAt,setMissingWeekDueAt] = useState("");
  const [scanMessage, setScanMessage] = useState("Apunta la cámara al Data Matrix.");
  const [scanTone, setScanTone] = useState("");
  const [scanBox, setScanBox] = useState(null);
  const [scannerError, setScannerError] = useState(null);
  const [cameraState, setCameraState] = useState("idle");
  const videoRef = useRef(null);
  const scanControls = useRef(null);
  const cameraStreamRef = useRef(null);
  const nativeFrameRef = useRef(0);
  const pendingIds = useRef(new Set());
  const scanBoxTimer = useRef(null);
  const tutorialOpenRef = useRef(false);
  const scanProcessorRef = useRef(null);
  const fuzzyPromptRef = useRef(null);
  const fuzzyStudentAliases = useRef(new Map());
  const rejectedFuzzyScans = useRef(new Map());

  const activeWeek = useMemo(
    () => state.weeks.find((week) => week.id === activeWeekId) || null,
    [state.weeks, activeWeekId],
  );
  const activeStudents = useMemo(
    () => state.students.filter(studentIsActive),
    [state.students],
  );
  const announcementsNow=useMemo(()=>announcementOverview(state),[state]);
  const latestWeek=state.weeks.at(-1)||null;
  const latestSummary=useMemo(()=>latestWeek?weekSummary(latestWeek,state.students):null,[latestWeek,state.students]);
  const attentionNow=useMemo(()=>calculateStudentInsights(state,{period:"all"}),[state]);
  const desistedStudents = useMemo(
    () => state.students.filter((student) => !studentIsActive(student)),
    [state.students],
  );
  const activeSummary = useMemo(
    () => (activeWeek ? weekSummary(activeWeek, state.students) : null),
    [activeWeek, state.students],
  );
  const started =
    contextIsComplete(state.context) ||
    state.students.length > 0 ||
    state.weeks.length > 0;
  const registrySchool =
    schools.find((school) => school.name === state.context.school) ||
    schools[0] ||
    {};
  const fuzzySuggestion =
    fuzzyPrompt?.suggestions?.[fuzzyPrompt.index] || null;
  const fuzzyCandidate=state.students.find(student=>student.id===fuzzyPrompt?.manualStudentId)||fuzzySuggestion?.student||null;

  const commit = (producer) => {
    const next =
      typeof producer === "function" ? producer(state) : producer;
    const saved = writeDeliveryState(next);
    setState(saved);
    return saved;
  };


  const saveAbsenceReview=item=>{commit(current=>decideAbsenceReview(current,item));};
  const saveReasonReview = (item) => {
    try {
      commit(current => decideReasonReview(current, item));
      notify("success", "Motivo revisado",
        item.code === 63 ? "Se conserva como Otro motivo." : "Clasificación actualizada en las estadísticas.");
    } catch(error) {
      showNotice("error", "No se pudo guardar la clasificación",
        error?.message || "Vuelve a intentarlo.");
    }
  };

  const saveBackup=(savedState=state,showMessage=false)=>{
    try{
      exportDeliveryState(savedState);
      acknowledgeBackupReminder(window.localStorage,"saved");
      setBackupReminderOpen(false);
      if(showMessage)notify("success","Descarga iniciada","Guarda el archivo JSON en un lugar seguro.");
      return true;
    }catch(error){
      showNotice("error","No se pudo descargar el respaldo",
        error?.message||"Revisa los permisos de descarga del navegador.");
      return false;
    }
  };
  const manageStudents=(returnView="home")=>{
    setSetupIntent("manage");setSetupReturnView(returnView);
    setContextForm(state.context);setSetupStep(1);setView("setup");
  };
  const openTutorial=()=>{setTutorialStep(0);setTutorialOpen(true);};
  const openNewestScan=()=>{
    if(!activeStudents.length)return;
    setActiveWeekId(state.weeks.at(-1)?.id||"");setView("scanner");
  };
  useEffect(()=>{
    if(!started||!["home","weeks","more"].includes(view)||manualTarget||reportOpen||tutorialOpen)return;
    const storage=window.localStorage;
    const check=()=>{
      const now=Date.now();
      const meta=observeBackupActivity(storage,state,now);
      if(shouldRemindBackup(state,meta,now)){
        acknowledgeBackupReminder(storage,"shown",now);
        setBackupReminderOpen(true);
      }
    };
    check();
    const timer=window.setInterval(check,60*60*1000);
    return ()=>window.clearInterval(timer);
  },[started,view,state.updatedAt,state.students.length,state.weeks.length,
     state.announcements?.length,manualTarget,reportOpen,tutorialOpen]);
  useEffect(()=>{
    if(!quickOpen)return;
    const escape=e=>{if(e.key==="Escape")setQuickOpen(false);};
    document.addEventListener("keydown",escape);
    return ()=>document.removeEventListener("keydown",escape);
  },[quickOpen]);

  const showNotice = (kind, title, description = "") =>
    setNotice({ kind, title, description });

  const clearNotice = () => setNotice(null);

  const reportScannerIssue = (code, error, extra = {}) => {
    const issue = createScannerIssue(code, error, extra);
    setScannerError(issue);
    console.error("[Registro de entrega][" + issue.code + "]", {
      ...issue,
      cameraState,
      zxingLoaded: Boolean(window.ZXingBrowser),
    });
    return issue;
  };

  const clearScannerIssue = () => setScannerError(null);

  const copyScannerDiagnostic = async () => {
    if (!scannerError) return;
    const diagnostic = scannerDiagnosticSnapshot({
      issue: scannerError,
      cameraState,
      video: videoRef.current,
      stream: cameraStreamRef.current,
      zxing: window.ZXingBrowser,
      version: VERSION,
    });
    const text = formatScannerDiagnostic(diagnostic);
    try {
      await navigator.clipboard.writeText(text);
      notify("success", "Diagnóstico copiado", scannerError.code);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand?.("copy");
      area.remove();
      notify("success", "Diagnóstico copiado", scannerError.code);
    }
  };

  useEffect(() => {
    if (activeWeekId && !state.weeks.some((week) => week.id === activeWeekId))
      setActiveWeekId(state.weeks.at(-1)?.id || "");
  }, [state.weeks, activeWeekId]);

  useEffect(() => {
    tutorialOpenRef.current = tutorialOpen;
  }, [tutorialOpen]);

  useEffect(() => {
    setDueAtEditing(false);
    setDueAtValue("");
  }, [activeWeekId]);

  useEffect(() => {
    const theme = document.querySelector('meta[name="theme-color"]');
    if (!theme) return;
    const previous = theme.getAttribute("content") || "#f5f5f7";
    theme.setAttribute("content", view === "scanner" ? "#050607" : "#f5f5f7");
    return () => theme.setAttribute("content", previous);
  }, [view]);

  const showDetection = (kind, box) => {
    setScanTone("");
    requestAnimationFrame(() => setScanTone(kind));
    setScanBox({
      ...(box || { left: 31, top: 26, width: 38, height: 48 }),
      tone: kind,
    });
    clearTimeout(scanBoxTimer.current);
    scanBoxTimer.current = setTimeout(() => {
      setScanBox(null);
      setScanTone("");
    }, 900);
  };

  const completeScanForStudent = (
    student,
    rawValue,
    payload,
    rawKey,
    points,
    preferredWeek = null,
  ) => {
    if (!student || !studentIsActive(student)) return;

    const targetWeek = preferredWeek || findWeekByMatrixValue(
      state.weeks,
      rawValue,
      activeWeekId,
    );
    if (!targetWeek) {
      const period=matrixPeriodLabel(rawValue);
      if(validDualWeekPeriod(payload.startDate,payload.endDate)) {
        setMissingWeekLabel("Semana "+(state.weeks.length+1));
        setMissingWeekDueAt("");
        setMissingWeekScan({studentId:student.id,rawValue,payload,rawKey,points});
        setScanMessage("Semana no registrada: "+period+".");
        showDetection("seen");
      } else {
        setScanMessage("Selecciona una semana para este código antiguo.");
        showDetection("error");
      }
      return;
    }

    if (targetWeek.deliveries?.[student.id]) {
      setScanMessage(
        student.name + " ya estaba registrado en " + targetWeek.label + ".",
      );
      showDetection("seen");
      return;
    }

    const pendingKey = targetWeek.id + ":" + student.id;
    if (pendingIds.current.has(pendingKey)) {
      setScanMessage(
        student.name + " ya fue detectado para " + targetWeek.label + ".",
      );
      showDetection("seen");
      return;
    }

    pendingIds.current.add(pendingKey);
    const at = new Date().toISOString();
    const limboExempt = isLimboMatrixPayload(payload);
    const status = limboExempt ? "entregado" : statusFromTimestamp(targetWeek, at);
    setScanQueue((current) => [
      ...current,
      {
        studentId: student.id,
        name: student.name,
        at,
        weekId: targetWeek.id,
        weekLabel: targetWeek.label,
        startDate: targetWeek.startDate,
        endDate: targetWeek.endDate,
        status,
        limboExempt,
        matrixVersion: payload.version,
        statistics: payload.statistics?{...payload.statistics,entries:payload.statistics.entries.map(day=>({...day,...normalizeAbsenceReview(day)}))}:null,
      },
    ]);
    if (rawKey) fuzzyStudentAliases.current.set(rawKey, student.id);
    setScanMessage(
      student.name +
        " → " +
        targetWeek.label +
        (isNameOrderInverted(payload.name, student.name)
          ? " · Apellidos primero"
          : "") +
        (limboExempt ? " · En espera de reubicación · A tiempo (sin tardanza)" : "") +
        (status === "entregado_tarde" ? " · A destiempo" : ""),
    );

    const box = resultBoxFromPoints(videoRef.current, points);
    showDetection("ok", box);
  };

  const closeFuzzyPrompt = () => {
    fuzzyPromptRef.current = null;
    setFuzzyPrompt(null);
  };

  const confirmFuzzyStudent = () => {
    const prompt=fuzzyPromptRef.current||fuzzyPrompt;
    const candidate=state.students.find(s=>s.id===prompt?.manualStudentId)||prompt?.suggestions?.[prompt.index]?.student;
    if(!prompt||!candidate)return;
    if(rememberScannedAlias&&prompt.payload?.name) {
      try{
        const students=addStudentAlias(state.students,candidate.id,prompt.payload.name);
        if(students!==state.students)commit({...state,students});
      }catch(error){
        showNotice("warning","Alias no guardado",error?.message||"Revisa el nombre.");
        return;
      }
    }
    closeFuzzyPrompt();setRememberScannedAlias(false);
    completeScanForStudent(candidate,prompt.rawValue,prompt.payload,prompt.rawKey,prompt.points);
  };

  const createWeekFromScan=()=>{
    const request=missingWeekScan;
    if(!request)return;
    const {startDate,endDate}=request.payload;
    if(!validDualWeekPeriod(startDate,endDate)){setScanMessage("El periodo del código no es un martes a viernes válido.");setMissingWeekScan(null);return;}
    const existing=state.weeks.find(w=>w.startDate===startDate&&w.endDate===endDate);
    const week=existing||createWeek({
      label:missingWeekLabel.trim()||"Semana "+(state.weeks.length+1),
      startDate,endDate,
      dueAt:missingWeekDueAt?new Date(missingWeekDueAt).toISOString():"",
    });
    if(!existing)commit({...state,weeks:[...state.weeks,week]});
    setActiveWeekId(week.id);setMissingWeekScan(null);
    completeScanForStudent(
      state.students.find(student=>student.id===request.studentId),
      request.rawValue,request.payload,request.rawKey,request.points,week);
    notify("success",existing?"Semana encontrada":"Semana creada",week.label);
  };

  const rejectFuzzyStudent = () => {
    const prompt = fuzzyPromptRef.current || fuzzyPrompt;
    if (!prompt) return;
    if(prompt.manualStudentId){
      closeFuzzyPrompt();
      setRememberScannedAlias(false);
      setScanMessage("Selección cancelada.");
      return;
    }
    const nextIndex = prompt.index + 1;

    if (nextIndex < prompt.suggestions.length) {
      const nextPrompt = { ...prompt, index: nextIndex };
      fuzzyPromptRef.current = nextPrompt;
      setFuzzyPrompt(nextPrompt);
      setScanMessage("Revisa la siguiente coincidencia posible.");
      return;
    }

    if (prompt.rawKey)
      rejectedFuzzyScans.current.set(prompt.rawKey, Date.now() + 4000);
    closeFuzzyPrompt();
    setScanMessage(
      "Código leído, pero no se confirmó ninguna coincidencia sugerida.",
    );
    showDetection("error");
  };

  const processScanValue = (rawValue, points) => {
    if (tutorialOpenRef.current || fuzzyPromptRef.current || missingWeekScan || scanAbsence) return;
    const payload = parseMatrixPayload(rawValue);
    const rawKey = String(rawValue || "").trim();
    let student = findStudentByMatrixValue(state.students, rawValue);

    if (student && !studentIsActive(student)) {
      setScanMessage(
        student.name +
          " está marcado como Desistido de Dual y no admite nuevas entregas.",
      );
      showDetection("error");
      return;
    }

    if (!student && rawKey) {
      const rememberedId = fuzzyStudentAliases.current.get(rawKey);
      if (rememberedId)
        student =
          state.students.find(
            (item) => item.id === rememberedId && studentIsActive(item),
          ) || null;
    }

    if (!student) {
      const rejectedUntil = rejectedFuzzyScans.current.get(rawKey) || 0;
      if (rawKey && rejectedUntil > Date.now()) return;

      const suggestions = findStudentSuggestionsByMatrixValue(
        activeStudents,
        rawValue,
        3,
      );

      if (suggestions.length || payload.name) {
        setRememberScannedAlias(false);
        const prompt = {
          rawValue,
          payload,
          rawKey,
          points: Array.isArray(points) ? points : [],
          suggestions,
          index: 0,
        };
        fuzzyPromptRef.current = prompt;
        setFuzzyPrompt(prompt);
        setScanMessage(suggestions[0]?.nameOrderInverted
          ?"Nombre con apellidos primero. Confirma la persona."
          :suggestions.length?"Coincidencia aproximada. Confirma la persona."
          :"Selecciona al alumno y, si corresponde, guarda el alias.");
        showDetection(
          "seen",
          resultBoxFromPoints(videoRef.current, points),
        );
        return;
      }
    }

    if (!student) {
      setScanMessage("Código leído, pero el alumno no coincide con la base.");
      showDetection("error");
      return;
    }

    completeScanForStudent(student, rawValue, payload, rawKey, points);
  };

  scanProcessorRef.current =
    view === "scanner" ? processScanValue : null;

  const stopCamera = () => {
    const controls = scanControls.current;
    scanControls.current = null;
    if (controls?.stop) {
      try {
        const stopped = controls.stop();
        Promise.resolve(stopped).catch(() => {});
      } catch {
        // Safari puede lanzar si el track terminó al cambiar de app.
      }
    }

    if (nativeFrameRef.current) {
      cancelAnimationFrame(nativeFrameRef.current);
      nativeFrameRef.current = 0;
    }

    const stream = cameraStreamRef.current;
    cameraStreamRef.current = null;
    stream?.getTracks?.().forEach((track) => {
      try {
        track.stop();
      } catch {
        // El track ya puede estar terminado en iOS.
      }
    });

    const video = videoRef.current;
    if (video) {
      try {
        video.pause();
      } catch {
        // Sin acción.
      }
      try {
        video.srcObject = null;
      } catch {
        video.removeAttribute("src");
      }
    }
  };

  const cameraErrorUserMessage = (error) => {
    const name = String(error?.name || "");
    if (name === "NotAllowedError" || name === "SecurityError")
      return "Safari no tiene permiso para usar la cámara. Permite la cámara para este sitio y toca Reintentar.";
    if (name === "NotFoundError" || name === "DevicesNotFoundError")
      return "No se encontró una cámara disponible en este dispositivo.";
    if (name === "NotReadableError" || name === "TrackStartError")
      return "La cámara está ocupada por otra app o pestaña. Ciérrala y vuelve a intentarlo.";
    if (name === "OverconstrainedError")
      return "La cámara no aceptó la configuración solicitada. Toca Reintentar.";
    if (name === "AbortError")
      return "iPhone o iPad interrumpió el acceso a la cámara. Toca Reintentar.";
    return (
      error?.message ||
      "No se pudo abrir la cámara. Revisa el permiso e inténtalo de nuevo."
    );
  };

  const attachStreamToVideo = async (video, stream) => {
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    video.setAttribute("muted", "");
    video.muted = true;
    video.autoplay = true;

    await new Promise((resolve, reject) => {
      let settled = false;
      const finish = (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        video.removeEventListener("loadedmetadata", check);
        video.removeEventListener("canplay", check);
        video.removeEventListener("playing", check);
        if (error) reject(error);
        else resolve();
      };
      const check = () => {
        if (
          video.srcObject === stream &&
          video.readyState >= 2 &&
          video.videoWidth > 0 &&
          video.videoHeight > 0
        )
          finish();
      };
      const timer = setTimeout(
        () => {
          const error = new Error("La vista de cámara no recibió video.");
          error.scannerCode = "VID-102";
          finish(error);
        },
        8000,
      );

      // Los listeners se registran antes de asignar srcObject. En Safari el
      // evento loadedmetadata puede ocurrir antes de que video.play() resuelva.
      video.addEventListener("loadedmetadata", check);
      video.addEventListener("canplay", check);
      video.addEventListener("playing", check);
      video.srcObject = stream;

      const playResult = video.play();
      if (playResult?.catch)
        playResult.catch((error) => {
          error.scannerCode = error.scannerCode || "VID-103";
          finish(error);
        });

      check();
    });
  };

  const startLiveDecoder = async (video) => {
    let ZX = window.ZXingBrowser;
    if (!ZX) {
      try {
        ZX = await ensureZxingBrowser();
      } catch (error) {
        error.scannerCode = error.scannerCode || "ZX-201";
        throw error;
      }
    }

    const Reader =
      ZX?.BrowserDatamatrixCodeReader || ZX?.BrowserMultiFormatReader;

    if (Reader) {
      const options = {
        delayBetweenScanAttempts: 90,
        delayBetweenScanSuccess: 220,
        tryPlayVideoTimeout: 8000,
      };
      let reader;
      try {
        reader = ZX.BrowserDatamatrixCodeReader
          ? new ZX.BrowserDatamatrixCodeReader(undefined, options)
          : new ZX.BrowserMultiFormatReader(undefined, options);
      } catch (error) {
        error.scannerCode = "ZX-203";
        throw error;
      }

      if (
        !ZX.BrowserDatamatrixCodeReader &&
        ZX.BarcodeFormat?.DATA_MATRIX !== undefined
      )
        reader.possibleFormats = [ZX.BarcodeFormat.DATA_MATRIX];

      try {
        let stopped = false;
        let timer = 0;
        let consecutiveFatal = 0;
        let consecutiveFrame = 0;

        const schedule = (delay) => {
          if (stopped) return;
          clearTimeout(timer);
          timer = window.setTimeout(loop, delay);
        };

        const loop = () => {
          if (
            stopped ||
            !cameraStreamRef.current ||
            video.srcObject !== cameraStreamRef.current
          )
            return;

          if (
            video.readyState < 2 ||
            video.videoWidth < 2 ||
            video.videoHeight < 2
          ) {
            schedule(120);
            return;
          }

          try {
            const result = reader.decode(video);
            consecutiveFatal = 0;
            consecutiveFrame = 0;
            if (result) {
              clearScannerIssue();
              scanProcessorRef.current?.(
                result.getText?.() || result.text || "",
                result.getResultPoints?.() || [],
              );
            }
            schedule(220);
          } catch (error) {
            const kind = scannerDecoderErrorKind(error);

            // No encontrar un código, checksum incompleto o formato parcial es
            // el estado normal entre fotogramas y nunca debe mostrarse como fallo.
            if (kind === "miss") {
              consecutiveFatal = 0;
              consecutiveFrame = 0;
              schedule(90);
              return;
            }

            // Safari puede fallar de forma transitoria al copiar un fotograma
            // del video al canvas. Damos margen amplio antes de informar.
            if (kind === "frame") {
              consecutiveFrame += 1;
              consecutiveFatal = 0;
              if (consecutiveFrame < 24) {
                schedule(110);
                return;
              }
              reportScannerIssue("ZX-207", error, {
                stage: "capture-frame",
                source: "ZXing Browser / Safari canvas",
                message:
                  "La cámara sigue activa, pero Safari no pudo entregar fotogramas al lector de forma estable.",
              });
              consecutiveFrame = 0;
              schedule(350);
              return;
            }

            // Un error genérico aislado no debe matar el lector. Sólo se
            // reporta después de repetirse varias veces consecutivas.
            consecutiveFatal += 1;
            consecutiveFrame = 0;
            if (consecutiveFatal < 3) {
              schedule(140);
              return;
            }

            reportScannerIssue("ZX-205", error, {
              stage: "decode-loop",
              source: "ZXing Browser",
              message:
                "La cámara sigue activa, pero el decodificador repitió un error durante la lectura.",
            });
            consecutiveFatal = 0;
            schedule(400);
          }
        };

        scanControls.current = {
          stop() {
            stopped = true;
            clearTimeout(timer);
          },
        };

        loop();
      } catch (error) {
        error.scannerCode = "ZX-204";
        throw error;
      }
      return true;
    }

    if ("BarcodeDetector" in window) {
      const formats = await window.BarcodeDetector.getSupportedFormats?.();
      if (formats && !formats.includes("data_matrix")) {
        const error = new Error(
          "BarcodeDetector no soporta Data Matrix en este navegador.",
        );
        error.scannerCode = "BD-206";
        throw error;
      }

      const detector = new window.BarcodeDetector({
        formats: ["data_matrix"],
      });
      const loop = async () => {
        if (!cameraStreamRef.current) return;
        try {
          const results = await detector.detect(video);
          results.forEach((result) => {
            const b = result.boundingBox;
            scanProcessorRef.current?.(
              result.rawValue,
              b
                ? [
                    { x: b.x, y: b.y },
                    { x: b.x + b.width, y: b.y + b.height },
                  ]
                : [],
            );
          });
        } catch {
          // Un fotograma sin lectura no detiene el escáner.
        }
        nativeFrameRef.current = requestAnimationFrame(loop);
      };
      loop();
      return true;
    }

    const error = new Error(
      "ZXing cargó sin un lector Data Matrix compatible y no hay BarcodeDetector utilizable.",
    );
    error.scannerCode = "ZX-202";
    throw error;
  };

  const startCamera = async () => {
    if (cameraState === "starting") return;
    stopCamera();
    clearScannerIssue();
    setCameraState("starting");
    setScanMessage("Solicitando cámara…");

    let stream = null;
    try {
      if (!window.isSecureContext) {
        const error = new Error("La cámara requiere una conexión HTTPS segura.");
        error.scannerCode = "CAM-001";
        throw error;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        const error = new Error(
          "Este navegador no ofrece acceso compatible a la cámara.",
        );
        error.scannerCode = "CAM-002";
        throw error;
      }

      // Pedimos la cámara antes de cargar cualquier otra cosa para conservar el
      // gesto del usuario en Safari/iOS.
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: "environment" },
        });
      } catch (firstError) {
        const name = String(firstError?.name || "");
        if (
          !["OverconstrainedError", "NotFoundError", "DevicesNotFoundError"].includes(
            name,
          )
        )
          throw firstError;

        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: true,
        });
      }

      cameraStreamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        const error = new Error("No se encontró la vista de cámara.");
        error.scannerCode = "VID-101";
        throw error;
      }

      setScanMessage("Iniciando vista de cámara…");
      await attachStreamToVideo(video, stream);

      // Desde este punto la cámara ya está funcionando. Un fallo del lector no
      // debe volver a apagarla, especialmente en Safari.
      setCameraState("ready");
      setScanMessage("Cámara lista. Preparando lector…");

      try {
        const decoderReady = await startLiveDecoder(video);
        if (decoderReady) {
          clearScannerIssue();
          setScanMessage("Cámara lista. Acerca el Data Matrix al recuadro.");
        } else {
          reportScannerIssue("ZX-202", null, {
            stage: "decoder-capability",
            source: "ZXing / BarcodeDetector",
            message:
              "La cámara está activa, pero no se encontró un lector Data Matrix compatible.",
          });
          setScanMessage("Cámara activa · lector no disponible.");
        }
      } catch (decoderError) {
        reportScannerIssue(
          decoderError?.scannerCode || "ZX-204",
          decoderError,
          {
            stage:
              decoderError?.scannerCode === "ZX-201"
                ? "load-library"
                : decoderError?.scannerCode === "ZX-203"
                  ? "create-reader"
                  : decoderError?.scannerCode === "BD-206"
                    ? "barcode-detector"
                    : "start-reader",
            source: "ZXing Browser",
            message:
              "La cámara está activa, pero el lector Data Matrix no pudo iniciar.",
          },
        );
        setScanMessage("Cámara activa · lector no disponible.");
      }
    } catch (error) {
      stream?.getTracks?.().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Sin acción.
        }
      });
      if (cameraStreamRef.current === stream) cameraStreamRef.current = null;
      const video = videoRef.current;
      if (video?.srcObject === stream) video.srcObject = null;
      const code =
        error?.scannerCode ||
        (String(error?.scannerCode || "").startsWith("VID-")
          ? error.scannerCode
          : scannerCodeForCameraError(error));
      reportScannerIssue(code, error, {
        stage: code.startsWith("VID-") ? "video-preview" : "open-camera",
        source: "getUserMedia / HTMLVideoElement",
        message:
          code.startsWith("VID-")
            ? "La cámara entregó un stream, pero la vista de video no pudo iniciar."
            : cameraErrorUserMessage(error),
      });
      setCameraState("error");
      setScanMessage("La cámara necesita atención.");
    }
  };

  useEffect(() => {
    if (view !== "scanner") {
      fuzzyPromptRef.current = null;
      setFuzzyPrompt(null);
      stopCamera();
      setCameraState("idle");
      return;
    }

    pendingIds.current = new Set();
    fuzzyPromptRef.current = null;
    setFuzzyPrompt(null);
    setScanQueue([]);
    clearScannerIssue();
    setScanMessage("Toca Activar cámara para comenzar.");
    setCameraState("idle");

    return () => {
      stopCamera();
      clearTimeout(scanBoxTimer.current);
    };
  }, [view]);

  useEffect(() => {
    if (view !== "scanner") return;

    const suspendForIos = () => {
      if (!document.hidden && document.visibilityState !== "hidden") return;
      stopCamera();
      setCameraState("idle");
      clearScannerIssue();
      setScanMessage("Cámara pausada. Toca Activar cámara para continuar.");
    };

    document.addEventListener("visibilitychange", suspendForIos);
    window.addEventListener("pagehide", suspendForIos);
    return () => {
      document.removeEventListener("visibilitychange", suspendForIos);
      window.removeEventListener("pagehide", suspendForIos);
    };
  }, [view]);


  const openReport = (weekId = "") => {
    const selectedWeekId =
      weekId || activeWeekId || state.weeks.at(-1)?.id || "";
    setReportWeekId(selectedWeekId);
    setReportMode(weekId ? "simple" : "weekly");
    setReportOpen(true);
  };

  const downloadReport = async () => {
    if (!state.weeks.length && ["simple","weekly","global","statistics"].includes(reportMode)) {
      showNotice(
        "warning",
        "No hay semanas para reportar",
        "Crea al menos una semana antes de generar el PDF.",
      );
      setReportOpen(false);
      return;
    }
    if (reportMode === "simple" && !reportWeekId) {
      showNotice(
        "warning",
        "Selecciona una semana",
        "El listado simplificado necesita una semana.",
      );
      return;
    }

    if(reportMode==="individual"&&!reportStudentId){
      showNotice("warning","Selecciona un alumno","Elige a la persona del reporte.");return;
    }
    setReportBusy(true);
    try {
      const result=reportMode==="individual"
        ? await generateStudentDossierPdf(state,reportStudentId)
        : reportMode==="roster"
          ? await generateStudentRosterPdf(state,{sortBy:rosterSort,includeDesisted:rosterIncludeDesisted})
          : reportMode==="statistics"
            ? await generateStatisticsReportPdf(state,{period:reportStatsPeriod,
                weekId:reportWeekId,month:state.weeks.at(-1)?.startDate?.slice(0,7)||""})
            : await generateDeliveryReportPdf(state,{mode:reportMode,weekId:reportWeekId});
      notify(
        "success",
        "Reporte PDF generado",
        result.pages + (result.pages === 1 ? " página" : " páginas"),
      );
      setReportOpen(false);
    } catch (error) {
      showNotice(
        "error",
        "No se pudo generar el reporte",
        error?.message || "Inténtalo nuevamente.",
      );
      setReportOpen(false);
    } finally {
      setReportBusy(false);
    }
  };

  const openStudentReport = studentId => {
    setReportStudentId(studentId||"");setReportMode("individual");setReportOpen(true);
  };
  const openStatisticsReport = () => {
    setReportMode("statistics");setReportOpen(true);
  };
  const downloadRoster = async () => {
    if(rosterBusy)return;
    setRosterBusy(true);
    try{
      const result=await generateStudentRosterPdf(state,{
        sortBy:rosterSort,includeDesisted:rosterIncludeDesisted
      });
      notify("success","Lista de alumnos descargada",
        result.pages+(result.pages===1?" página":" páginas"));
    }catch(error){
      showNotice("error","No se pudo generar la lista",
        error?.message||"Revisa los datos e inténtalo nuevamente.");
    }finally{setRosterBusy(false);}
  };

  const startSetup = () => {
    setSetupIntent("onboarding");
    setSetupReturnView("home");
    setContextForm(createRegistryContext(state.context));
    setSetupStep(0);
    setView("setup");
  };

  const saveContext = () => {
    const context = createRegistryContext(contextForm);
    if (!contextIsComplete(context)) {
      showNotice("warning", "Falta seleccionar el plantel");
      return false;
    }
    commit({ ...state, context });
    setContextForm(context);
    clearNotice();
    return true;
  };

  const importPortable = async (file) => {
    if (!file) return;
    try {
      const imported = parsePortableDeliveryFile(await file.text());
      const saved = writeDeliveryState(imported);
      acknowledgeBackupReminder(window.localStorage,"saved");
      setBackupReminderOpen(false);
      setState(saved);
      setContextForm(saved.context);
      setActiveWeekId(saved.weeks.at(-1)?.id || "");
      clearNotice();
      notify(
        "success",
        "Registro cargado",
        saved.students.length +
          " alumnos · " +
          saved.weeks.length +
          " semanas",
      );
      setView(
        saved.weeks.length || saved.students.length || contextIsComplete(saved.context)
          ? "home"
          : "welcome",
      );
    } catch (error) {
      showNotice(
        "error",
        "No se pudo abrir el registro",
        error?.message || "Revisa que sea un archivo compatible.",
      );
    }
  };

  const importSpreadsheet = async (file) => {
    if (!file) return;
    try {
      const XLSX = await ensureXlsx();
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const sheets = workbook.SheetNames.map(name =>
        XLSX.utils.sheet_to_json(workbook.Sheets[name], {header:1,defval:"",raw:false,blankrows:false})
      );
      let parsed=null;
      for(const rows of sheets){try{parsed=parseStudentSpreadsheet(rows);break;}catch{}}
      if(!parsed)throw Error("No se encontró una tabla con Nombre del alumno, Especialidad y Dependencia.");
      setImportPreview({parsed,result:mergeStudents(state.students,parsed.students)});
      clearNotice();
    } catch(error){
      showNotice("error","No se pudo importar la lista",error?.message||"Revisa el archivo.");
    }
  };
  const confirmSpreadsheetImport = () => {
    if(!importPreview)return;
    const {parsed,result}=importPreview;
    commit({...state,students:result.students});
    setImportPreview(null);
    notify("success","Alumnos importados",result.added+" nuevos · "+result.updated+" actualizados");
    if(parsed.warnings.length)showNotice("info","Alumnos importados",parsed.warnings.length+" filas omitidas.");
  };

  const addStudent = (event) => {
    event.preventDefault();
    const nextStudent = {
      name: String(studentForm.name || "").replace(/\s+/g, " ").trim(),
      specialty: String(studentForm.specialty || "").trim(),
      company: String(studentForm.company || "").trim(),
      group: String(studentForm.group || "").trim(),
      gender: studentForm.gender || "",
      usageMode: studentForm.usageMode || "unknown",
      aliases:studentAliases((studentForm.aliasesText||"").split(/[\n,;]/)),
    };
    if (!nextStudent.name || !nextStudent.specialty || !nextStudent.company) {
      showNotice(
        "warning",
        "Faltan datos del alumno",
        "Completa nombre, especialidad y empresa.",
      );
      return;
    }

    const conflictAlias=nextStudent.aliases.find(alias=>state.students.some(student=>
      student.id!==editingStudentId &&
      (normalizeName(student.name)===normalizeName(alias)||
       (student.aliases||[]).some(a=>normalizeName(a)===normalizeName(alias)))));
    if(conflictAlias){
      showNotice("warning","Alias duplicado",conflictAlias+" pertenece a otro alumno.");
      return;
    }
    if (editingStudentId) {
      const duplicate = state.students.some(
        (student) =>
          student.id !== editingStudentId &&
          student.name.localeCompare(nextStudent.name, "es", {
            sensitivity: "base",
          }) === 0,
      );
      if (duplicate) {
        showNotice(
          "warning",
          "Nombre ya registrado",
          "Revisa si se trata del mismo alumno antes de continuar.",
        );
        return;
      }
      commit({
        ...state,
        students: state.students.map((student) =>
          student.id === editingStudentId
            ? { ...student, ...nextStudent }
            : student,
        ),
      });
      setEditingStudentId("");
      setStudentForm({ name: "", specialty: "", company: "", group: "", gender: "", usageMode: "unknown" });
      clearNotice();
      notify("success", "Alumno actualizado", nextStudent.name);
      return;
    }

    const merged = mergeStudents(state.students, [nextStudent]);
    commit({ ...state, students: merged.students });
    setStudentForm({ name: "", specialty: "", company: "", group: "", gender: "", usageMode: "unknown" });
    clearNotice();
    if (merged.added)
      notify("success", "Alumno agregado", nextStudent.name);
    else
      showNotice(
        "info",
        "El alumno ya existe",
        "No se agregó un registro duplicado.",
      );
  };

  const editStudent = (student) => {
    setSetupReturnView(view === "week" ? "week" : "home");
    setSetupIntent("manage");
    setEditingStudentId(student.id);
    setStudentForm({
      name: student.name || "",
      specialty: student.specialty || "",
      company: student.company || "",
      group: student.group || "",
      gender: student.gender || "",
      usageMode: student.usageMode || "unknown",
      aliasesText:(student.aliases||[]).join("\n"),
    });
    setContextForm(state.context);
    setSetupStep(1);
    setView("setup");
    clearNotice();
  };

  const markStudentAsDesisted = (studentId) => {
    const student = state.students.find((item) => item.id === studentId);
    if (!student) return;
    commit({
      ...state,
      students: state.students.map((item) =>
        item.id === studentId ? markStudentDesisted(item) : item,
      ),
    });
    setStudentActionId("");
    if (editingStudentId === studentId) {
      setEditingStudentId("");
      setStudentForm({ name: "", specialty: "", company: "", group: "", gender: "", usageMode: "unknown" });
    }
    clearNotice();
    notify(
      "info",
      "Desistido de Dual",
      student.name + " conserva sus entregas anteriores.",
    );
  };

  const reactivateDualStudent = (studentId) => {
    const student = state.students.find((item) => item.id === studentId);
    if (!student) return;
    commit({
      ...state,
      students: state.students.map((item) =>
        item.id === studentId ? reactivateStudent(item) : item,
      ),
    });
    setStudentActionId("");
    clearNotice();
    notify("success", "Alumno reactivado", student.name);
  };

  const deleteStudent = (studentId) => {
    const studentName =
      state.students.find((student) => student.id === studentId)?.name ||
      "Alumno";
    const confirmed = window.confirm(
      "¿Eliminar definitivamente a " +
        studentName +
        "?\n\nEsta acción también eliminará todas sus entregas históricas del Registro de entrega y no se puede deshacer.",
    );
    if (!confirmed) return;
    const next = {
      ...state,
      students: state.students.filter((student) => student.id !== studentId),
      weeks: state.weeks.map((week) => {
        const deliveries = { ...week.deliveries };
        delete deliveries[studentId];
        return { ...week, deliveries };
      }),
    };
    commit(next);
    setStudentActionId("");
    if (editingStudentId === studentId) {
      setEditingStudentId("");
      setStudentForm({ name: "", specialty: "", company: "", group: "", gender: "", usageMode: "unknown" });
    }
    clearNotice();
    notify("info", "Alumno eliminado definitivamente", studentName);
  };

  const beginWeekCapture = (week, students = state.students, backupAfter = false) => {
    if (!week || week.closedAt) return;
    const ids = students.filter(student => studentAppliesToWeek(student,week) &&
      deliveryStatus(week,student.id)!=="no_aplica").map(student=>student.id);
    if (!ids.length) {
      showNotice("info","Sin alumnos para registrar","No hay alumnos aplicables a esta semana.");
      return;
    }
    setWeekCaptureTotal(ids.length);
    setWeekCaptureBackupAfter(backupAfter);
    setWeekCaptureQueue(ids);
    setManualTarget({studentId:ids[0],status:deliveryStatus(week,ids[0])});
  };
  const advanceWeekCapture = (savedState = state) => {
    const rest = weekCaptureQueue.slice(1);
    setWeekCaptureQueue(rest);
    if (rest.length && activeWeek) {
      setManualTarget({studentId:rest[0],status:deliveryStatus(activeWeek,rest[0])});
    } else {
      if (weekCaptureBackupAfter) saveBackup(savedState);
      setWeekCaptureBackupAfter(false);
      setWeekCaptureTotal(0);
      setManualTarget(null);
    }
  };
  const endWeekCapture = () => {
    if (weekCaptureBackupAfter) saveBackup(state);
    setWeekCaptureBackupAfter(false);
    setWeekCaptureQueue([]);
    setWeekCaptureTotal(0);
    setManualTarget(null);
  };

  const addWeek = (event, downloadAfter = false) => {
    event?.preventDefault?.();
    if (!weekForm.startDate) {
      showNotice(
        "warning",
        "Falta el periodo",
        "Selecciona la fecha inicial de la bitácora.",
      );
      return;
    }
    if (!weekForm.dueAt) {
      showNotice(
        "warning",
        "Falta la fecha límite",
        "Define la fecha y hora de entrega.",
      );
      return;
    }
    if (!activeStudents.length) {
      showNotice(
        "warning",
        "No hay alumnos activos",
        "Agrega o reactiva al menos un alumno antes de crear la semana.",
      );
      return;
    }
    const week = createWeek({
      label: weekForm.label || "Semana " + (state.weeks.length + 1),
      startDate: weekForm.startDate,
      dueAt: new Date(weekForm.dueAt).toISOString(),
    });
    if (
      state.weeks.some(
        (item) =>
          item.startDate === week.startDate && item.endDate === week.endDate,
      )
    ) {
      showNotice(
        "warning",
        "Ese periodo ya existe",
        formatPeriod(week.startDate, week.endDate),
      );
      return;
    }
    const capture = event?.nativeEvent?.submitter?.dataset?.capture === "true";
    const saved = commit({ ...state, weeks: [...state.weeks, week] });
    setActiveWeekId(week.id);
    setWeekForm({ label: "", startDate: "", dueAt: "" });
    clearNotice();
    if (downloadAfter && !capture) saveBackup(saved);
    notify(
      "success",
      "Semana creada",
      week.label + (downloadAfter && !capture ? " · Archivo guardado" : ""),
    );
    setView("week");
    if (capture) beginWeekCapture(week, saved.students, downloadAfter);
  };

  const setManualStatus = (studentId, status) => {
    if (!activeWeek || activeWeek.closedAt) return;
    if (status !== "no_aplica") {
      setManualTarget({studentId,status});
      return;
    }
    const previous = activeWeek.deliveries?.[studentId];
    if (previous?.statistics && !window.confirm("¿Cambiar a «No aplica»? Se eliminarán las jornadas y horas de esta semana.")) return;
    const student = state.students.find((item) => item.id === studentId);
    commit({
      ...state,
      weeks: state.weeks.map((week) =>
        week.id === activeWeek.id
          ? setDeliveryStatus(
              week,
              studentId,
              status,
              status === "no_entregado" ? "" : new Date().toISOString(),
              "manual",
            )
          : week,
      ),
    });

    const label = statusMeta[status]?.label || "Estado actualizado";
    notify(
      ["no_entregado", "no_aplica"].includes(status) ? "info" : "success",
      label,
      student?.name || "",
    );
  };

  const commitManualEntry = ({status,usageSource,statistics}) => {
    if(!manualTarget||!activeWeek||activeWeek.closedAt)return;
    const next=state.weeks.map(week=>week.id===activeWeek.id
      ?saveManualDelivery(week,manualTarget.studentId,status,{usageSource,statistics})
      :week);
    const saved = commit({...state,weeks:next});
    notify("success","Registro manual guardado",state.students.find(student=>student.id===manualTarget.studentId)?.name||"");
    if (weekCaptureQueue.length) advanceWeekCapture(saved);
    else setManualTarget(null);
  };
  const startDueAtEdit = () => {
    if (!activeWeek) return;
    if (activeWeek.closedAt) {
      showNotice(
        "info",
        "La semana está cerrada",
        "Reabre la semana antes de modificar su fecha límite.",
      );
      return;
    }
    setDueAtValue(toDateTimeLocalValue(activeWeek.dueAt));
    setDueAtEditing(true);
    clearNotice();
  };

  const saveDueAt = (event) => {
    event?.preventDefault?.();
    if (!activeWeek || activeWeek.closedAt) return;
    if (!dueAtValue) {
      showNotice(
        "warning",
        "Falta la fecha límite",
        "Selecciona una fecha y hora antes de guardar.",
      );
      return;
    }

    const parsed = new Date(dueAtValue);
    if (!Number.isFinite(+parsed)) {
      showNotice(
        "warning",
        "Fecha límite inválida",
        "Revisa la fecha y hora seleccionadas.",
      );
      return;
    }

    const nextDueAt = parsed.toISOString();
    const beforeDeliveries = activeWeek.deliveries || {};
    const updatedWeek = updateWeekDueAt(activeWeek, nextDueAt);
    const reclassified = Object.keys(updatedWeek.deliveries || {}).filter(
      (studentId) =>
        beforeDeliveries[studentId]?.status !==
        updatedWeek.deliveries[studentId]?.status,
    ).length;

    commit({
      ...state,
      weeks: state.weeks.map((week) =>
        week.id === activeWeek.id ? updatedWeek : week,
      ),
    });
    setDueAtEditing(false);
    setDueAtValue("");
    clearNotice();
    notify(
      "success",
      "Fecha límite actualizada",
      activeWeek.label +
        (reclassified
          ? " · " + reclassified + " entrega" + (reclassified === 1 ? "" : "s") + " reclasificada" + (reclassified === 1 ? "" : "s")
          : ""),
    );
  };

  const toggleWeekClosed = () => {
    if (!activeWeek) return;
    const reopening = Boolean(activeWeek.closedAt);
    const closedAt = reopening ? "" : new Date().toISOString();
    commit({
      ...state,
      weeks: state.weeks.map((week) =>
        week.id === activeWeek.id ? { ...week, closedAt } : week,
      ),
    });
    notify(
      "info",
      reopening ? "Semana reabierta" : "Semana cerrada",
      activeWeek.label,
    );
  };

  const finishScan = () => {
    if(scanAbsence)return;
    stopCamera();
    let weeks = state.weeks;
    if (scanQueue.length) {
      const grouped = new Map();
      for (const item of scanQueue) {
        const items = grouped.get(item.weekId) || [];
        items.push(item);
        grouped.set(item.weekId, items);
      }
      weeks = state.weeks.map((week) => {
        let updatedWeek = week;
        for (const item of grouped.get(week.id) || [])
          updatedWeek = registerDelivery(
            updatedWeek,
            item.studentId,
            item.at,
            "camera",
            { matrixVersion: item.matrixVersion, statistics: item.statistics,
              limboExempt: item.limboExempt },
          );
        return updatedWeek;
      });
    }

    const saved = commit({ ...state, weeks });
    if (scanQueue.length) saveBackup(saved);

    const lastWeekId = scanQueue.at(-1)?.weekId || activeWeekId;
    if (lastWeekId) setActiveWeekId(lastWeekId);

    const lateCount = scanQueue.filter(
      (item) => item.status === "entregado_tarde",
    ).length;
    const otherReasons = scanQueue.reduce((total,item)=>total+
      (item.statistics?.entries || []).filter(day=>
        (day.status === "falta" || day.status === "sin_labores") &&
        day.reasonCode === 63).length,0);
    notify(
      scanQueue.length ? "success" : "info",
      scanQueue.length ? "Registro terminado" : "Sin nuevas lecturas",
      scanQueue.length
        ? scanQueue.length +
            " entregas registradas" +
            (lateCount ? " · " + lateCount + " a destiempo" : "") +
            (otherReasons ? " · " + otherReasons + " motivos por revisar en la campanita" : "") +
            " · Archivo guardado"
        : "No se registraron entregas en esta sesión.",
    );
    setView(lastWeekId ? "week" : "home");
  };

  const scanImageFile = async (file) => {
    if (!file) return;
    try {
      clearScannerIssue();
      const kind=scanFileKind(file);
      if(!kind)throw new Error("Selecciona una imagen o un PDF de bitácora.");
      if(kind==="pdf"){
        const pdfjs=await ensurePdfJs();
        const ZX=await ensureZxingBrowser().catch(()=>null);
        const Reader=ZX?.BrowserDatamatrixCodeReader||ZX?.BrowserMultiFormatReader;
        const reader=Reader?new Reader():null;
        if(reader&&!ZX.BrowserDatamatrixCodeReader&&ZX.BarcodeFormat?.DATA_MATRIX!==undefined)
          reader.possibleFormats=[ZX.BarcodeFormat.DATA_MATRIX];
        const Detector=window.BarcodeDetector;
        if(!reader&&!Detector)throw new Error("No está disponible un lector Data Matrix para PDF.");
        notify("info","Leyendo PDF","Buscando códigos en las páginas de la bitácora.");
        const result=await decodePdfPages(file,pdfjs,async(canvas)=>{
          if(reader){
            let url="";
            try{
              const blob=await new Promise((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error("No se pudo preparar la página PDF.")),"image/png"));
              url=URL.createObjectURL(blob);
              const code=await reader.decodeFromImageUrl(url);
              return code.getText?.()||code.text||"";
            }catch{/* No hay código legible en esta página; examinar la siguiente. */}
            finally{if(url)URL.revokeObjectURL(url);}
          }
          if(Detector){
            try{
              const detector=new Detector({formats:["data_matrix"]});
              const codes=await detector.detect(canvas);
              return codes[0]?.rawValue||"";
            }catch{/* Continúa buscando. */}
          }
          return "";
        });
        if(!result.matches.length)throw new Error("No se encontró un Data Matrix legible en las páginas revisadas.");
        for(const match of result.matches)scanProcessorRef.current?.(match.payload,[]);
        notify("success","PDF leído",result.matches.length+" código(s) en "+result.pages+" página(s)"+
          (result.truncated?" · Solo se revisaron las primeras 16 páginas.":""));
        return;
      }
      let ZX = window.ZXingBrowser;
      if (!ZX) {
        try {
          ZX = await ensureZxingBrowser();
        } catch {
          ZX = null;
        }
      }
      if (ZX?.BrowserDatamatrixCodeReader || ZX?.BrowserMultiFormatReader) {
        const Reader =
          ZX.BrowserDatamatrixCodeReader || ZX.BrowserMultiFormatReader;
        const reader = ZX.BrowserDatamatrixCodeReader
          ? new Reader()
          : new Reader();
        if (
          !ZX.BrowserDatamatrixCodeReader &&
          ZX.BarcodeFormat?.DATA_MATRIX !== undefined
        )
          reader.possibleFormats = [ZX.BarcodeFormat.DATA_MATRIX];

        const url = URL.createObjectURL(file);
        try {
          const result = await reader.decodeFromImageUrl(url);
          scanProcessorRef.current?.(
            result.getText?.() || result.text || "",
            result.getResultPoints?.() || [],
          );
          return;
        } finally {
          URL.revokeObjectURL(url);
        }
      }

      if ("BarcodeDetector" in window) {
        const formats = await window.BarcodeDetector.getSupportedFormats?.();
        if (formats && !formats.includes("data_matrix"))
          throw new Error("Este navegador no admite Data Matrix en imágenes.");
        const bitmap = await createImageBitmap(file);
        try {
          const detector = new window.BarcodeDetector({
            formats: ["data_matrix"],
          });
          const results = await detector.detect(bitmap);
          if (!results.length) throw new Error("No se encontró un Data Matrix.");
          scanProcessorRef.current?.(results[0].rawValue, []);
          return;
        } finally {
          bitmap.close?.();
        }
      }

      throw new Error("No hay un lector Data Matrix disponible.");
    } catch (error) {
      reportScannerIssue(error?.scannerCode || "IMG-301", error, {
        stage: "decode-image",
        source: "Archivo / ZXing / PDF.js",
        message: error?.message || "No se pudo leer el Data Matrix del archivo seleccionado.",
      });
    }
  };

  const specialtyOptions = useMemo(
    () =>
      [...new Set(state.students.map((student) => student.specialty).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, "es")),
    [state.students],
  );

  const companyOptions = useMemo(
    () =>
      [...new Set(state.students.map((student) => student.company).filter(Boolean))]
        .sort((a, b) => shortCompany(a).localeCompare(shortCompany(b), "es")),
    [state.students],
  );

  const filteredStudents = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("es-MX");
    let list = state.students
      .filter((student) => !activeWeek || studentAppliesToWeek(student, activeWeek))
      .filter((student) =>
        [student.name, student.specialty, student.company]
          .join(" ")
          .toLocaleLowerCase("es-MX")
          .includes(term),
      );

    if (specialtyFilter !== "all")
      list = list.filter((student) => student.specialty === specialtyFilter);

    if (companyFilter !== "all")
      list = list.filter((student) => student.company === companyFilter);

    if (activeWeek && statusFilter !== "all")
      list = list.filter(
        (student) => deliveryStatus(activeWeek, student.id) === statusFilter,
      );

    if (activeWeek) {
      const order = {
        no_entregado: 0,
        entregado_tarde: 1,
        entregado: 2,
        no_aplica: 3,
      };
      list = [...list].sort((a, b) => {
        const difference =
          order[deliveryStatus(activeWeek, a.id)] -
          order[deliveryStatus(activeWeek, b.id)];
        return difference || a.name.localeCompare(b.name, "es");
      });
    }

    return list;
  }, [
    state.students,
    search,
    activeWeek,
    statusFilter,
    specialtyFilter,
    companyFilter,
  ]);

  const groupedStudents = useMemo(() => {
    if (groupBy === "none")
      return [{ key: "all", label: "", students: filteredStudents }];

    const groups = new Map();
    for (const student of filteredStudents) {
      const raw =
        groupBy === "specialty" ? student.specialty : student.company;
      const key = raw || "";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(student);
    }

    return [...groups.entries()]
      .sort(([a], [b]) => {
        const aLabel =
          groupBy === "company"
            ? shortCompany(a || "Sin empresa")
            : a || "Sin especialidad";
        const bLabel =
          groupBy === "company"
            ? shortCompany(b || "Sin empresa")
            : b || "Sin especialidad";
        return aLabel.localeCompare(bLabel, "es");
      })
      .map(([key, students]) => ({
        key: key || "empty",
        label:
          groupBy === "company"
            ? shortCompany(key) || "Sin empresa"
            : key || "Sin especialidad",
        students,
      }));
  }, [filteredStudents, groupBy]);

  const renderStatus = (week, student) => {
    const status = deliveryStatus(week, student.id);
    const meta = statusMeta[status];
    const Icon = meta.icon;
    const delivery = week?.deliveries?.[student.id];
    return (
      <div className="delivery-student-card" key={student.id}>
        <div className="delivery-avatar">
          <Blobatar name={student.name || "Alumno"} size={52} />
        </div>
        <div className="delivery-student-main">
          <strong>{student.name}</strong>
          <span>
            {[student.specialty, shortCompany(student.company)]
              .filter(Boolean)
              .join(" · ") || "Sin datos"}
          </span>
          {!studentIsActive(student) && (
            <span className="delivery-dual-status">Desistido de Dual</span>
          )}
          <div className={`delivery-status delivery-status-${status}`}>
            <Icon size={17} weight="fill" />
            {meta.label}
          </div>
          {status !== "no_aplica" && (
            <span className="delivery-data-status">
              {delivery?.statistics?.entries?.length === 4
                ? "Jornadas registradas"
                : "Sin horas capturadas"}
            </span>
          )}
        </div>
        <div className="delivery-student-time">
          <span>Registro</span>
          <strong>{formatDateTime(delivery?.registeredAt)}</strong>
          {delivery?.externalReview && (
            <details className="external-delivery-detail">
              <summary>Lectura externa · {delivery.externalReview.method==="pdf-text"?"Texto PDF":"OCR"}</summary>
              <span>{delivery.externalReview.filename}</span>
              {delivery.externalReview.days?.map((day,index)=>
                <span key={index}>{["Mar","Mié","Jue","Vie"][index]}: {day.status||"Sin clasificar"}
                  {day.start&&day.end?" · "+day.start+"–"+day.end:""}
                  {day.activity?" · "+day.activity:""}</span>)}
            </details>
          )}
          {delivery?.source && (
            <small>
              {delivery.source === "camera"
                ? "Cámara"
                : delivery.source === "import"
                  ? "Importado"
                  : "Manual"}
            </small>
          )}
        </div>
        <div className="delivery-row-actions">
          {status !== "no_aplica" && (
            <button className="btn delivery-stats-trigger" type="button"
              title="Capturar o corregir horas y jornadas"
              aria-label={"Horas y jornadas de " + student.name}
              disabled={Boolean(week.closedAt)}
              onClick={() => setManualTarget({studentId:student.id,status})}>
              <ChartBar size={18} />
              <span>Horas y jornadas</span>
            </button>
          )}
          <button
            className="btn"
            type="button"
            aria-label={"Editar " + student.name}
            title="Editar alumno"
            onClick={() => editStudent(student)}
          >
            <PencilSimple size={18} />
            <span className="delivery-edit-label">Editar alumno</span>
          </button>
          <label className="delivery-manual-status">
            <span>Estado manual</span>
            <select
              value={status}
              disabled={Boolean(week.closedAt)}
              onChange={(event) =>
                setManualStatus(student.id, event.target.value)
              }
              aria-label={"Cambiar estado de " + student.name}
            >
              <option value="entregado">Entregado a tiempo</option>
              <option value="entregado_tarde">Entregado a destiempo</option>
              <option value="no_entregado">No entregado</option>
              <option value="no_aplica">No aplica</option>
            </select>
          </label>
        </div>
      </div>
    );
  };

  return (
    <div data-view={view} className={"delivery-app" + (view === "scanner" ? " scanner-active" : "") +
      (isMobileLayout?" delivery-layout-mobile":" delivery-layout-desktop")}>
      <ScanSound tone={scanTone} />
      <header className="delivery-topbar">
        <button className="delivery-brand" type="button"
          onClick={()=>isMobileLayout?setView("home"):onClose()}
          aria-label={isMobileLayout?"Ir al inicio de Registro Dual":"Volver al generador de Bitácora Dual"}>
          <img className="delivery-brand-logo-desktop"
            src={
              location.pathname.includes("/registro-entrega/")
                ? "../Assets/Asset_logo.png"
                : "Assets/Asset_logo.png"
            }
            alt=""
          />
          <img className="delivery-brand-logo-mobile"
            src={
              location.pathname.includes("/registro-entrega/")
                ? "../Assets/registro-dual-icon-192.png"
                : "Assets/registro-dual-icon-192.png"
            }
            alt=""
          />
          <span className="delivery-mobile-app-name">Registro Dual</span>
        </button>
        <div className="delivery-top-actions">
          {started && view !== "scanner" && <ReasonInbox state={state}
            backupPending={backupReminderOpen}
            onBackup={()=>saveBackup(state,true)} onReview={saveReasonReview} onOpenAbsences={()=>setAbsencePanel(true)}
            onNavigate={(section,weekId)=>{if(weekId)setActiveWeekId(weekId);setView(section);}}/>}
          {started&&view!=="scanner"&&<button className="btn delivery-quick-trigger" type="button"
            aria-label="Abrir accesos rápidos" aria-expanded={quickOpen}
            aria-controls="delivery-quick-sidebar" onClick={()=>setQuickOpen(value=>!value)}>
            <List size={20} aria-hidden="true"/>
            <span>Menú</span>
          </button>}
          <button
            className="btn"
            type="button"
            aria-label="Abrir tutorial"
            onClick={() => {
              setTutorialStep(0);
              setTutorialOpen(true);
            }}
          >
            <Info size={18} />
            <span className="delivery-action-label">Tutorial</span>
          </button>
          <label
            className="btn delivery-file-button"
            aria-label="Abrir archivo de registro"
            title="Abrir archivo"
          >
            <UploadSimple size={18} />
            <span className="delivery-action-label">Abrir archivo</span>
            <input
              hidden
              type="file"
              accept=".json,application/json"
              onChange={(event) => {
                importPortable(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
          {started && (
            <button
              className="btn primary"
              type="button"
              aria-label="Guardar archivo de registro"
              title="Guardar archivo"
              onClick={() => saveBackup(state,true)}
            >
              <DownloadSimple size={18} />
              <span className="delivery-action-label">Guardar archivo</span>
            </button>
          )}
        </div>
      </header>
      {!isMobileLayout&&started&&view!=="scanner"&&pendingAbsences.length>0&&<aside className="absence-urgent-banner" role="status"><div><strong>Justificaciones pendientes · Prioridad máxima</strong><p>{pendingAbsences.reduce((n,g)=>n+g.indices.length,0)} jornadas requieren revisión o comprobante.</p></div><button className="btn" type="button" onClick={()=>setAbsencePanel(true)}>Revisar faltas</button></aside>}
      {absencePanel&&view!=="scanner"&&isMobileLayout&&<MobileAbsenceInbox groups={pendingAbsences} onSave={(group,value)=>saveAbsenceReview({...group,...value})} onClose={()=>setAbsencePanel(false)}/>}
      {absencePanel&&view!=="scanner"&&!isMobileLayout&&<div className="absence-review-overlay"><section className="absence-review-panel" role="dialog" aria-modal="true" aria-label="Justificaciones pendientes"><header><h2>Justificaciones pendientes</h2><button type="button" className="btn" onClick={()=>setAbsencePanel(false)}>Cerrar</button></header>{pendingAbsences.length?pendingAbsences.map(group=><AbsenceReview key={group.key} group={group} onSave={value=>saveAbsenceReview({...group,...value})}/>):<p>No quedan justificaciones pendientes.</p>}</section></div>}
      {view==="scanner"&&scanAbsence&&isMobileLayout&&<MobileAbsenceInbox key={scanAbsence.studentId+":"+scanAbsence.weekId} scan groups={scanGroups(scanAbsence).map(g=>({...g,student:scanAbsence.name,week:scanAbsence.weekLabel,studentId:scanAbsence.studentId,weekId:scanAbsence.weekId}))} onSave={(_group,value)=>setScanQueue(current=>current.map(item=>item.studentId===scanAbsence.studentId&&item.weekId===scanAbsence.weekId?{...item,absencePromptedIndices:[...(item.absencePromptedIndices||[]),...value.indices],statistics:reviewAbsenceDays(item.statistics,value.indices,value.review)}:item))} onClose={()=>setScanQueue(current=>current.map(item=>item.studentId===scanAbsence.studentId&&item.weekId===scanAbsence.weekId?{...item,absencePromptDone:true}:item))}/>}
      {view==="scanner"&&scanAbsence&&!isMobileLayout&&<div className="absence-review-overlay"><section className="absence-review-panel" role="dialog" aria-modal="true" aria-label="Revisar faltas del escaneo"><header><h2>Faltas detectadas</h2></header><p>{scanAbsence.name} · {scanAbsence.weekLabel}</p>{scanGroups(scanAbsence).map(group=><AbsenceReview key={group.key+":"+group.indices.join(",")} group={group} onSave={value=>setScanQueue(current=>current.map(item=>item.studentId===scanAbsence.studentId&&item.weekId===scanAbsence.weekId?{...item,absencePromptedIndices:[...(item.absencePromptedIndices||[]),...value.indices],statistics:reviewAbsenceDays(item.statistics,value.indices,value.review)}:item))}/>)}<button type="button" className="btn" onClick={()=>setScanQueue(current=>current.map(item=>item.studentId===scanAbsence.studentId&&item.weekId===scanAbsence.weekId?{...item,absencePromptDone:true}:item))}>Continuar escaneo y revisar pendientes después</button></section></div>}
      {started&&view!=="scanner"&&<RegistryQuickSidebar open={quickOpen}
        onClose={()=>setQuickOpen(false)} current={view}
        canScan={Boolean(state.weeks.length&&activeStudents.length)}
        onNavigate={next=>setView(next)} onScan={openNewestScan}
        onCreateWeek={()=>setView("new-week")}
        onManage={()=>manageStudents(view)} onReport={()=>openReport()}
        onBackup={()=>saveBackup(state,true)} onTutorial={openTutorial}/>}

      <main key={isMobileLayout ? view : "desktop"}
        className={"delivery-shell" +
          (isMobileLayout && ["home","weeks","week","statistics","more","announcements"].includes(view)
            ? " delivery-page-transition" : "")}>
        {isMobileLayout&&started&&view!=="scanner"&&pendingAbsences.length>0&&<aside className="absence-urgent-banner absence-mobile-banner" role="status"><span className="absence-banner-icon"><WarningCircle size={24} weight="fill"/></span><div><strong>{pendingAbsences.reduce((n,g)=>n+g.indices.length,0)} jornadas pendientes</strong><p>Revisión o comprobante de faltas</p></div><button className="btn" type="button" aria-label="Revisar faltas" onClick={()=>setAbsencePanel(true)}>Revisar <ArrowRight size={16}/></button></aside>}
        {backupReminderOpen&&["home","weeks","more"].includes(view)&&<aside
          className="delivery-backup-reminder" role="status" aria-label="Recordatorio de respaldo">
          <div className="delivery-backup-reminder-copy">
            <DownloadSimple size={23} aria-hidden="true"/>
            <div><strong>Recuerda guardar un respaldo</strong>
              <p>Tienes cambios en el registro. Descarga una copia JSON para conservarlos fuera del navegador.</p>
            </div>
          </div>
          <div className="delivery-backup-reminder-actions">
            <button type="button" className="btn primary" onClick={()=>saveBackup(state,true)}>Descargar respaldo</button>
            <button type="button" className="btn" onClick={()=>{
              acknowledgeBackupReminder(window.localStorage,"later");
              setBackupReminderOpen(false);
            }}>Recordar después</button>
          </div>
        </aside>}
        {started && !["home","welcome","scanner","setup"].includes(view) && !["weeks","statistics","more","announcements"].includes(view) && <div className="delivery-backline"><button type="button" className="btn" onClick={()=>setView("home")}><ArrowLeft size={17}/> Inicio</button></div>}
        {view === "welcome" && (
          <section className="delivery-welcome">
            <div className="delivery-welcome-copy">
              <h1>Registro de entrega</h1>
              <p>Control semanal de bitácoras.</p>
            </div>
            <div className="delivery-welcome-cards">
              <button
                className="delivery-entry-card"
                type="button"
                onClick={() => {
                  setTutorialStep(0);
                  setTutorialOpen(true);
                }}
              >
                <div className="delivery-entry-icon">
                  <FileArrowUp size={42} />
                </div>
                <strong>Tutorial</strong>
                <span>Ver cómo funciona</span>
              </button>
              <button
                className="delivery-entry-card primary"
                type="button"
                onClick={startSetup}
              >
                <div className="delivery-entry-icon">
                  <Scan size={42} />
                </div>
                <strong>Ingresar</strong>
                <span>Configurar registro</span>
              </button>
            </div>
          </section>
        )}

        {notice && view !== "scanner" && view !== "welcome" && (
          <div
            className={"delivery-notice " + (notice.kind || "info")}
            role={notice.kind === "error" ? "alert" : "status"}
          >
            <span className="delivery-notice-icon" aria-hidden="true">
              {notice.kind === "error" || notice.kind === "warning" ? (
                <WarningCircle size={20} weight="fill" />
              ) : (
                <Info size={20} weight="fill" />
              )}
            </span>
            <div className="delivery-notice-copy">
              <strong>{notice.title}</strong>
              {notice.description && <span>{notice.description}</span>}
            </div>
            <button type="button" onClick={clearNotice} aria-label="Cerrar aviso">
              Cerrar
            </button>
          </div>
        )}

        {view === "setup" && (
          <section className="delivery-setup">
            {setupIntent==="manage" && <div className="delivery-backline"><button type="button" className="btn" onClick={()=>{setEditingStudentId("");setView(setupReturnView);}}><ArrowLeft size={17}/> {setupReturnView==="week"?"Volver a semana":"Inicio"}</button></div>}
            <div className="delivery-setup-head">
              <div>
                <span className="delivery-kicker">
                  {setupIntent==="onboarding"?"Configuración · "+(setupStep+1)+" de 3":"Administración"}
                </span>
                <h1>
                  {setupStep === 0
                    ? "Escuela"
                    : setupStep === 1
                      ? "Alumnos"
                      : "Semana"}
                </h1>
              </div>
              {setupIntent==="onboarding" && <div className="delivery-setup-progress">
                <i className="active" />
                <i className={setupStep >= 1 ? "active" : ""} />
                <i className={setupStep >= 2 ? "active" : ""} />
              </div>}
            </div>

            {setupStep === 0 && (
              <div className="delivery-setup-card">
                <div className="delivery-form delivery-school-form">
                  <label className="delivery-field">
                    <span>Plantel</span>
                    <select
                      value={contextForm.school}
                      onChange={(event) =>
                        setContextForm(
                          createRegistryContext({
                            ...contextForm,
                            school: event.target.value,
                          }),
                        )
                      }
                    >
                      <option value="">Selecciona un plantel</option>
                      {schools.map((school) => (
                        <option key={school.id} value={school.name}>
                          {school.shortName || school.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="delivery-field">
                    <span>Generación dual</span>
                    <input
                      value={contextForm.generation || ""}
                      onChange={(event) =>
                        setContextForm(
                          createRegistryContext({
                            ...contextForm,
                            generation: event.target.value,
                          }),
                        )
                      }
                      placeholder="Ej. 2025-2028"
                      maxLength={100}
                    />
                  </label>
                </div>
                <div className="delivery-setup-actions">
                  <button
                    className="btn"
                    type="button"
                    onClick={() => setView(started ? "home" : "welcome")}
                  >
                    Cancelar
                  </button>
                  <button
                    className="btn primary"
                    type="button"
                    onClick={() => {
                      if (saveContext()) setSetupStep(1);
                    }}
                  >
                    Continuar
                    <ArrowRight size={17} />
                  </button>
                </div>
              </div>
            )}

            {setupStep === 1 && (
              <div className="delivery-setup-card">
                <div className="delivery-context-banner">
                  <div>
                    <strong>{shortSchool(state.context.school)}</strong>
                    <span>
                      Generación dual: {state.context.generation || "No especificada"}
                    </span>
                  </div>
                  <button
                    className="btn"
                    type="button"
                    onClick={() => setSetupStep(0)}
                  >
                    Cambiar
                  </button>
                </div>

                <label className="delivery-action-tile delivery-import-single">
                  <FileXls size={34} />
                  <strong>Importar lista de alumnos</strong>
                  <input
                    hidden
                    type="file"
                    accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                    onChange={(event) => {
                      importSpreadsheet(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                </label>

                <form
                  className="delivery-form delivery-student-form"
                  onSubmit={addStudent}
                >
                  <label className="delivery-field">
                    <span>Nombre</span>
                    <input
                      value={studentForm.name}
                      onChange={(event) =>
                        setStudentForm({
                          ...studentForm,
                          name: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="delivery-field">
                    <span>Especialidad</span>
                    <select
                      value={studentForm.specialty}
                      onChange={(event) =>
                        setStudentForm({
                          ...studentForm,
                          specialty: event.target.value,
                        })
                      }
                    >
                      <option value="">Selecciona</option>
                      {(registrySchool.specialties || []).map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                    </select>
                  </label>
                  <label className="delivery-field">
                    <span>Empresa</span>
                    <select
                      value={studentForm.company}
                      onChange={(event) =>
                        setStudentForm({
                          ...studentForm,
                          company: event.target.value,
                        })
                      }
                    >
                      <option value="">Selecciona</option>
                      {companies.map((company) => (
                        <option key={company.id} value={company.name}>
                          {company.shortName || company.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="delivery-field"><span>Alias del escáner (uno por línea)</span>
                     <textarea rows={2} value={studentForm.aliasesText||""}
                       placeholder="Otros nombres detectados por el lector"
                       onChange={event=>setStudentForm({...studentForm,aliasesText:event.target.value})}/>
                   </label>
                   <label className="delivery-field"><span>Grupo</span><input value={studentForm.group || ""} maxLength={30} placeholder="A" onChange={event=>setStudentForm({...studentForm,group:event.target.value})}/></label>
                  <label className="delivery-field">
                    <span>Género</span>
                    <select
                      value={studentForm.gender || ""}
                      onChange={(event) => setStudentForm({ ...studentForm, gender: event.target.value })}
                    >
                      <option value="">Sin dato</option>
                      <option value="male">Hombre</option>
                      <option value="female">Mujer</option>
                      <option value="nonbinary">No binario</option>
                      <option value="other">Otro</option>
                      <option value="undisclosed">Prefiero no responder</option>
                    </select>
                  </label>
                  <button className="btn primary delivery-form-submit" type="submit">
                    {editingStudentId ? (
                      <PencilSimple size={17} />
                    ) : (
                      <Plus size={17} />
                    )}
                    {editingStudentId ? "Actualizar" : "Agregar"}
                  </button>
                  {editingStudentId && (
                    <button
                      className="btn delivery-form-submit"
                      type="button"
                      onClick={() => {
                        setEditingStudentId("");
                        setStudentForm({
                          name: "",
                          specialty: "",
                          company: "",
                          group: "",
                          gender: "",
                          usageMode: "unknown",
                        });
                      }}
                    >
                      Cancelar
                    </button>
                  )}
                </form>

                <div className="delivery-roster-head">
                  <strong>{activeStudents.length} activos</strong>
                  <span>
                    {desistedStudents.length
                      ? desistedStudents.length +
                        " desistido" +
                        (desistedStudents.length === 1 ? "" : "s") +
                        " de Dual"
                      : "Sin alumnos desistidos"}
                  </span>
                </div>
                <section className="delivery-roster-export" aria-label="Imprimir lista de alumnos">
                  <div className="delivery-roster-export-heading">
                    <strong>Lista de alumnos en PDF</strong>
                    <span>Ordena y descarga la lista para imprimir.</span>
                  </div>
                  <div className="delivery-roster-export-controls">
                    <label className="delivery-field">
                      <span>Organizar</span>
                      <select value={rosterSort} onChange={event=>setRosterSort(event.target.value)}>
                        {ROSTER_MODES.map(mode=><option value={mode.id} key={mode.id}>{mode.name}</option>)}
                      </select>
                    </label>
                    <label className="delivery-field">
                      <span>Alumnos</span>
                      <select value={rosterIncludeDesisted?"all":"active"}
                        onChange={event=>setRosterIncludeDesisted(event.target.value==="all")}>
                        <option value="active">Solo activos</option>
                        <option value="all">Activos y desistidos</option>
                      </select>
                    </label>
                    <button className="btn primary" type="button"
                      disabled={rosterBusy||!(rosterIncludeDesisted?state.students.length:activeStudents.length)}
                      onClick={downloadRoster}>
                      <FilePdf size={18}/>
                      {rosterBusy?"Generando PDF…":"Descargar lista PDF"}
                    </button>
                  </div>
                </section>
                <div className="delivery-student-list compact">
                  {state.students.map((student) => (
                    <div
                      className={
                        "delivery-base-row" +
                        (studentIsActive(student) ? "" : " is-desisted")
                      }
                      key={student.id}
                    >
                      <Blobatar name={student.name} size={44} />
                      <div>
                        <strong>{student.name}</strong>
                        <span>
                          {[student.specialty, shortCompany(student.company)]
                            .filter(Boolean)
                            .join(" · ") || "Sin datos"}
                        </span>
                        {!studentIsActive(student) && (
                          <span className="delivery-dual-status">
                            Desistido de Dual
                          </span>
                        )}
                      </div>
                      <div className="delivery-base-actions">
                        <button
                          className="btn"
                          type="button"
                          aria-label={"Editar " + student.name}
                          onClick={() => editStudent(student)}
                        >
                          <PencilSimple size={18} />
                        </button>
                        <button
                          className="btn"
                          type="button"
                          aria-label={"Opciones de baja de " + student.name}
                          onClick={() =>
                            setStudentActionId((current) =>
                              current === student.id ? "" : student.id,
                            )
                          }
                        >
                          <Trash size={18} />
                        </button>
                      </div>
                      {studentActionId === student.id && (
                        <div className="delivery-student-actions-panel">
                          <div>
                            <strong>Situación en Educación Dual</strong>
                            <span>
                              Desistir conserva sus entregas históricas. Eliminar
                              definitivamente también borra ese historial.
                            </span>
                          </div>
                          <div className="delivery-student-action-buttons">
                            {studentIsActive(student) ? (
                              <button
                                className="btn"
                                type="button"
                                onClick={() => markStudentAsDesisted(student.id)}
                              >
                                Desistido de Dual
                              </button>
                            ) : (
                              <button
                                className="btn"
                                type="button"
                                onClick={() => reactivateDualStudent(student.id)}
                              >
                                Reactivar
                              </button>
                            )}
                            <button
                              className="btn delivery-danger"
                              type="button"
                              onClick={() => deleteStudent(student.id)}
                            >
                              Eliminar definitivamente
                            </button>
                            <button
                              className="btn"
                              type="button"
                              onClick={() => setStudentActionId("")}
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="delivery-setup-actions">
                  <button
                    className="btn"
                    type="button"
                    onClick={() => setupIntent==="manage" ? setView(setupReturnView) : setSetupStep(0)}
                  >
                    {setupIntent==="manage"?"Volver":"Atrás"}
                  </button>
                  <button
                    className="btn primary"
                    type="button"
                    disabled={setupIntent==="onboarding" && !activeStudents.length}
                    onClick={() => setupIntent==="manage" ? setView(setupReturnView) : setSetupStep(2)}
                  >
                    {setupIntent==="manage"?"Listo":"Continuar"}
                    <ArrowRight size={17} />
                  </button>
                </div>
              </div>
            )}

            {setupStep === 2 && (
              <div className="delivery-setup-card">
                <form
                  className="delivery-form delivery-week-form"
                  onSubmit={(event) => addWeek(event, true)}
                >
                  <label className="delivery-field delivery-field-wide">
                    <span>Nombre de la semana</span>
                    <input
                      value={weekForm.label}
                      onChange={(event) =>
                        setWeekForm({ ...weekForm, label: event.target.value })
                      }
                      placeholder={"Semana " + (state.weeks.length + 1)}
                    />
                  </label>
                  <label className="delivery-field">
                    <span>Fecha inicial</span>
                    <input
                      required
                      type="date"
                      value={weekForm.startDate}
                      onChange={(event) =>
                        setWeekForm({
                          ...weekForm,
                          startDate: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="delivery-field">
                    <span>Fecha y hora límite</span>
                    <input
                      required
                      type="datetime-local"
                      value={weekForm.dueAt}
                      onChange={(event) =>
                        setWeekForm({ ...weekForm, dueAt: event.target.value })
                      }
                    />
                  </label>
                  <p className="delivery-week-capture-tip delivery-field-wide">
                    Puedes registrar horas, faltas y jornadas al crear la semana. Los datos se guardarán como captura manual.
                  </p>
                  <div className="delivery-week-submit-actions delivery-field-wide">
                    <button className="btn" type="submit">Crear y entrar</button>
                    <button className="btn primary" type="submit" data-capture="true">
                      Crear y capturar jornadas
                    </button>
                  </div>
                </form>
                <div className="delivery-setup-actions">
                  <button
                    className="btn"
                    type="button"
                    onClick={() => setSetupStep(1)}
                  >
                    Atrás
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {view === "home" && (
          <>
            {isMobileLayout&&<section className="delivery-mobile-welcome" aria-label="Inicio móvil">
              <h1>{greeting}</h1>
              <p>{(shortSchool(state.context.school)||"Registro Dual").replace(/CBTis No\.\s*/i,"CBTIS ")}</p>
              <button type="button" className="btn primary" disabled={!activeStudents.length}
                onClick={()=>{setActiveWeekId(state.weeks.at(-1)?.id||"");setView("scanner");}}>
                <Scan size={21}/> Escanear bitácora
              </button>
            </section>}
            <section className="delivery-hero compact">
              <span className="delivery-kicker">Registro de entrega</span>
              <h1>{shortSchool(state.context.school) || "Tu registro"}</h1>
              <p>
                Generación dual: {state.context.generation || "No especificada"}
              </p>
              <button type="button" className="btn primary" style={{ marginTop: 18 }} onClick={() => setView("statistics")}>
                <ChartBar size={18} /> Estadísticas
              </button>
            </section>

            {!isMobileLayout&&<div className="delivery-desktop-home-cards">
            <section className="delivery-summary-grid">
              <article className="delivery-summary-card">
                <Users size={28} />
                <span>Alumnos</span>
                <strong>{activeStudents.length}</strong>
                <small>
                  {desistedStudents.length
                    ? desistedStudents.length + " desistido" + (desistedStudents.length === 1 ? "" : "s")
                    : "Activos"}
                </small>
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    setSetupIntent("manage");
                    setSetupReturnView("home");
                    setContextForm(state.context);
                    setSetupStep(1);
                    setView("setup");
                  }}
                >
                  Administrar base
                </button>
              </article>
              <article className="delivery-summary-card">
                <FileArrowUp size={28} />
                <span>Semanas</span>
                <strong>{state.weeks.length}</strong>
                <button
                  className="btn"
                  type="button"
                  onClick={() => setView("new-week")}
                >
                  Nueva semana
                </button>
              </article>
              <article className="delivery-summary-card">
                <Scan size={28} />
                <span>Escaneo</span>
                <strong className="delivery-summary-text">
                  {state.weeks.at(-1)?.label || "Sin semana"}
                </strong>
                <button
                  className="btn primary"
                  type="button"
                  disabled={!activeStudents.length}
                  onClick={() => {
                    const week = state.weeks.at(-1);
                    setActiveWeekId(week?.id||"");
                    setView("scanner");
                  }}
                >
                  Escanear entregas
                </button>
              </article>
              <article className="delivery-summary-card">
                <FilePdf size={28} />
                <span>Reporte</span>
                <strong className="delivery-summary-text">PDF</strong>
                <button
                  className="btn"
                  type="button"
                  disabled={!state.weeks.length&&!state.students.length}
                  onClick={() => openReport()}
                >
                  Crear reporte
                </button>
              </article>
              <article className="delivery-summary-card">
                <Info size={28} />
                <span>Avisos PNG</span>
                <strong>{(state.announcements||[]).length+announcementsNow.deadlines.length+1}</strong>
                <small>Listos para compartir</small>
                <button className="btn" type="button" onClick={()=>setView("announcements")}>
                  Crear avisos PNG
                </button>
              </article>
            </section>
            </div>}
            {isMobileLayout&&<div className="delivery-app-home-cards">
            <section className="delivery-summary-grid delivery-home-metrics" aria-label="Indicadores de inicio">
              <article className="delivery-summary-card">
                <Users size={25} aria-hidden="true"/>
                <span>Alumnos activos</span>
                <strong>{activeStudents.length}</strong>
                {desistedStudents.length>0&&<small>{desistedStudents.length} fuera del programa</small>}
                <button className="btn" type="button" onClick={()=>manageStudents("home")}>
                  Ver alumnos
                </button>
              </article>
              <article className="delivery-summary-card">
                <CalendarDots size={25} aria-hidden="true"/>
                <span>Semanas</span>
                <strong>{state.weeks.length}</strong>
                <button className="btn" type="button" onClick={()=>setView("weeks")}>
                  Ver semanas
                </button>
              </article>
              <article className="delivery-summary-card">
                <ChartBar size={25} aria-hidden="true"/>
                <span>Última semana</span>
                <strong>{latestSummary?
                  latestSummary.registered+"/"+latestSummary.applicable:"—"}</strong>
                <small>{latestWeek?.label||"Crea una semana para empezar"}</small>
                <button className="btn" type="button" disabled={!latestWeek} onClick={()=>{
                  setActiveWeekId(latestWeek.id);setStatusFilter("all");setView("week");
                }}>
                  Abrir entregas
                </button>
              </article>
            </section>
            </div>}

            {attentionNow.ledger.some(p=>p.pending>=2)&&
              <section className="delivery-panel delivery-attention-summary">
                <div><strong>{isMobileLayout?"Pendientes críticos":attentionNow.ledger.filter(p=>p.pending>=2).length+" alumnos con dos o más pendientes"}</strong>
                  <span>{isMobileLayout?attentionNow.ledger.filter(p=>p.pending>=2).length+" alumnos · "+attentionNow.ledger.filter(p=>p.pending>=2).reduce((a,p)=>a+p.pending,0)+" pendientes":attentionNow.ledger.filter(p=>p.pending>=2).reduce((a,p)=>a+p.pending,0)+" entregas vencidas sin registrar"}</span>
                </div>
                <button className="btn" type="button" onClick={()=>setView("statistics")}>Ver seguimiento</button>
              </section>}

            <section className="delivery-panel delivery-home-history">
              <div className="delivery-panel-head">
                <div>
                  <span className="delivery-kicker">Historial</span>
                  <h2>{isMobileLayout?"Actividad reciente":"Semanas"}</h2>
                </div>
                <button
                  className="btn"
                  type="button"
                  onClick={() => setView("weeks")}
                >
                  <ArrowRight size={18} />
                  Ver todas
                </button>
              </div>
              {state.weeks.length ? (
                <div className="delivery-week-list">
                  {(isMobileLayout ? [...state.weeks].slice(-3) : [...state.weeks]).reverse().map((week) => {
                    const summary = weekSummary(week, state.students);
                    return (
                      <button
                        className="delivery-week-row"
                        key={week.id}
                        type="button"
                        onClick={() => {
                          setActiveWeekId(week.id);
                          setStatusFilter("all");
                          setView("week");
                        }}
                      >
                        <div>
                          <strong>{week.label}</strong>
                          <span>
                            {formatPeriod(week.startDate, week.endDate)}
                            {" · Límite: " + formatDateTime(week.dueAt)}
                            {week.closedAt ? " · Cerrada" : ""}
                          </span>
                          <div className="delivery-week-progress">
                            <i style={{ width: summary.percent + "%" }} />
                          </div>
                        </div>
                        <b>
                          {summary.registered}/{summary.applicable}
                        </b>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="delivery-empty-week">
                  <strong>Aún no hay semanas.</strong>
                  <span>Crea la primera para comenzar a registrar.</span>
                </div>
              )}
            </section>


          </>
        )}

        {view === "weeks" && (
          <section className="delivery-panel delivery-weeks-app" aria-label="Listado de semanas">
            <div className="delivery-panel-head">
              <div><h1>Semanas</h1></div>
              <button className="btn primary" type="button" onClick={()=>setView("new-week")}>
                <CalendarDots size={19}/> Nueva semana</button>
            </div>
            <div className="delivery-week-list">
              {[...state.weeks].reverse().map(week=>{
                const summary=weekSummary(week,state.students);
                return <button key={week.id} className="delivery-week-row" type="button"
                  onClick={()=>{setActiveWeekId(week.id);setStatusFilter("all");setView("week");}}>
                  <div><strong>{week.label}</strong><span>{formatPeriod(week.startDate,week.endDate)}
                    {" · Límite: "+formatDateTime(week.dueAt)}</span>
                    <div className="delivery-week-progress"><i style={{width:summary.percent+"%"}}/></div></div>
                  <b>{summary.registered}/{summary.applicable}</b>
                </button>;
              })}
              {!state.weeks.length&&<p className="delivery-empty-week">Aún no hay semanas. Crea la primera para empezar.</p>}
            </div>
          </section>
        )}

        {view === "more"&&<section className="delivery-panel delivery-mobile-more" aria-label="Herramientas del registro">
          <div className="delivery-panel-head">
            <div><span className="delivery-kicker">REGISTRO DUAL</span><h1>Herramientas</h1></div>
          </div>
          <div className="delivery-mobile-more-actions">
            <button className="btn" type="button" onClick={()=>openReport()}><FilePdf size={20}/> Reportes PDF</button>
            <button className="btn" type="button" onClick={()=>setView("announcements")}><Info size={20}/> Avisos PNG</button>
            <button className="btn" type="button" onClick={()=>{setSetupIntent("manage");setSetupReturnView("more");
              setContextForm(state.context);setSetupStep(1);setView("setup");}}><Users size={20}/> Administrar alumnos</button>
            <button className="btn" type="button" onClick={()=>{setTutorialStep(0);setTutorialOpen(true);}}><Info size={20}/> Tutorial</button>
            <button className="btn" type="button" onClick={()=>saveBackup(state,true)}>
              <DownloadSimple size={20}/> Guardar respaldo</button>
            <label className="btn delivery-mobile-import"><UploadSimple size={20}/> Abrir registro JSON
              <input hidden type="file" accept=".json,application/json"
                onChange={event=>{importPortable(event.target.files?.[0]);event.target.value="";}}/>
            </label>
          </div>
          <fieldset className="delivery-layout-selector">
            <legend>Presentación</legend>
            <p>Automática según el tamaño de pantalla; puedes cambiarla manualmente.</p>
            <div role="group" aria-label="Presentación del Registro Dual">
              {[["auto","Automática"],["mobile","Móvil"],["desktop","Escritorio"]].map(([mode,label])=>
                <button type="button" key={mode} className={layoutPreference===mode?"active":""}
                  aria-pressed={layoutPreference===mode} onClick={()=>changeLayout(mode)}>{label}</button>)}
            </div>
          </fieldset>
        </section>}

        {view === "announcements" && <DeliveryAnnouncements state={state}
          onBack={()=>setView("home")}
          onSave={announcements=>commit({...state,announcements})}/>}

        {view === "statistics" && (
          <DeliveryStatistics state={state} mobileView={isMobileLayout} onBack={() => setView("home")}
            onReportStudent={openStudentReport} onReportStatistics={openStatisticsReport} />
        )}

        {view === "new-week" && (
          <section className="delivery-panel delivery-narrow-panel">
            <div className="delivery-panel-head">
              <div>
                <span className="delivery-kicker">Nueva semana</span>
                <h2>Configura el periodo de entrega</h2>
              </div>
              <button
                className="btn"
                type="button"
                onClick={() => setView("home")}
              >
                Volver
              </button>
            </div>
            <form
              className="delivery-form delivery-week-form"
              onSubmit={(event) => addWeek(event, false)}
            >
              <label className="delivery-field delivery-field-wide">
                <span>Nombre de la semana</span>
                <input
                  value={weekForm.label}
                  onChange={(event) =>
                    setWeekForm({ ...weekForm, label: event.target.value })
                  }
                  placeholder={"Semana " + (state.weeks.length + 1)}
                />
              </label>
              <label className="delivery-field">
                <span>Fecha inicial</span>
                <input
                  required
                  type="date"
                  value={weekForm.startDate}
                  onChange={(event) =>
                    setWeekForm({ ...weekForm, startDate: event.target.value })
                  }
                />
              </label>
              <label className="delivery-field">
                <span>Fecha y hora límite</span>
                <input
                  required
                  type="datetime-local"
                  value={weekForm.dueAt}
                  onChange={(event) =>
                    setWeekForm({ ...weekForm, dueAt: event.target.value })
                  }
                />
              </label>
              <p className="delivery-week-capture-tip delivery-field-wide">
                Al crear la semana también puedes capturar o corregir las horas y las faltas de cada alumno. Se registrarán como datos manuales.
              </p>
              <div className="delivery-week-submit-actions delivery-field-wide">
                <button className="btn" type="submit">Crear semana</button>
                <button className="btn primary" type="submit" data-capture="true">
                  Crear y capturar jornadas
                </button>
              </div>
            </form>
          </section>
        )}

        {view === "week" && activeWeek && activeSummary && (
          <>
            <section className="delivery-week-head">
              <button
                className="btn delivery-nav-button"
                type="button"
                aria-label="Volver a semanas"
                title="Semanas"
                onClick={() => setView("home")}
              >
                <ArrowLeft size={18} />
                <span>Semanas</span>
              </button>
              <div>
                {activeWeek.closedAt&&<span className="delivery-kicker">Cerrada</span>}
                <h2>{activeWeek.label}</h2>
                <p>
                  {formatPeriod(activeWeek.startDate, activeWeek.endDate)}
                  {" · Límite: " + formatDateTime(activeWeek.dueAt)}
                </p>
              </div>
              <div className="delivery-week-head-actions">
                <button className="btn delivery-nav-button" type="button"
                  disabled={Boolean(activeWeek.closedAt)} onClick={()=>setExternalOpen(true)}>
                  <FileArrowUp size={18}/><span>Leer externa</span>
                </button>
                <button className="btn delivery-nav-button" type="button"
                  disabled={Boolean(activeWeek.closedAt)}
                  onClick={() => beginWeekCapture(activeWeek)}>
                  <ChartBar size={18}/><span>Capturar jornadas</span>
                </button>
                <button className="btn delivery-nav-button" type="button" onClick={() => setView("statistics")}>
                  <ChartBar size={18} /><span>Estadísticas</span>
                </button>
                <button
                  className="btn delivery-nav-button"
                  type="button"
                  aria-label="Editar fecha límite"
                  title={
                    activeWeek.closedAt
                      ? "Reabre la semana para editar la fecha límite"
                      : "Editar fecha límite"
                  }
                  disabled={Boolean(activeWeek.closedAt)}
                  onClick={startDueAtEdit}
                >
                  <PencilSimple size={18} />
                  <span>Editar límite</span>
                </button>
                <button
                  className="btn delivery-nav-button"
                  type="button"
                  aria-label="Descargar reporte PDF"
                  title="Reporte PDF"
                  onClick={() => openReport(activeWeek.id)}
                >
                  <FilePdf size={18} />
                  <span>PDF</span>
                </button>
                <button
                  className="btn delivery-nav-button"
                  type="button"
                  aria-label="Descargar CSV"
                  title="CSV"
                  onClick={() => exportWeekCsv(state, activeWeek.id)}
                >
                  <DownloadSimple size={18} />
                  <span>CSV</span>
                </button>
                <button
                  className="btn delivery-nav-button"
                  type="button"
                  aria-label={activeWeek.closedAt ? "Reabrir semana" : "Cerrar semana"}
                  title={activeWeek.closedAt ? "Reabrir semana" : "Cerrar semana"}
                  onClick={toggleWeekClosed}
                >
                  {activeWeek.closedAt ? (
                    <CheckCircle size={18} />
                  ) : (
                    <XCircle size={18} />
                  )}
                  <span>{activeWeek.closedAt ? "Reabrir" : "Cerrar"}</span>
                </button>
                <button
                  className="btn primary delivery-nav-button"
                  type="button"
                  aria-label="Escanear entregas"
                  title="Escanear"
                  disabled={!activeStudents.length}
                  onClick={() => setView("scanner")}
                >
                  <Camera size={18} />
                  <span>Escanear</span>
                </button>
              </div>
            </section>

            {dueAtEditing && (
              <section className="delivery-deadline-editor">
                <form onSubmit={saveDueAt}>
                  <label className="delivery-field">
                    <span>Nueva fecha y hora límite</span>
                    <input
                      required
                      autoFocus
                      type="datetime-local"
                      value={dueAtValue}
                      onChange={(event) => setDueAtValue(event.target.value)}
                    />
                  </label>
                  <div className="delivery-deadline-actions">
                    <button
                      className="btn"
                      type="button"
                      onClick={() => {
                        setDueAtEditing(false);
                        setDueAtValue("");
                      }}
                    >
                      Cancelar
                    </button>
                    <button className="btn primary" type="submit">
                      Guardar límite
                    </button>
                  </div>
                </form>
                <p>
                  Las entregas registradas por cámara se vuelven a calcular con
                  la nueva fecha. Los estados corregidos manualmente y
                  <strong> No aplica</strong> se conservan.
                </p>
              </section>
            )}

            <section className="delivery-stat-row">
              {["entregado", "entregado_tarde", "no_entregado", "no_aplica"].map(
                (status) => {
                  const meta = statusMeta[status];
                  return (
                    <button
                      type="button"
                      className={
                        statusFilter === status
                          ? "delivery-stat-card active"
                          : "delivery-stat-card"
                      }
                      key={status}
                      onClick={() =>
                        setStatusFilter((current) =>
                          current === status ? "all" : status,
                        )
                      }
                    >
                      <span>{meta.label}</span>
                      <strong>{activeSummary[status]}</strong>
                    </button>
                  );
                },
              )}
            </section>

            <section className="delivery-completion">
              <div>
                <strong>{activeSummary.percent}% registrado</strong>
                <span>
                  {activeSummary.registered} de {activeSummary.applicable} alumnos que aplican
                  {activeSummary.no_aplica
                    ? " · " + activeSummary.no_aplica + " no aplica"
                    : ""}
                </span>
              </div>
              <div>
                <i style={{ width: activeSummary.percent + "%" }} />
              </div>
            </section>

            <section className="delivery-panel">
              <div className="delivery-list-toolbar">
                <div className="delivery-list-title">
                  <strong>
                    {statusFilter === "all"
                      ? "Alumnos"
                      : statusMeta[statusFilter].label}
                  </strong>
                  {(statusFilter !== "all" ||
                    specialtyFilter !== "all" ||
                    companyFilter !== "all") && (
                    <button
                      className="delivery-clear-filter"
                      type="button"
                      onClick={() => {
                        setStatusFilter("all");
                        setSpecialtyFilter("all");
                        setCompanyFilter("all");
                      }}
                    >
                      Limpiar filtros
                    </button>
                  )}
                </div>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar alumno"
                />
              </div>

              <div className="delivery-roster-controls">
                <label>
                  <span>Entrega</span>
                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                  >
                    <option value="all">Todos</option>
                    <option value="entregado">Entregados a tiempo</option>
                    <option value="entregado_tarde">A destiempo</option>
                    <option value="no_entregado">No entregados</option>
                    <option value="no_aplica">No aplica</option>
                  </select>
                </label>
                <label>
                  <span>Especialidad</span>
                  <select
                    value={specialtyFilter}
                    onChange={(event) => setSpecialtyFilter(event.target.value)}
                  >
                    <option value="all">Todas</option>
                    {specialtyOptions.map((specialty) => (
                      <option key={specialty} value={specialty}>
                        {specialty}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Empresa</span>
                  <select
                    value={companyFilter}
                    onChange={(event) => setCompanyFilter(event.target.value)}
                  >
                    <option value="all">Todas</option>
                    {companyOptions.map((company) => (
                      <option key={company} value={company}>
                        {shortCompany(company)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Agrupar</span>
                  <select
                    value={groupBy}
                    onChange={(event) => setGroupBy(event.target.value)}
                  >
                    <option value="none">Sin agrupar</option>
                    <option value="specialty">Por especialidad</option>
                    <option value="company">Por empresa</option>
                  </select>
                </label>
              </div>

              <div className="delivery-student-list">
                {filteredStudents.length ? (
                  groupedStudents.map((group) => (
                    <section className="delivery-student-group" key={group.key}>
                      {groupBy !== "none" && (
                        <div className="delivery-student-group-head">
                          <strong>{group.label}</strong>
                          <span>{group.students.length}</span>
                        </div>
                      )}
                      <div className="delivery-student-group-list">
                        {group.students.map((student) =>
                          renderStatus(activeWeek, student),
                        )}
                      </div>
                    </section>
                  ))
                ) : (
                  <div className="delivery-empty-week">
                    No hay alumnos con estos filtros.
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        {view === "scanner" && (
          <section className="delivery-scanner-page">
            <div className="delivery-scanner-head">
              <div>
                <span className="delivery-kicker">Escaneo continuo</span>
                <h2>Clasificación automática por semana</h2>
                <p>
                  Escanea en cualquier orden. En iPhone o iPad, toca Activar cámara
                  una vez y después pasa las bitácoras frente al lector.
                </p>
              </div>
              <div className="delivery-scan-counter">
                <strong>{scanQueue.length}</strong>
                <span>
                  {cameraState === "ready"
                    ? "cámara activa"
                    : cameraState === "starting"
                      ? "abriendo cámara"
                      : "detectados"}
                </span>
              </div>
            </div>

            <div className={"delivery-camera-shell camera-" + cameraState}>
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                aria-label="Vista de la cámara para escanear Data Matrix"
              />
              {cameraState !== "ready" && (
                <div className="delivery-camera-permission">
                  <div className="delivery-camera-permission-icon">
                    <Camera size={30} weight="fill" />
                  </div>
                  <strong>
                    {cameraState === "starting"
                      ? "Abriendo cámara…"
                      : cameraState === "error"
                        ? "Cámara detenida"
                        : "Usar cámara trasera"}
                  </strong>
                  <span>
                    Safari debe mostrar la vista de cámara inmediatamente después del permiso.
                  </span>
                  <button
                    className="btn primary"
                    type="button"
                    disabled={cameraState === "starting"}
                    onClick={startCamera}
                  >
                    <Camera size={18} />
                    {cameraState === "error" ? "Reintentar" : "Activar cámara"}
                  </button>
                </div>
              )}
              <div className="delivery-industrial-frame" aria-hidden="true">
                <i className="corner tl" />
                <i className="corner tr" />
                <i className="corner bl" />
                <i className="corner br" />
                <i className="scan-line" />
              </div>
              {scanBox && (
                <div
                  className={
                    "delivery-detection-box " + (scanBox.tone || "ok")
                  }
                  style={{
                    left: scanBox.left + "%",
                    top: scanBox.top + "%",
                    width: scanBox.width + "%",
                    height: scanBox.height + "%",
                  }}
                >
                  <span>
                    {scanBox.tone === "ok"
                      ? "OK"
                      : scanBox.tone === "seen"
                        ? "REPETIDO"
                        : "NO COINCIDE"}
                  </span>
                </div>
              )}
              <div className={"delivery-camera-hud " + (scanTone || "")}>
                {scannerError && (
                  <span className="delivery-camera-error-code">
                    <Bug size={14} />
                    {scannerError.code}
                  </span>
                )}
                <span className="delivery-camera-live">
                  {scanTone === "ok" ? (
                    <CheckCircle size={15} weight="fill" />
                  ) : scanTone === "error" ? (
                    <WarningCircle size={15} weight="fill" />
                  ) : scanTone === "seen" ? (
                    <Info size={15} weight="fill" />
                  ) : (
                    <Scan size={15} />
                  )}
                  {scanTone === "ok"
                    ? "REGISTRADO"
                    : scanTone === "error"
                      ? "NO COINCIDE"
                      : scanTone === "seen"
                        ? "REPETIDO"
                        : "LECTOR ACTIVO"}
                </span>
                <strong>{scanMessage}</strong>
              </div>
            </div>

            {scannerError && (
              <div className="delivery-scanner-error" role="alert">
                <WarningCircle size={22} weight="fill" aria-hidden="true" />
                <div>
                  <div className="delivery-error-heading">
                    <strong>{scannerError.title}</strong>
                    <code>{scannerError.code}</code>
                  </div>
                  <p>{scannerError.message}</p>
                  <details className="delivery-error-details">
                    <summary>Detalles técnicos</summary>
                    {scannerError.technical && (
                      <span className="delivery-error-technical">
                        {scannerError.errorName
                          ? scannerError.errorName + ": "
                          : ""}
                        {scannerError.technical}
                      </span>
                    )}
                    <span>
                      Etapa: {scannerError.stage || "sin identificar"} · Área:{" "}
                      {scannerError.area}
                    </span>
                  </details>
                  <div className="delivery-scanner-error-actions">
                    <button className="btn" type="button" onClick={startCamera}>
                      Reintentar
                    </button>
                    <button
                      className="btn"
                      type="button"
                      onClick={copyScannerDiagnostic}
                    >
                      <CopySimple size={16} />
                      Copiar diagnóstico
                    </button>
                    <label className="btn delivery-file-button">
                      Foto o PDF
                      <input
                        hidden
                        type="file"
                        accept="image/*,.pdf,application/pdf"
                        onChange={(event) => {
                          scanImageFile(event.target.files?.[0]);
                          event.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            <div className="delivery-scan-results">
              {scanQueue
                .slice(-6)
                .reverse()
                .map((item) => (
                  <div key={item.weekId + ":" + item.studentId}>
                    <Blobatar name={item.name} size={38} />
                    <span>
                      {item.name}
                      <small>
                        {item.weekLabel} · {formatPeriod(item.startDate, item.endDate)}
                      </small>
                    </span>
                    <strong>
                      {item.status === "entregado_tarde"
                        ? "A destiempo"
                        : new Date(item.at).toLocaleTimeString("es-MX", {
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })}
                    </strong>
                  </div>
                ))}
            </div>

            <div className="delivery-scanner-actions">
              <button className="btn external-open-btn" type="button"
                onClick={()=>{stopCamera();setExternalOpen(true);}}>
                <FileArrowUp size={18}/> Leer bitácora externa
              </button>
              <button
                className="btn"
                type="button"
                onClick={() => {
                  stopCamera();
                  setView(activeWeek ? "week" : "home");
                }}
              >
                <ArrowLeft size={18} />
                Salir
              </button>
              <label className="btn delivery-file-button">
                <FileArrowUp size={18} />
                Foto
                <input
                  hidden
                  type="file"
                  accept="image/*,.pdf,application/pdf"
                  onChange={(event) => {
                    scanImageFile(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
              </label>
              <button
                className="btn primary"
                type="button"
                onClick={finishScan}
              >
                <CheckCircle size={18} />
                Terminar
              </button>
            </div>
          </section>
        )}
      </main>
      {started && isMobileLayout && !["welcome","setup","scanner","new-week"].includes(view)&&
        <nav className="delivery-bottom-navigation" aria-label="Navegación móvil">
          {[
            ["home","Inicio",House],
            ["weeks","Semanas",CalendarDots],
            ["scanner","Escanear",Scan],
            ["statistics","Datos",ChartBar],
            ["more","Más",DotsThree],
          ].map(([id,label,Icon])=>{
            const current=view===id||(id==="weeks"&&view==="week")||
              (id==="more"&&view==="announcements");
            return <button type="button" key={id} className={current?"active":""}
              aria-current={current?"page":undefined}
              disabled={id==="scanner"&&!activeStudents.length}
              onClick={()=>{if(id==="scanner")setActiveWeekId(state.weeks.at(-1)?.id||"");
                setView(id);}}>
              <Icon size={23} weight={current?"fill":"regular"}/><span>{label}</span>
            </button>;
          })}
        </nav>}

      {fuzzyPrompt && (
        <div
          className="delivery-match-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delivery-match-title"
        >
          <div className="delivery-match-stage">
            <article className="delivery-match-card">
              <div className="delivery-match-mark" aria-hidden="true">
                <WarningCircle size={24} weight="fill" />
              </div>
              <span className="delivery-kicker">Lector Data Matrix</span>
              <h2 id="delivery-match-title">{fuzzyCandidate?"¿Es esta persona?":"Selecciona al alumno"}</h2>
              <p>
                {fuzzySuggestion?.nameOrderInverted
                  ? "Los apellidos aparecen primero. Confirma la persona antes de registrar."
                  : "Revisa el nombre detectado. Puedes seleccionar al alumno correcto y guardar un alias."}
              </p>

              <div className="delivery-match-read">
                <span>Nombre leído</span>
                <strong>
                  {fuzzyPrompt.payload?.name || "Nombre no disponible"}
                </strong>
              </div>

              {fuzzyCandidate && <div className="delivery-match-candidate">
                <Blobatar name={fuzzyCandidate.name || "Alumno"} size={58} />
                <div>
                  <span>
                    Alumno seleccionado · {fuzzyPrompt.suggestions.length ? (fuzzyPrompt.index+1)+" de "+fuzzyPrompt.suggestions.length : "manual"}
                  </span>
                  <strong>{fuzzyCandidate.name}</strong>
                  <small>
                    {[
                      fuzzyCandidate.specialty,
                      shortCompany(fuzzyCandidate.company),
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Sin datos"}
                  </small>
                </div>
                <b>
                  {fuzzySuggestion?.nameOrderInverted
                    ? "Orden invertido"
                    : fuzzySuggestion?Math.round((fuzzySuggestion.similarity||0)*100)+"%":"Manual"}
                </b>
              </div>}
              <label className="delivery-field"><span>Seleccionar alumno del padrón</span>
                <select aria-label="Seleccionar alumno detectado" value={fuzzyPrompt.manualStudentId||""}
                  onChange={event=>{
                    const next={...fuzzyPrompt,manualStudentId:event.target.value};
                    fuzzyPromptRef.current=next;setFuzzyPrompt(next);
                  }}>
                  <option value="">Usar sugerencia{!fuzzySuggestion?" (selecciona alumno)":""}</option>
                  {activeStudents.map(student=><option key={student.id} value={student.id}>{student.name}</option>)}
                </select>
              </label>
              <label className="delivery-match-alias">
                <input type="checkbox" checked={rememberScannedAlias}
                  onChange={event=>setRememberScannedAlias(event.target.checked)}/>
                Guardar el nombre leído como alias permanente
              </label>
              <div className="delivery-match-actions">
                <button className="btn" type="button" onClick={rejectFuzzyStudent}>
                  {fuzzyPrompt.index < fuzzyPrompt.suggestions.length - 1
                    ? "No, siguiente"
                    : "Cancelar"}
                </button>
                <button
                  className="btn primary"
                  type="button"
                  onClick={confirmFuzzyStudent}
                  disabled={!fuzzyCandidate}
                >
                  <CheckCircle size={18} />
                  Sí, registrar
                </button>
              </div>
            </article>
          </div>
        </div>
      )}

      {missingWeekScan && <div className="delivery-match-overlay" role="dialog" aria-modal="true"
        aria-labelledby="scan-new-week-title">
        <div className="delivery-match-stage"><article className="delivery-match-card">
          <span className="delivery-kicker">Registro Dual · Semana nueva</span>
          <h2 id="scan-new-week-title">¿Quieres crear esta semana?</h2>
          <p>El código indica del {missingWeekScan.payload.startDate} al {missingWeekScan.payload.endDate}.
            El periodo todavía no existe en Registro Dual.</p>
          <label className="delivery-field"><span>Nombre de la semana</span>
            <input aria-label="Nombre de la nueva semana" value={missingWeekLabel}
              onChange={event=>setMissingWeekLabel(event.target.value)}/></label>
          <label className="delivery-field"><span>Fecha límite de entrega (opcional)</span>
            <input aria-label="Fecha límite de la nueva semana" type="datetime-local"
              value={missingWeekDueAt} onChange={event=>setMissingWeekDueAt(event.target.value)}/></label>
          <div className="delivery-match-actions">
            <button type="button" className="btn" onClick={()=>setMissingWeekScan(null)}>Cancelar</button>
            <button type="button" className="btn primary" onClick={createWeekFromScan}>Crear semana y registrar</button>
          </div>
        </article></div>
      </div>}
      {externalOpen && <ExternalBitacoraDialog
         students={state.students.filter(student=>studentIsActive(student))}
         weeks={state.weeks}
         school={state.context?.school||state.context?.schoolName||""}
         loadPdfJs={ensurePdfJs}
         onClose={()=>setExternalOpen(false)}
         
          learningExamples={state.ocrLearning?.examples||[]}
       />}
       {manualTarget && activeWeek && state.students.some(student=>student.id===manualTarget.studentId) && (
        <ManualDeliveryDialog
          key={activeWeek.id+":"+manualTarget.studentId}
          week={activeWeek}
          student={state.students.find(student=>student.id===manualTarget.studentId)}
          school={state.context?.school||state.context?.schoolName||""}
          previous={activeWeek.deliveries?.[manualTarget.studentId]}
          initialStatus={manualTarget.status}
          batchProgress={weekCaptureQueue.length ? {
            position: weekCaptureTotal - weekCaptureQueue.length + 1,
            total: weekCaptureTotal,
            remaining:weekCaptureQueue.length
          } : null}
          onSkip={weekCaptureQueue.length ? advanceWeekCapture : undefined}
          onCancel={endWeekCapture}
          onSave={commitManualEntry}
        />
      )}
      {importPreview && (
        <div className="delivery-manual-overlay" role="presentation">
          <section className="delivery-manual-card" role="dialog" aria-modal="true" aria-label="Revisar importación">
            <div className="delivery-manual-heading"><div><span className="delivery-kicker">Importación</span><h2>Revisar lista</h2></div></div>
            <div className="delivery-import-summary"><strong>{importPreview.parsed.students.length} alumnos encontrados</strong>
              <span>{importPreview.result.added} nuevos · {importPreview.result.updated} actualizados · {importPreview.parsed.warnings.length} filas omitidas</span>
            </div>
            <div className="delivery-import-preview">
              {importPreview.parsed.students.slice(0,8).map((item,i)=><div key={i}><strong>{item.name}</strong><span>{[item.group,item.specialty,item.company].filter(Boolean).join(" · ")}</span></div>)}
            </div>
            {importPreview.parsed.warnings.length>0 && <p className="ds-error">{importPreview.parsed.warnings.length} filas se omitirán por duplicados o datos incompletos.</p>}
            <div className="delivery-manual-actions"><button className="btn" type="button" onClick={()=>setImportPreview(null)}>Cancelar</button><button className="btn primary" type="button" onClick={confirmSpreadsheetImport}>Importar alumnos</button></div>
          </section>
        </div>
      )}
      {reportOpen && (
        <div
          className="delivery-report-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Generar reporte de entregas"
        >
          <div className="delivery-report-stage">
            <article className="delivery-report-card">
              <div className="delivery-report-head">
                <div>
                  <span className="delivery-kicker">Documento institucional</span>
                  <h2>Reporte de entregas</h2>
                  <p>
                    {shortSchool(state.context.school)} · Generación dual:{" "}
                    {state.context.generation || "No especificada"}
                  </p>
                </div>
                <FilePdf size={34} />
              </div>

              <div className="delivery-report-options">
                <button
                  className={
                    reportMode === "simple"
                      ? "delivery-report-option active"
                      : "delivery-report-option"
                  }
                  type="button"
                  onClick={() => setReportMode("simple")}
                >
                  <strong>Listado simplificado</strong>
                  <span>
                    Una semana, con alumnos, Blobatar, estado y fecha de registro.
                  </span>
                </button>
                <button
                  className={
                    reportMode === "weekly"
                      ? "delivery-report-option active"
                      : "delivery-report-option"
                  }
                  type="button"
                  onClick={() => setReportMode("weekly")}
                >
                  <strong>Semana por semana</strong>
                  <span>
                    Historial completo con resumen y listado de cada periodo.
                  </span>
                </button>
                <button
                  className={
                    reportMode === "global"
                      ? "delivery-report-option active"
                      : "delivery-report-option"
                  }
                  type="button"
                  onClick={() => setReportMode("global")}
                >
                  <strong>Global de todas</strong>
                  <span>
                    Tabla general por alumno y semana, con mini Blobatar y estado de cada entrega.
                  </span>
                </button>
              </div>

              <div className="delivery-report-options delivery-report-extra-options">
                <button type="button" className={reportMode==="individual"?"delivery-report-option active":"delivery-report-option"}
                  onClick={()=>setReportMode("individual")}>
                  <strong>Expediente individual</strong><span>Historial vertical, cumplimiento y semanas reales.</span>
                </button>
                <button type="button" className={reportMode==="roster"?"delivery-report-option active":"delivery-report-option"}
                  onClick={()=>setReportMode("roster")}>
                  <strong>Lista de alumnos</strong><span>Por nombre, especialidad o empresa.</span>
                </button>
                <button type="button" className={reportMode==="statistics"?"delivery-report-option active":"delivery-report-option"}
                  onClick={()=>setReportMode("statistics")}>
                  <strong>Estadísticas</strong><span>Informe general con interpretaciones.</span>
                </button>
              </div>
              {reportMode==="individual"&&<div className="delivery-report-person-picker">
                <label className="delivery-field">Buscar alumno
                  <input type="search" value={reportStudentSearch}
                    onChange={e=>setReportStudentSearch(e.target.value)} placeholder="Nombre"/>
                </label>
                <label className="delivery-field">Alumno
                  <select value={reportStudentId} onChange={e=>setReportStudentId(e.target.value)}>
                    <option value="">Seleccionar alumno…</option>
                    {[...state.students].filter(p=>p.name.toLocaleLowerCase("es-MX")
                      .includes(reportStudentSearch.trim().toLocaleLowerCase("es-MX")))
                      .sort((a,b)=>a.name.localeCompare(b.name,"es")).map(student=>
                        <option key={student.id} value={student.id}>{student.name}</option>)}
                    {reportStudentId&&!state.students.some(p=>p.id===reportStudentId&&p.name.toLocaleLowerCase("es-MX")
                      .includes(reportStudentSearch.trim().toLocaleLowerCase("es-MX"))) &&
                       state.students.filter(p=>p.id===reportStudentId).map(p=>
                         <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </label>
              </div>}
              {reportMode==="roster"&&<div className="delivery-report-person-picker">
                <label className="delivery-field">Organizar
                  <select value={rosterSort} onChange={e=>setRosterSort(e.target.value)}>
                    {ROSTER_MODES.map(mode=><option key={mode.id} value={mode.id}>{mode.name}</option>)}
                  </select>
                </label>
                <label className="delivery-field">Alumnos
                  <select value={rosterIncludeDesisted?"all":"active"}
                    onChange={e=>setRosterIncludeDesisted(e.target.value==="all")}>
                    <option value="active">Solo activos</option><option value="all">Activos y desistidos</option>
                  </select>
                </label>
              </div>}
              {reportMode==="statistics"&&<label className="delivery-field delivery-report-week">Periodo
                <select value={reportStatsPeriod} onChange={e=>setReportStatsPeriod(e.target.value)}>
                  <option value="all">General</option><option value="weekly">Semana más reciente</option>
                  <option value="monthly">Mes más reciente</option>
                </select>
              </label>}
              {reportMode === "simple" && (
                <label className="delivery-field delivery-report-week">
                  <span>Semana del reporte</span>
                  <select
                    value={reportWeekId}
                    onChange={(event) => setReportWeekId(event.target.value)}
                  >
                    {[...state.weeks].reverse().map((week) => (
                      <option key={week.id} value={week.id}>
                        {week.label} · {formatPeriod(week.startDate, week.endDate)}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="delivery-report-preview">
                <div>
                  <strong>Incluye</strong>
                  <span>
                    {reportMode==="individual"?"Expediente vertical del alumno con resumen e historial de cada semana."
                      : reportMode==="roster"?"Alumnos agrupados con sus Blobs y datos académicos."
                      : reportMode==="statistics"?"Informe estadístico con indicadores e interpretaciones."
                      : reportMode==="global"
                        ? "Plantel, generación y matriz alumno × semana con Blobatar."
                        : "Plantel, generación, periodo, resumen de estados y origen del registro."}
                  </span>
                </div>
                <span>{state.students.length} alumnos</span>
              </div>

              <div className="delivery-report-actions">
                <button
                  className="btn"
                  type="button"
                  disabled={reportBusy}
                  onClick={() => setReportOpen(false)}
                >
                  Cancelar
                </button>
                <button
                  className="btn primary"
                  type="button"
                  disabled={reportBusy || (["simple","weekly","global","statistics"].includes(reportMode)&&!state.weeks.length)||
                    (reportMode==="individual"&&!reportStudentId)||
                    (reportMode==="roster"&&!state.students.length)}
                  onClick={downloadReport}
                >
                  <DownloadSimple size={18} />
                  {reportBusy ? "Generando…" : "Descargar PDF"}
                </button>
              </div>
            </article>
          </div>
        </div>
      )}

      {tutorialOpen && (
        <div
          className="delivery-tutorial-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Tutorial del registro de entrega"
        >
          <section className="delivery-tutorial-stage">
            <article className="delivery-tutorial-card">
              <div className="delivery-tutorial-top">
                <span>
                  Tutorial · {tutorialStep + 1} de {tutorialSteps.length}
                </span>
                <div className="delivery-tutorial-dots">
                  {tutorialSteps.map((_, index) => (
                    <i
                      key={index}
                      className={index <= tutorialStep ? "active" : ""}
                    />
                  ))}
                </div>
              </div>

              <div
                className={
                  "delivery-tutorial-demo " +
                  tutorialSteps[tutorialStep].visual
                }
              >
                {tutorialSteps[tutorialStep].visual === "school" && (
                  <>
                    <Users size={38} />
                    <div><strong>Plantel</strong></div>
                  </>
                )}
                {tutorialSteps[tutorialStep].visual === "students" && (
                  <>
                    <Users size={38} />
                    <div>
                      <strong>Nombre</strong>
                      <span>Especialidad · Empresa</span>
                    </div>
                  </>
                )}
                {tutorialSteps[tutorialStep].visual === "week" && (
                  <>
                    <Clock size={38} />
                    <div>
                      <strong>Semana</strong>
                      <span>Fecha y hora límite</span>
                    </div>
                  </>
                )}
                {tutorialSteps[tutorialStep].visual === "scan" && (
                  <>
                    <Scan size={42} />
                    <div className="delivery-tutorial-scanbox">DATA MATRIX</div>
                    <strong>LECTURA OK</strong>
                  </>
                )}
              </div>

              <h2>{tutorialSteps[tutorialStep].title}</h2>
              <p>{tutorialSteps[tutorialStep].text}</p>

              <div className="delivery-tutorial-actions">
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    if (tutorialStep === 0) setTutorialOpen(false);
                    else setTutorialStep((step) => step - 1);
                  }}
                >
                  <ArrowLeft size={17} />
                  {tutorialStep === 0 ? "Cerrar" : "Atrás"}
                </button>
                <button
                  className="btn primary"
                  type="button"
                  onClick={() => {
                    if (tutorialStep < tutorialSteps.length - 1) {
                      setTutorialStep((step) => step + 1);
                      return;
                    }
                    commit({
                      ...state,
                      settings: { ...state.settings, tutorialDone: true },
                    });
                    setTutorialOpen(false);
                    if (!started) startSetup();
                  }}
                >
                  {tutorialStep === tutorialSteps.length - 1
                    ? started
                      ? "Cerrar"
                      : "Ingresar"
                    : "Siguiente"}
                  <ArrowRight size={17} />
                </button>
              </div>
            </article>
          </section>
        </div>
      )}
    </div>
  );
}
