/* =========================================================
   RDC · Datos: viajes, gastos, ajustes y fotos
   - JSON en localStorage (+ copia de seguridad en IndexedDB)
   - Fotos de comprobantes en IndexedDB
   - Pide almacenamiento persistente al navegador (PWA)
   ========================================================= */
(function (global) {
  "use strict";

  const KEY = "ruv.data.v1";
  const C = global.RUVCalc;

  const CATEGORIAS = [
    { id: "transporte", label: "Transporte", color: "#2B6CB0", icon: "bus" },
    { id: "alojamiento", label: "Alojamiento", color: "#6B5BB5", icon: "bed" },
    { id: "alimentacion", label: "Alimentación", color: "#B7791F", icon: "food" },
    { id: "combustible", label: "Combustible", color: "#C0503A", icon: "fuel" },
    { id: "peajes", label: "Peajes", color: "#2A8A9E", icon: "road" },
    { id: "viaticos", label: "Viáticos", color: "#2F855A", icon: "wallet" },
    { id: "materiales", label: "Materiales", color: "#A3456F", icon: "box" },
    { id: "comunicaciones", label: "Comunicación", color: "#2C7A7B", icon: "phone" },
    { id: "otros", label: "Otros", color: "#6B7686", icon: "dots" }
  ];

  const PAGOS = ["Efectivo", "Tarjeta", "Transferencia", "QR"];

  const TRIP_COLORS = [
    { id: "blue", hex: "#1D4E89" },
    { id: "green", hex: "#2F855A" },
    { id: "amber", hex: "#B7791F" },
    { id: "red", hex: "#C0503A" },
    { id: "cyan", hex: "#2A8A9E" },
    { id: "violet", hex: "#6B5BB5" },
    { id: "pink", hex: "#556273" }
  ];

  const state = {
    version: 1,
    trips: [],
    expenses: [],
    settings: { responsable: "", cargo: "", organizacion: "Nativa", tema: "claro" }
  };

  const listeners = new Set();

  /* ---------- utilidades ---------- */
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function toISO(d) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function todayISO() {
    return toISO(new Date());
  }

  function parseISO(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3]);
  }

  function addDays(iso, n) {
    const d = parseISO(iso);
    d.setDate(d.getDate() + n);
    return toISO(d);
  }

  function daysBetween(a, b) {
    const da = parseISO(a);
    const db = parseISO(b);
    if (!da || !db) return 0;
    return Math.round((db - da) / 86400000);
  }

  function catById(id) {
    return CATEGORIAS.find((c) => c.id === id) || CATEGORIAS[CATEGORIAS.length - 1];
  }

  function tripColor(id) {
    const c = TRIP_COLORS.find((x) => x.id === id);
    return c ? c.hex : TRIP_COLORS[0].hex;
  }

  /* ---------- persistencia ---------- */
  function applyData(data) {
    if (!data || typeof data !== "object") return false;
    state.trips = Array.isArray(data.trips) ? data.trips : [];
    state.expenses = Array.isArray(data.expenses) ? data.expenses : [];
    state.settings = Object.assign({ responsable: "", cargo: "", organizacion: "Nativa", tema: "claro" }, data.settings || {});
    return true;
  }

  function serialize() {
    return JSON.stringify({
      version: state.version,
      trips: state.trips,
      expenses: state.expenses,
      settings: state.settings
    });
  }

  async function load() {
    let raw = null;
    try {
      raw = localStorage.getItem(KEY);
    } catch (e) {
      raw = null;
    }

    // Si localStorage se perdió, recuperar la copia de IndexedDB
    if (!raw) {
      try {
        raw = await kv.get(KEY);
      } catch (e) {
        raw = null;
      }
    }

    if (raw) {
      try {
        applyData(JSON.parse(raw));
      } catch (e) {
        console.error("Datos corruptos", e);
      }
    }
  }

  let mirrorTimer = null;
  function save() {
    const json = serialize();
    try {
      localStorage.setItem(KEY, json);
    } catch (e) {
      console.error("No se pudo guardar", e);
    }
    clearTimeout(mirrorTimer);
    mirrorTimer = setTimeout(() => {
      kv.set(KEY, json).catch(() => {});
    }, 400);
    listeners.forEach((fn) => {
      try {
        fn();
      } catch (e) {
        console.error(e);
      }
    });
  }

  function onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  /* ---------- IndexedDB: fotos + copia de datos ---------- */
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      if (!global.indexedDB) return reject(new Error("IndexedDB no disponible"));
      const req = indexedDB.open("ruv-fotos", 2);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains("fotos")) d.createObjectStore("fotos");
        if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv");
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    dbp.catch(() => {
      dbp = null;
    });
    return dbp;
  }

  async function storeOp(store, mode, fn) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const tx = d.transaction(store, mode);
      const st = tx.objectStore(store);
      const req = fn(st);
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  const photoOp = (mode, fn) => storeOp("fotos", mode, fn);

  const kv = {
    get: (k) => storeOp("kv", "readonly", (st) => st.get(k)),
    set: (k, v) => storeOp("kv", "readwrite", (st) => st.put(v, k))
  };

  /* ---------- almacenamiento persistente ---------- */
  async function requestPersist() {
    try {
      if (navigator.storage && navigator.storage.persist) {
        if (await navigator.storage.persisted()) return true;
        return await navigator.storage.persist();
      }
    } catch (e) {
      /* ignore */
    }
    return false;
  }

  async function storageInfo() {
    const out = { persisted: null, usage: null, quota: null };
    try {
      if (navigator.storage && navigator.storage.persisted) out.persisted = await navigator.storage.persisted();
      if (navigator.storage && navigator.storage.estimate) {
        const e = await navigator.storage.estimate();
        out.usage = e.usage;
        out.quota = e.quota;
      }
    } catch (e) {
      /* ignore */
    }
    return out;
  }

  const photos = {
    get: (id) => photoOp("readonly", (st) => st.get(id)).catch(() => null),
    set: (id, dataUrl) => photoOp("readwrite", (st) => st.put(dataUrl, id)),
    del: (id) => photoOp("readwrite", (st) => st.delete(id)).catch(() => {}),
    clear: () => photoOp("readwrite", (st) => st.clear()).catch(() => {}),
    all: async () => {
      const d = await db();
      return new Promise((resolve, reject) => {
        const out = {};
        const tx = d.transaction("fotos", "readonly");
        const req = tx.objectStore("fotos").openCursor();
        req.onsuccess = () => {
          const cur = req.result;
          if (cur) {
            out[cur.key] = cur.value;
            cur.continue();
          }
        };
        tx.oncomplete = () => resolve(out);
        tx.onerror = () => reject(tx.error);
      });
    }
  };

  /* ---------- viajes ---------- */
  function getTrip(id) {
    return state.trips.find((t) => t.id === id) || null;
  }

  function upsertTrip(data) {
    const now = Date.now();
    if (data.id) {
      const t = getTrip(data.id);
      if (t) {
        Object.assign(t, data, { actualizado: now });
        save();
        return t;
      }
    }
    const t = Object.assign(
      {
        id: uid(),
        nombre: "",
        destino: "",
        motivo: "",
        responsable: state.settings.responsable || "",
        inicio: todayISO(),
        fin: todayISO(),
        anticipo: 0,
        color: "blue",
        estado: "activo",
        notas: "",
        creado: now
      },
      data,
      { id: data.id || uid(), actualizado: now }
    );
    state.trips.push(t);
    save();
    return t;
  }

  async function deleteTrip(id) {
    const ex = state.expenses.filter((e) => e.viajeId === id);
    state.trips = state.trips.filter((t) => t.id !== id);
    state.expenses = state.expenses.filter((e) => e.viajeId !== id);
    save();
    for (const e of ex) await photos.del(e.id);
  }

  function tripExpenses(id) {
    return state.expenses
      .filter((e) => e.viajeId === id)
      .sort((a, b) => (a.fecha === b.fecha ? (a.creado || 0) - (b.creado || 0) : a.fecha < b.fecha ? -1 : 1));
  }

  /* ---------- gastos ---------- */
  function getExpense(id) {
    return state.expenses.find((e) => e.id === id) || null;
  }

  function computeExpense(e) {
    const r = C.calcular(e.tipo, !!e.bien, e.liquido);
    return {
      mn: C.round2(r.mn) || 0,
      it: C.round2(r.it) || 0,
      iue: C.round2(r.iue) || 0,
      rciva: C.round2(r.rciva) || 0,
      total: C.round2(r.total) || 0,
      liq: C.round2(r.liq) || 0
    };
  }

  function upsertExpense(data) {
    const now = Date.now();
    const calc = computeExpense(data);
    if (data.id) {
      const e = getExpense(data.id);
      if (e) {
        Object.assign(e, data, { calc, actualizado: now });
        save();
        return e;
      }
    }
    const e = Object.assign(
      {
        viajeId: null,
        fecha: todayISO(),
        categoria: "otros",
        tipo: "Factura",
        bien: false,
        liquido: 0,
        proveedor: "",
        nit: "",
        nroDoc: "",
        concepto: "",
        pago: "Efectivo",
        tieneFoto: false,
        creado: now
      },
      data,
      { id: data.id || uid(), calc, actualizado: now }
    );
    state.expenses.push(e);
    save();
    return e;
  }

  async function deleteExpense(id) {
    state.expenses = state.expenses.filter((e) => e.id !== id);
    save();
    await photos.del(id);
  }

  /* ---------- agregados ---------- */
  function sumExpenses(list) {
    const s = { n: list.length, liq: 0, mn: 0, it: 0, iue: 0, rciva: 0, total: 0 };
    list.forEach((e) => {
      const c = e.calc || computeExpense(e);
      s.liq += c.liq;
      s.mn += c.mn;
      s.it += c.it;
      s.iue += c.iue;
      s.rciva += c.rciva;
      s.total += c.total;
    });
    Object.keys(s).forEach((k) => {
      if (k !== "n") s[k] = C.round2(s[k]);
    });
    return s;
  }

  function groupBy(list, keyFn) {
    const map = new Map();
    list.forEach((e) => {
      const k = keyFn(e);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(e);
    });
    return map;
  }

  function tripSummary(trip) {
    const ex = tripExpenses(trip.id);
    const s = sumExpenses(ex);
    const anticipo = Number(trip.anticipo) || 0;
    const saldo = C.round2(anticipo - s.liq);
    const totalDias = Math.max(1, daysBetween(trip.inicio, trip.fin) + 1);
    const hoy = todayISO();
    let diaActual;
    if (hoy < trip.inicio) diaActual = 0;
    else if (hoy > trip.fin) diaActual = totalDias;
    else diaActual = daysBetween(trip.inicio, hoy) + 1;

    const fechasConGasto = new Set(ex.map((e) => e.fecha));
    const diasSinGasto = [];
    const limite = hoy < trip.fin ? hoy : trip.fin;
    for (let d = trip.inicio; d <= limite; d = addDays(d, 1)) {
      if (!fechasConGasto.has(d)) diasSinGasto.push(d);
      if (diasSinGasto.length > 400) break;
    }

    const last = ex.reduce((m, e) => Math.max(m, e.creado || 0), 0);

    return {
      expenses: ex,
      sum: s,
      anticipo,
      saldo,
      totalDias,
      diaActual,
      fechasConGasto,
      diasSinGasto,
      ultimo: last || null,
      issues: tripIssues(trip, ex, { saldo, diasSinGasto, anticipo })
    };
  }

  /** Problemas por gasto (para que no se olvide nada) */
  function expenseIssues(e) {
    const out = [];
    if (!e.tieneFoto) out.push({ code: "foto", text: "Sin foto del comprobante" });
    if (e.tipo === "Factura" && !String(e.nroDoc || "").trim()) out.push({ code: "nro", text: "Falta N° de factura" });
    if (e.tipo === "Factura" && !String(e.nit || "").trim()) out.push({ code: "nit", text: "Falta NIT del proveedor" });
    if (e.tipo === "Recibo" && !String(e.nit || "").trim()) out.push({ code: "nit", text: "Falta NIT / CI del beneficiario" });
    if (["Recibo", "Planilla", "DJ", "Viatico"].includes(e.tipo) && !String(e.proveedor || "").trim())
      out.push({ code: "prov", text: "Falta nombre del beneficiario" });
    if (!String(e.concepto || "").trim()) out.push({ code: "concepto", text: "Falta concepto / detalle" });
    return out;
  }

  function tripIssues(trip, ex, ctx) {
    const out = [];
    const hoy = todayISO();
    if (ctx.diasSinGasto.length) {
      out.push({
        level: "warn",
        code: "dias",
        text:
          ctx.diasSinGasto.length === 1
            ? "1 día del viaje sin gastos registrados"
            : `${ctx.diasSinGasto.length} días del viaje sin gastos registrados`,
        dates: ctx.diasSinGasto
      });
    }
    const sinFoto = ex.filter((e) => !e.tieneFoto).length;
    if (sinFoto) out.push({ level: "info", code: "foto", text: `${sinFoto} ${sinFoto === 1 ? "gasto" : "gastos"} sin foto del comprobante` });

    const incompletos = ex.filter((e) => expenseIssues(e).some((i) => i.code !== "foto")).length;
    if (incompletos)
      out.push({ level: "warn", code: "datos", text: `${incompletos} ${incompletos === 1 ? "gasto" : "gastos"} con datos incompletos` });

    if (!ctx.anticipo) out.push({ level: "info", code: "anticipo", text: "No registraste el anticipo recibido" });
    if (ctx.anticipo && ctx.saldo < 0)
      out.push({ level: "error", code: "saldo", text: `Excediste el anticipo en Bs ${C.money(Math.abs(ctx.saldo))} (a reembolsar)` });
    if (trip.estado !== "cerrado" && trip.fin < hoy)
      out.push({ level: "warn", code: "cerrar", text: "El viaje ya terminó: revisa y ciérralo para rendir" });
    return out;
  }

  function currentTrip() {
    const hoy = todayISO();
    const activos = state.trips.filter((t) => t.estado !== "cerrado");
    const enCurso = activos.filter((t) => t.inicio <= hoy && t.fin >= hoy).sort((a, b) => (a.inicio < b.inicio ? 1 : -1));
    if (enCurso.length) return enCurso[0];
    const pasados = activos.filter((t) => t.fin < hoy).sort((a, b) => (a.fin < b.fin ? 1 : -1));
    const futuros = activos.filter((t) => t.inicio > hoy).sort((a, b) => (a.inicio < b.inicio ? -1 : 1));
    return pasados[0] || futuros[0] || null;
  }

  /* ---------- respaldo ---------- */
  async function exportBackup() {
    let fotos = {};
    try {
      fotos = await photos.all();
    } catch (e) {
      fotos = {};
    }
    return JSON.stringify(
      {
        app: "RDC",
        version: state.version,
        exportado: new Date().toISOString(),
        trips: state.trips,
        expenses: state.expenses,
        settings: state.settings,
        fotos
      },
      null,
      0
    );
  }

  async function importBackup(text) {
    const data = JSON.parse(text);
    if (!data || !Array.isArray(data.trips) || !Array.isArray(data.expenses)) {
      throw new Error("El archivo no es un respaldo válido de RDC");
    }
    await photos.clear();
    applyData(data);
    if (data.fotos && typeof data.fotos === "object") {
      for (const [id, url] of Object.entries(data.fotos)) {
        if (typeof url === "string" && url.startsWith("data:image")) await photos.set(id, url);
      }
    }
    save();
  }

  async function clearAll() {
    state.trips = [];
    state.expenses = [];
    save();
    await photos.clear();
  }

  function updateSettings(patch) {
    Object.assign(state.settings, patch);
    save();
  }

  global.RUVStore = {
    state,
    CATEGORIAS,
    PAGOS,
    TRIP_COLORS,
    load,
    save,
    onChange,
    uid,
    todayISO,
    toISO,
    parseISO,
    addDays,
    daysBetween,
    catById,
    tripColor,
    getTrip,
    upsertTrip,
    deleteTrip,
    tripExpenses,
    getExpense,
    upsertExpense,
    deleteExpense,
    computeExpense,
    sumExpenses,
    groupBy,
    tripSummary,
    expenseIssues,
    currentTrip,
    photos,
    exportBackup,
    importBackup,
    clearAll,
    updateSettings,
    requestPersist,
    storageInfo
  };
})(window);
