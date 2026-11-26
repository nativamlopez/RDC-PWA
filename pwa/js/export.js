/* =========================================================
   RDC · Exportación CSV / XLSX y guardado de archivos
   ========================================================= */
(function (global) {
  "use strict";

  const S = global.RUVStore;
  const C = global.RUVCalc;
  const X = global.RUVXlsx;
  const ST = X.STYLE;

  /* ---------- formato ---------- */
  function fmtDate(iso) {
    const d = S.parseISO(iso);
    if (!d) return "";
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  }

  function stamp() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
  }

  function slug(s) {
    return (
      String(s || "viaje")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^a-zA-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 40) || "viaje"
    );
  }

  /* ---------- columnas de detalle ---------- */
  const DETAIL_COLS = [
    { h: "N°", w: 5 },
    { h: "Fecha", w: 11 },
    { h: "Categoría", w: 14 },
    { h: "Tipo doc.", w: 10 },
    { h: "¿Bien?", w: 7 },
    { h: "N° documento", w: 13 },
    { h: "Proveedor / Beneficiario", w: 26 },
    { h: "NIT / CI", w: 13 },
    { h: "Concepto", w: 32 },
    { h: "Método de pago", w: 13 },
    { h: "Monto neto (Bs)", w: 14 },
    { h: "IT 3%", w: 10 },
    { h: "IUE 5%", w: 10 },
    { h: "RC-IVA 13%", w: 11 },
    { h: "Total retención", w: 13 },
    { h: "Líquido pagable (Bs)", w: 15 },
    { h: "Monto neto en palabras", w: 44 },
    { h: "Comprobante", w: 12 }
  ];

  function detailValues(e, i) {
    const c = e.calc || S.computeExpense(e);
    return [
      i + 1,
      e.fecha,
      S.catById(e.categoria).label,
      C.tipoLabel(e.tipo),
      e.tipo === "Recibo" ? (e.bien ? "Sí" : "No") : "",
      e.nroDoc || "",
      e.proveedor || "",
      e.nit || "",
      e.concepto || "",
      e.pago || "",
      c.mn,
      c.it,
      c.iue,
      c.rciva,
      c.total,
      c.liq,
      C.montoEnPalabras(c.mn),
      e.tieneFoto ? "Foto adjunta" : "Pendiente"
    ];
  }

  /* ---------- CSV ---------- */
  function csvCell(v) {
    if (v === null || v === undefined) return "";
    if (typeof v === "number") return Number.isFinite(v) ? v.toFixed(2).replace(".", ",") : "";
    const s = String(v);
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function csvFor(expenses, withTrip) {
    const head = (withTrip ? ["Viaje"] : []).concat(DETAIL_COLS.map((c) => c.h));
    const lines = [head.map(csvCell).join(";")];
    expenses.forEach((e, i) => {
      const vals = detailValues(e, i);
      vals[0] = String(i + 1);
      vals[1] = fmtDate(e.fecha);
      const row = (withTrip ? [(S.getTrip(e.viajeId) || {}).nombre || ""] : []).concat(vals);
      lines.push(row.map(csvCell).join(";"));
    });
    // Totales
    const s = S.sumExpenses(expenses);
    const tot = new Array(head.length).fill("");
    const off = withTrip ? 1 : 0;
    tot[off + 8] = "TOTALES";
    tot[off + 10] = s.mn;
    tot[off + 11] = s.it;
    tot[off + 12] = s.iue;
    tot[off + 13] = s.rciva;
    tot[off + 14] = s.total;
    tot[off + 15] = s.liq;
    lines.push(tot.map(csvCell).join(";"));
    // BOM para que Excel lea bien los acentos
    return "﻿" + lines.join("\r\n");
  }

  /* ---------- XLSX: hoja de detalle ---------- */
  function detailSheet(name, title, subtitle, expenses, withTrip) {
    const cols = (withTrip ? [{ h: "Viaje", w: 20 }] : []).concat(DETAIL_COLS);
    const off = withTrip ? 1 : 0;
    const rows = [];
    rows.push([{ v: title, s: ST.title }]);
    rows.push([{ v: subtitle, s: ST.note }]);
    rows.push([]);
    rows.push(cols.map((c) => ({ v: c.h, s: ST.header })));
    const first = rows.length; // índice 0-based de la primera fila de datos

    expenses.forEach((e, i) => {
      const v = detailValues(e, i);
      const row = [];
      if (withTrip) row.push({ v: (S.getTrip(e.viajeId) || {}).nombre || "", s: ST.wrap });
      row.push({ v: v[0], s: ST.int });
      row.push({ v: v[1], t: "d", s: ST.date });
      for (let k = 2; k <= 9; k++) row.push({ v: v[k], s: k === 4 ? ST.center : ST.wrap });
      for (let k = 10; k <= 15; k++) row.push({ v: v[k], s: ST.money });
      row.push({ v: v[16], s: ST.wrap });
      row.push({ v: v[17], s: ST.center });
      rows.push(row);
    });

    const last = rows.length - 1;
    const s = S.sumExpenses(expenses);
    const tot = new Array(cols.length).fill(null).map(() => ({ v: "", s: ST.totalLabel }));
    tot[off + 0] = { v: "TOTALES", s: ST.totalLabel };
    tot[off + 1] = { v: expenses.length ? `${expenses.length} gastos` : "0 gastos", s: ST.totalLabel };
    const sums = [s.mn, s.it, s.iue, s.rciva, s.total, s.liq];
    for (let k = 0; k < 6; k++) {
      const c = off + 10 + k;
      const L = X.colName(c);
      tot[c] = expenses.length
        ? { v: sums[k], f: `SUM(${L}${first + 1}:${L}${last + 1})`, s: ST.moneyTotal }
        : { v: 0, s: ST.moneyTotal };
    }
    rows.push(tot);

    const lastCol = X.colName(cols.length - 1);
    return {
      name,
      cols: cols.map((c) => c.w),
      rows,
      merges: [`A1:${X.colName(Math.min(cols.length - 1, 8))}1`, `A2:${X.colName(Math.min(cols.length - 1, 8))}2`],
      freezeRows: first,
      autoFilter: expenses.length ? `A${first}:${lastCol}${last + 1}` : null,
      landscape: true,
      rowHeights: { 0: 26, [first - 1]: 30 }
    };
  }

  /* ---------- XLSX: hoja resumen de un viaje ---------- */
  function tripSummarySheet(trip) {
    const sm = S.tripSummary(trip);
    const s = sm.sum;
    const st = S.state.settings;
    const rows = [];
    const L = (t) => ({ v: t, s: ST.label });
    const V = (t) => ({ v: t, s: ST.wrap });
    const M = (n) => ({ v: n, s: ST.money });

    rows.push([{ v: "RENDICIÓN DE GASTOS DE VIAJE", s: ST.title }]);
    rows.push([{ v: `${st.organizacion || ""}${st.organizacion ? " · " : ""}Generado el ${fmtDate(S.todayISO())} con RDC`, s: ST.note }]);
    rows.push([]);
    rows.push([{ v: "DATOS DEL VIAJE", s: ST.section }]);
    rows.push([L("Viaje"), V(trip.nombre || "")]);
    rows.push([L("Destino"), V(trip.destino || "")]);
    rows.push([L("Motivo / Proyecto"), V(trip.motivo || "")]);
    rows.push([L("Responsable"), V(trip.responsable || st.responsable || "")]);
    if (st.cargo) rows.push([L("Cargo / Unidad"), V(st.cargo)]);
    rows.push([L("Fecha de inicio"), { v: trip.inicio, t: "d", s: ST.date }]);
    rows.push([L("Fecha de fin"), { v: trip.fin, t: "d", s: ST.date }]);
    rows.push([L("Duración"), V(`${sm.totalDias} ${sm.totalDias === 1 ? "día" : "días"}`)]);
    rows.push([L("Estado"), V(trip.estado === "cerrado" ? "Cerrado" : "Activo")]);
    if (trip.notas) rows.push([L("Notas"), V(trip.notas)]);
    rows.push([]);

    rows.push([{ v: "LIQUIDACIÓN", s: ST.section }]);
    rows.push([L("Anticipo recibido"), M(sm.anticipo)]);
    rows.push([L("Total líquido pagado"), M(s.liq)]);
    rows.push([L("Total monto neto (bruto)"), M(s.mn)]);
    rows.push([L("IT 3%"), M(s.it)]);
    rows.push([L("IUE 5%"), M(s.iue)]);
    rows.push([L("RC-IVA 13%"), M(s.rciva)]);
    rows.push([L("Total retenciones"), M(s.total)]);
    rows.push([
      { v: sm.saldo >= 0 ? "Saldo a devolver" : "Saldo a reembolsar", s: ST.totalLabel },
      { v: Math.abs(sm.saldo), s: ST.moneyTotal }
    ]);
    rows.push([L("Monto en palabras"), V(C.montoEnPalabras(Math.abs(sm.saldo)))]);
    rows.push([]);

    // Por categoría
    rows.push([{ v: "POR CATEGORÍA", s: ST.section }]);
    rows.push(["Categoría", "N° gastos", "Monto neto", "Líquido pagado", "% del total"].map((h) => ({ v: h, s: ST.header })));
    const byCat = S.groupBy(sm.expenses, (e) => e.categoria);
    S.CATEGORIAS.forEach((c) => {
      const list = byCat.get(c.id);
      if (!list) return;
      const ss = S.sumExpenses(list);
      rows.push([
        { v: c.label, s: ST.wrap },
        { v: ss.n, s: ST.int },
        M(ss.mn),
        M(ss.liq),
        { v: s.liq ? ss.liq / s.liq : 0, s: ST.pct }
      ]);
    });
    rows.push([
      { v: "Total", s: ST.totalLabel },
      { v: s.n, s: ST.intTotal },
      { v: s.mn, s: ST.moneyTotal },
      { v: s.liq, s: ST.moneyTotal },
      { v: s.liq ? 1 : 0, s: ST.totalLabel }
    ]);
    rows.push([]);

    // Por tipo
    rows.push([{ v: "POR TIPO DE DOCUMENTO", s: ST.section }]);
    rows.push(["Tipo", "N° gastos", "Monto neto", "Retenciones", "Líquido pagado"].map((h) => ({ v: h, s: ST.header })));
    const byTipo = S.groupBy(sm.expenses, (e) => e.tipo);
    C.TIPOS.forEach((t) => {
      const list = byTipo.get(t.id);
      if (!list) return;
      const ss = S.sumExpenses(list);
      rows.push([{ v: t.label, s: ST.wrap }, { v: ss.n, s: ST.int }, M(ss.mn), M(ss.total), M(ss.liq)]);
    });
    rows.push([]);

    // Pendientes
    if (sm.issues.length) {
      rows.push([{ v: "OBSERVACIONES / PENDIENTES", s: ST.section }]);
      sm.issues.forEach((i) => rows.push([{ v: "•", s: ST.center }, V(i.text)]));
      rows.push([]);
    }

    rows.push([]);
    rows.push([{ v: "_____________________________", s: ST.normal }, null, { v: "_____________________________", s: ST.normal }]);
    rows.push([{ v: "Firma del responsable", s: ST.note }, null, { v: "Firma de aprobación", s: ST.note }]);

    return {
      name: "Resumen",
      cols: [28, 34, 16, 16, 12],
      rows,
      merges: ["A1:E1", "A2:E2"],
      showGrid: false,
      rowHeights: { 0: 28 }
    };
  }

  /* ---------- XLSX: todos los viajes ---------- */
  function tripsOverviewSheet(trips) {
    const rows = [];
    rows.push([{ v: "RESUMEN DE VIAJES", s: ST.title }]);
    rows.push([{ v: `${S.state.settings.organizacion || ""} · Generado el ${fmtDate(S.todayISO())} con RDC`, s: ST.note }]);
    rows.push([]);
    const head = ["Viaje", "Destino", "Responsable", "Inicio", "Fin", "Estado", "N° gastos", "Anticipo", "Líquido pagado", "Monto neto", "Retenciones", "Saldo"];
    rows.push(head.map((h) => ({ v: h, s: ST.header })));
    const first = rows.length;
    trips.forEach((t) => {
      const sm = S.tripSummary(t);
      rows.push([
        { v: t.nombre || "", s: ST.wrap },
        { v: t.destino || "", s: ST.wrap },
        { v: t.responsable || "", s: ST.wrap },
        { v: t.inicio, t: "d", s: ST.date },
        { v: t.fin, t: "d", s: ST.date },
        { v: t.estado === "cerrado" ? "Cerrado" : "Activo", s: ST.center },
        { v: sm.sum.n, s: ST.int },
        { v: sm.anticipo, s: ST.money },
        { v: sm.sum.liq, s: ST.money },
        { v: sm.sum.mn, s: ST.money },
        { v: sm.sum.total, s: ST.money },
        { v: sm.saldo, s: ST.money }
      ]);
    });
    const last = rows.length - 1;
    const tot = head.map(() => ({ v: "", s: ST.totalLabel }));
    tot[0] = { v: "TOTALES", s: ST.totalLabel };
    const all = trips.map((t) => S.tripSummary(t));
    const agg = {
      n: all.reduce((a, x) => a + x.sum.n, 0),
      ant: all.reduce((a, x) => a + x.anticipo, 0),
      liq: all.reduce((a, x) => a + x.sum.liq, 0),
      mn: all.reduce((a, x) => a + x.sum.mn, 0),
      tot: all.reduce((a, x) => a + x.sum.total, 0),
      saldo: all.reduce((a, x) => a + x.saldo, 0)
    };
    const vals = [agg.n, agg.ant, agg.liq, agg.mn, agg.tot, agg.saldo];
    vals.forEach((v, k) => {
      const c = 6 + k;
      const Lc = X.colName(c);
      tot[c] = trips.length
        ? { v: C.round2(v), f: `SUM(${Lc}${first + 1}:${Lc}${last + 1})`, s: k === 0 ? ST.intTotal : ST.moneyTotal }
        : { v: 0, s: ST.moneyTotal };
    });
    rows.push(tot);
    return {
      name: "Viajes",
      cols: [24, 18, 20, 11, 11, 10, 9, 13, 14, 13, 13, 13],
      rows,
      merges: ["A1:F1", "A2:F2"],
      freezeRows: first,
      autoFilter: trips.length ? `A${first}:L${last + 1}` : null,
      landscape: true,
      rowHeights: { 0: 26, [first - 1]: 28 }
    };
  }

  function categorySheet(expenses) {
    const rows = [];
    rows.push([{ v: "GASTOS POR CATEGORÍA", s: ST.title }]);
    rows.push([]);
    rows.push(["Categoría", "N° gastos", "Monto neto", "Retenciones", "Líquido pagado", "% del total"].map((h) => ({ v: h, s: ST.header })));
    const s = S.sumExpenses(expenses);
    const by = S.groupBy(expenses, (e) => e.categoria);
    S.CATEGORIAS.forEach((c) => {
      const list = by.get(c.id);
      if (!list) return;
      const ss = S.sumExpenses(list);
      rows.push([
        { v: c.label, s: ST.wrap },
        { v: ss.n, s: ST.int },
        { v: ss.mn, s: ST.money },
        { v: ss.total, s: ST.money },
        { v: ss.liq, s: ST.money },
        { v: s.liq ? ss.liq / s.liq : 0, s: ST.pct }
      ]);
    });
    rows.push([
      { v: "Total", s: ST.totalLabel },
      { v: s.n, s: ST.intTotal },
      { v: s.mn, s: ST.moneyTotal },
      { v: s.total, s: ST.moneyTotal },
      { v: s.liq, s: ST.moneyTotal },
      { v: s.liq ? 1 : 0, s: ST.totalLabel }
    ]);
    return { name: "Por categoría", cols: [22, 11, 15, 15, 15, 12], rows, merges: ["A1:F1"], showGrid: false };
  }

  /* ---------- API pública de exportación ---------- */
  function tripXlsx(trip) {
    const ex = S.tripExpenses(trip.id);
    const sub = `${trip.destino || ""}${trip.destino ? " · " : ""}${fmtDate(trip.inicio)} al ${fmtDate(trip.fin)} · Responsable: ${trip.responsable || S.state.settings.responsable || "—"}`;
    const blob = X.buildXlsx(
      [tripSummarySheet(trip), detailSheet("Gastos", `Detalle de gastos · ${trip.nombre || "Viaje"}`, sub, ex, false)],
      { title: `Rendición ${trip.nombre || ""}`, author: trip.responsable || S.state.settings.responsable || "RDC" }
    );
    return { blob, filename: `Rendicion_${slug(trip.nombre)}_${stamp()}.xlsx` };
  }

  function tripCsv(trip) {
    const ex = S.tripExpenses(trip.id);
    const blob = new Blob([csvFor(ex, false)], { type: "text/csv;charset=utf-8" });
    return { blob, filename: `Gastos_${slug(trip.nombre)}_${stamp()}.csv` };
  }

  function allExpensesSorted(trips) {
    const ids = new Set(trips.map((t) => t.id));
    return S.state.expenses
      .filter((e) => ids.has(e.viajeId))
      .sort((a, b) => {
        const ta = (S.getTrip(a.viajeId) || {}).inicio || "";
        const tb = (S.getTrip(b.viajeId) || {}).inicio || "";
        if (ta !== tb) return ta < tb ? -1 : 1;
        if (a.viajeId !== b.viajeId) return a.viajeId < b.viajeId ? -1 : 1;
        return a.fecha === b.fecha ? (a.creado || 0) - (b.creado || 0) : a.fecha < b.fecha ? -1 : 1;
      });
  }

  function allXlsx(trips) {
    const sorted = trips.slice().sort((a, b) => (a.inicio < b.inicio ? -1 : 1));
    const ex = allExpensesSorted(sorted);
    const blob = X.buildXlsx(
      [
        tripsOverviewSheet(sorted),
        detailSheet("Gastos", "Detalle de gastos · Todos los viajes", `${sorted.length} viajes · ${ex.length} gastos`, ex, true),
        categorySheet(ex)
      ],
      { title: "RDC · Viajes y gastos", author: S.state.settings.responsable || "RDC" }
    );
    return { blob, filename: `RDC_Viajes_${stamp()}.xlsx` };
  }

  function allCsv(trips) {
    const ex = allExpensesSorted(trips);
    const blob = new Blob([csvFor(ex, true)], { type: "text/csv;charset=utf-8" });
    return { blob, filename: `RDC_Gastos_${stamp()}.csv` };
  }

  /* ---------- guardar / compartir (PWA) ---------- */
  const MIME = {
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    csv: "text/csv",
    json: "application/json"
  };

  function isIOS() {
    const ua = navigator.userAgent || "";
    return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  }

  function toFile(blob, filename) {
    const ext = filename.split(".").pop().toLowerCase();
    try {
      return new File([blob], filename, { type: MIME[ext] || blob.type || "application/octet-stream" });
    } catch (e) {
      return null;
    }
  }

  function canShareFile(file) {
    try {
      return !!(file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] }));
    } catch (e) {
      return false;
    }
  }

  /** Descarga el archivo con el navegador (carpeta Descargas) */
  function download(saved) {
    const url = URL.createObjectURL(saved.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = saved.filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    saved.downloaded = true;
  }

  /**
   * Prepara el archivo generado. Se descarga de inmediato salvo en iPhone/iPad,
   * donde es más práctico guardarlo desde "Compartir" (Guardar en Archivos).
   * Devuelve { filename, blob, file, canShare, downloaded, where }.
   */
  async function saveFile({ blob, filename }) {
    const file = toFile(blob, filename);
    const saved = { filename, blob, file, canShare: canShareFile(file), downloaded: false, where: null };
    if (!(isIOS() && saved.canShare)) {
      download(saved);
      saved.where = "Descargas";
    }
    return saved;
  }

  /** Abre la hoja nativa de compartir (WhatsApp, correo, Drive…). */
  async function shareFile(saved) {
    if (!saved.canShare) return "unsupported";
    try {
      await navigator.share({ files: [saved.file], title: saved.filename });
      return "ok";
    } catch (e) {
      return e && e.name === "AbortError" ? "cancel" : "error";
    }
  }

  global.RUVExport = {
    tripXlsx,
    tripCsv,
    allXlsx,
    allCsv,
    saveFile,
    shareFile,
    download,
    fmtDate,
    slug,
    stamp,
    isIOS
  };
})(window);
