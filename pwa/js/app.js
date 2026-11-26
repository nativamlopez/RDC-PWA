/* =========================================================
   RDC · Interfaz (línea institucional)
   ========================================================= */
(function () {
  "use strict";

  const C = window.RUVCalc;
  const S = window.RUVStore;
  const E = window.RUVExport;
  const VERSION = "1.2.0";

  const $view = document.getElementById("view");
  const $layers = document.getElementById("layers");
  const $toasts = document.getElementById("toasts");
  const $tabbar = document.getElementById("tabbar");

  /* =======================================================
     Utilidades
     ======================================================= */
  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (s) => String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, (c) => ESC[c]);
  const icon = (id, cls = "") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><use href="#${id}"/></svg>`;
  const money = C.money;

  const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const MES_C = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const DIA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const DIA_C = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

  function fDM(iso) {
    const d = S.parseISO(iso);
    return d ? `${d.getDate()} ${MES_C[d.getMonth()]}` : "";
  }

  function fDMY(iso) {
    const d = S.parseISO(iso);
    return d ? `${d.getDate()} ${MES_C[d.getMonth()]} ${d.getFullYear()}` : "";
  }

  function fLong(iso) {
    const d = S.parseISO(iso);
    return d ? `${DIA[d.getDay()]}, ${d.getDate()} de ${MES[d.getMonth()]}` : "";
  }

  function fDayHead(iso) {
    const d = S.parseISO(iso);
    return d ? `${DIA_C[d.getDay()]} ${d.getDate()} ${MES_C[d.getMonth()]}` : "";
  }

  function fRange(a, b) {
    const da = S.parseISO(a);
    const db = S.parseISO(b);
    if (!da || !db) return "";
    if (a === b) return fDMY(a);
    if (da.getFullYear() === db.getFullYear()) {
      if (da.getMonth() === db.getMonth()) return `${da.getDate()} – ${db.getDate()} ${MES_C[db.getMonth()]} ${db.getFullYear()}`;
      return `${fDM(a)} – ${fDM(b)} ${db.getFullYear()}`;
    }
    return `${fDMY(a)} – ${fDMY(b)}`;
  }

  function plural(n, one, many) {
    return `${n} ${n === 1 ? one : many}`;
  }

  function pct(part, total) {
    if (!total) return "0%";
    const p = (part / total) * 100;
    return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`;
  }

  function parseAmount(v) {
    let s = String(v || "").trim().replace(/\s|bs\.?/gi, "");
    if (!s) return NaN;
    const lc = s.lastIndexOf(",");
    const ld = s.lastIndexOf(".");
    if (lc > -1 && ld > -1) {
      s = lc > ld ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
    } else if (lc > -1) {
      const parts = s.split(",");
      const dec = parts.pop();
      s = parts.join("") + "." + dec;
    } else if ((s.match(/\./g) || []).length > 1) {
      s = s.replace(/\./g, "");
    }
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }

  function amountInputValue(n) {
    const x = Number(n);
    if (!Number.isFinite(x) || x === 0) return "";
    return x.toFixed(2).replace(".", ",").replace(/,00$/, "");
  }

  /** "Bs 1.234,56" con la unidad atenuada */
  function bs(n) {
    const x = Number(n);
    if (!Number.isFinite(x)) return "—";
    return `<span class="unit">Bs</span>${money(x)}`;
  }

  function tripStatus(t) {
    const hoy = S.todayISO();
    if (t.estado === "cerrado") return { cls: "neutral", text: "Cerrado" };
    if (hoy < t.inicio) return { cls: "info", text: "Próximo" };
    if (hoy > t.fin) return { cls: "warn", text: "Por cerrar" };
    return { cls: "ok", text: "En curso" };
  }

  function isStandalone() {
    return !!(
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true
    );
  }

  function fmtBytes(n) {
    if (!Number.isFinite(n)) return "—";
    if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
    return `${(n / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
  }

  /* =======================================================
     Componentes
     ======================================================= */
  function appbar({ overline = "", title, back = false, actions = "", hero = "" }) {
    return `<header class="appbar ${hero ? "tall" : ""}">
      <div class="appbar-row">
        ${back ? `<button class="bar-btn" data-action="go-home" aria-label="Volver">${icon("i-back")}</button>` : ""}
        <div class="appbar-title">${overline ? `<div class="overline">${overline}</div>` : ""}<h1>${title}</h1></div>
        ${actions}
      </div>
      ${hero}
    </header>`;
  }

  const infoBtn = `<button class="bar-btn" data-action="info" aria-label="Información">${icon("i-info")}</button>`;

  function card({ title = "", aside = "", body = "", bodyCls = "", foot = "", cls = "" }) {
    return `<section class="card ${cls}">
      ${title ? `<div class="card-head"><h3>${title}</h3>${aside ? `<span class="aside">${aside}</span>` : ""}</div>` : ""}
      ${body ? `<div class="card-body ${bodyCls}">${body}</div>` : ""}
      ${foot ? `<div class="card-foot">${foot}</div>` : ""}
    </section>`;
  }

  /** Filas etiqueta – valor (estilo planilla) */
  function kv(rows) {
    return `<div class="kv">${rows
      .map((r) => {
        const cls = [r.cls || "", r.strong ? "strong" : "", r.dimZero && Number(r.v) === 0 ? "zero" : ""].join(" ");
        const val = r.raw !== undefined ? r.raw : bs(r.v);
        return `<div class="kv-row ${cls}"><span class="k">${r.k}${r.sub ? `<small>${r.sub}</small>` : ""}</span><span class="v tnum">${val}</span></div>`;
      })
      .join("")}</div>`;
  }

  /** Resultados de retención en el mismo orden que la calculadora base */
  function retentionRows(r) {
    return kv([
      { k: "Monto neto", v: r.mn },
      { k: "IT 3%", v: r.it, dimZero: true },
      { k: "IUE bien 5%", v: r.iue, dimZero: true },
      { k: "RC - IVA 13%", v: r.rciva, dimZero: true },
      { k: "Total retención", v: r.total, strong: true, cls: "total" },
      { k: "Líquido pagable", v: r.liq, strong: true }
    ]);
  }

  function tipoOptions(sel) {
    return C.TIPOS.map((t) => `<option value="${t.id}" ${t.id === sel ? "selected" : ""}>${t.label}</option>`).join("");
  }

  function issueRow(i) {
    const ic = i.level === "info" ? "i-info" : "i-alert";
    return `<div class="issue ${i.level || "warn"}"><span class="ic">${icon(ic)}</span><span>${esc(i.text)}</span></div>`;
  }

  function issuesCard(issues) {
    return card({
      title: "Control de pendientes",
      aside: issues.length ? `<span class="badge warn">${issues.length}</span>` : `<span class="badge ok">OK</span>`,
      body: issues.length
        ? issues.map(issueRow).join("")
        : `<div class="issue ok"><span class="ic">${icon("i-check")}</span><span>Todo registrado y completo.</span></div>`,
      bodyCls: "flush0"
    });
  }

  function dayStrip(t, sm) {
    const hoy = S.todayISO();
    const miss = new Set(sm.diasSinGasto);
    let out = "";
    let n = 0;
    for (let d = t.inicio; d <= t.fin && n < 92; d = S.addDays(d, 1), n++) {
      const dt = S.parseISO(d);
      const cls = ["day"];
      if (sm.fechasConGasto.has(d)) cls.push("has");
      else if (miss.has(d)) cls.push("miss");
      if (d === hoy) cls.push("today");
      if (d > hoy) cls.push("fut");
      out += `<button class="${cls.join(" ")}" data-action="add-exp" data-id="${t.id}" data-date="${d}" aria-label="${esc(fLong(d))}">
        <span class="wd">${DIA_C[dt.getDay()]}</span><span class="dn tnum">${dt.getDate()}</span><span class="st"></span>
      </button>`;
    }
    return `<div class="daystrip">${out}</div>
      <div class="legend">
        <span><i style="background:var(--ok)"></i>Con gastos</span>
        <span><i style="background:var(--warn)"></i>Sin registro</span>
      </div>`;
  }

  function dailyCard(t, sm) {
    const miss = sm.diasSinGasto.length;
    return card({
      title: "Registro diario",
      aside: miss ? `<span class="badge warn">${plural(miss, "día", "días")} sin gastos</span>` : `<span class="badge ok">Al día</span>`,
      body: dayStrip(t, sm) + `<p class="hint mt12">${icon("i-info")}<span>Toca un día para registrar un gasto con esa fecha.</span></p>`
    });
  }

  function heroFigs(sm) {
    const saldoCls = sm.anticipo ? (sm.saldo < 0 ? "neg" : "pos") : "";
    const saldoLbl = !sm.anticipo ? "Saldo" : sm.saldo < 0 ? "A reembolsar" : "A devolver";
    return `<div class="hero-figs">
      <div><div class="k">Gastado</div><div class="v tnum">${money(sm.sum.liq)}</div></div>
      <div><div class="k">Anticipo</div><div class="v tnum">${sm.anticipo ? money(sm.anticipo) : "—"}</div></div>
      <div><div class="k">${saldoLbl}</div><div class="v tnum ${saldoCls}">${sm.anticipo ? money(Math.abs(sm.saldo)) : "—"}</div></div>
    </div>`;
  }

  function heroProgress(t, sm) {
    const hoy = S.todayISO();
    let pctv;
    let left;
    if (hoy < t.inicio) {
      pctv = 0;
      left = `Comienza en ${plural(S.daysBetween(hoy, t.inicio), "día", "días")}`;
    } else if (hoy > t.fin) {
      pctv = 1;
      left = `Finalizó el ${fDM(t.fin)}`;
    } else {
      pctv = sm.diaActual / sm.totalDias;
      left = `Día ${sm.diaActual} de ${sm.totalDias}`;
    }
    const miss = sm.diasSinGasto.length;
    return `<div class="hero-progress">
      <div class="lbl"><span>${left}</span><span>${miss ? `${plural(miss, "día", "días")} sin registro` : `${plural(sm.sum.n, "gasto", "gastos")}`}</span></div>
      <div class="track"><i style="width:${(pctv * 100).toFixed(1)}%"></i></div>
    </div>`;
  }

  /* =======================================================
     Toasts, capas (hojas) y diálogos
     ======================================================= */
  function toast(msg, type = "ok", ms = 2600) {
    const t = document.createElement("div");
    t.className = `toast ${type === "err" ? "err" : ""}`;
    t.innerHTML = `${icon(type === "err" ? "i-alert" : "i-check")}<span>${esc(msg)}</span>`;
    $toasts.appendChild(t);
    setTimeout(() => {
      t.classList.add("out");
      setTimeout(() => t.remove(), 240);
    }, ms);
  }

  /** Aviso persistente con botón (p. ej. "Nueva versión disponible · Actualizar") */
  function toastAction(msg, label, fn) {
    const t = document.createElement("div");
    t.className = "toast action";
    t.innerHTML = `${icon("i-info")}<span>${esc(msg)}</span><button type="button" class="toast-btn">${esc(label)}</button><button type="button" class="toast-x" aria-label="Cerrar">${icon("i-x")}</button>`;
    const out = () => {
      t.classList.add("out");
      setTimeout(() => t.remove(), 240);
    };
    t.querySelector(".toast-btn").addEventListener("click", () => {
      out();
      fn();
    });
    t.querySelector(".toast-x").addEventListener("click", out);
    $toasts.appendChild(t);
    return t;
  }

  /* -------------------------------------------------------
     Capas + historial: el botón / gesto "Atrás" del teléfono
     cierra la hoja o diálogo abierto en lugar de salir.
     ------------------------------------------------------- */
  const layers = [];
  let guard = false; // hay una entrada de historial que protege las capas
  let pendingBack = false; // history.back() programático en curso
  let deferredNav = null; // navegación a ejecutar tras ese back()

  function armGuard() {
    if (guard) return;
    try {
      history.pushState({ rdcLayer: true }, "");
      guard = true;
    } catch (e) {
      /* ignore */
    }
  }

  function releaseGuard() {
    if (!guard || pendingBack) return;
    pendingBack = true;
    history.back();
  }

  function pushLayer(layer) {
    layers.push(layer);
    document.body.style.overflow = "hidden";
    armGuard();
    return layer;
  }

  /** via: undefined (botón/acción), "history" (atrás del sistema) o "nav" (cambio de ruta) */
  function closeLayer(layer, result, via) {
    const i = layers.indexOf(layer);
    if (i === -1) return;
    layers.splice(i, 1);
    layer.el.classList.add("out");
    if (layer.scrim) layer.scrim.classList.add("out");
    setTimeout(() => {
      layer.el.remove();
      if (layer.scrim) layer.scrim.remove();
    }, 210);
    if (!layers.length) {
      document.body.style.overflow = "";
      if (!via) releaseGuard();
    }
    if (layer.onClose) layer.onClose(result);
  }

  function closeTop(via) {
    const l = layers[layers.length - 1];
    if (!l) return false;
    closeLayer(l, l.type === "dialog" ? false : undefined, via);
    return true;
  }

  function openSheet({ title, sub = "", body = "", foot = "", onMount, onClose, cls = "" }) {
    const scrim = document.createElement("div");
    scrim.className = "scrim";
    const el = document.createElement("section");
    el.className = `sheet ${cls}`;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.innerHTML = `
      <div class="sheet-head">
        <div style="min-width:0"><h3>${title}</h3>${sub ? `<div class="sub">${sub}</div>` : ""}</div>
        <button class="bar-btn" data-close aria-label="Cerrar">${icon("i-x")}</button>
      </div>
      <div class="sheet-body">${body}</div>
      ${foot ? `<div class="sheet-foot">${foot}</div>` : ""}`;
    $layers.append(scrim, el);
    const layer = pushLayer({ el, scrim, onClose, type: "sheet" });
    scrim.addEventListener("click", () => closeLayer(layer));
    el.querySelector("[data-close]").addEventListener("click", () => closeLayer(layer));
    if (onMount) onMount(el, layer);
    return layer;
  }

  function confirmDialog({ title, message = "", ok = "Aceptar", cancel = "Cancelar", danger = false }) {
    return new Promise((resolve) => {
      const scrim = document.createElement("div");
      scrim.className = "scrim top";
      const el = document.createElement("div");
      el.className = "dialog";
      el.setAttribute("role", "alertdialog");
      el.innerHTML = `
        <h4>${esc(title)}</h4>
        ${message ? `<p>${message}</p>` : ""}
        <div class="btn-row">
          <button class="btn outline" data-r="0">${esc(cancel)}</button>
          <button class="btn ${danger ? "danger" : "primary"}" data-r="1">${esc(ok)}</button>
        </div>`;
      $layers.append(scrim, el);
      const layer = pushLayer({ el, scrim, type: "dialog", onClose: (r) => resolve(!!r) });
      scrim.addEventListener("click", () => closeLayer(layer, false));
      el.querySelectorAll("[data-r]").forEach((b) =>
        b.addEventListener("click", () => closeLayer(layer, b.dataset.r === "1"))
      );
    });
  }

  function openViewer(src) {
    const el = document.createElement("div");
    el.className = "viewer";
    el.innerHTML = `<button class="bar-btn" aria-label="Cerrar">${icon("i-x")}</button><img src="${src}" alt="Comprobante" />`;
    $layers.appendChild(el);
    const layer = pushLayer({ el, scrim: null, type: "viewer" });
    el.addEventListener("click", () => closeLayer(layer));
  }

  /* =======================================================
     Router
     ======================================================= */
  function parseHash() {
    const h = location.hash.replace(/^#\/?/, "");
    const [name, id] = h.split("/");
    return { name: name || "", id: id ? decodeURIComponent(id) : null };
  }

  function navigate(hash, replace) {
    if (location.hash === hash) {
      // Misma ruta: no habrá "hashchange", cerrar capas y repintar a mano
      while (layers.length) closeTop("nav");
      render();
      return;
    }
    if (replace) location.replace(hash);
    else location.hash = hash;
  }

  function go(hash, replace = false) {
    // Si hay una entrada de historial de capas, quitarla primero
    if (guard || pendingBack) {
      deferredNav = { hash, replace };
      releaseGuard();
      return;
    }
    navigate(hash, replace);
  }

  const TAB_OF = { "": "home", viaje: "home", calc: "calc", reportes: "reportes", ajustes: "ajustes" };

  function render(keepScroll = false) {
    const r = parseHash();
    const y = window.scrollY;
    let html = "";
    try {
      switch (r.name) {
        case "viaje":
          html = viewTrip(r.id);
          break;
        case "calc":
          html = viewCalc();
          break;
        case "reportes":
          html = viewReports();
          break;
        case "ajustes":
          html = viewSettings();
          break;
        default:
          html = viewHome();
      }
    } catch (err) {
      console.error(err);
      html = `${appbar({ title: "Error" })}<div class="card"><div class="card-body"><p class="p">${esc(err.message)}</p></div></div>`;
    }
    $view.innerHTML = html;
    const tab = TAB_OF[r.name] || "home";
    $tabbar.querySelectorAll("a").forEach((a) => a.classList.toggle("active", a.dataset.tab === tab));
    window.scrollTo(0, keepScroll ? y : 0);
    if (r.name === "calc") mountCalc();
    if (r.name === "ajustes") mountSettings();
  }

  let refreshTimer = null;
  function refresh() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      const r = parseHash();
      if (r.name === "calc" || r.name === "ajustes") return;
      render(true);
    }, 30);
  }

  /* =======================================================
     Vista: Inicio
     ======================================================= */
  function viewHome() {
    const trips = S.state.trips;
    const ct = trips.length ? S.currentTrip() : null;
    const sm = ct ? S.tripSummary(ct) : null;

    let hero = "";
    if (ct) {
      const st = tripStatus(ct);
      hero = `<div class="appbar-hero">
        <a href="#/viaje/${ct.id}" style="display:block">
          <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
            <div style="min-width:0">
              <div class="overline">Viaje actual</div>
              <div class="hero-name">${esc(ct.nombre)}</div>
            </div>
            <span class="badge ${st.cls}">${st.text}</span>
          </div>
          <div class="hero-meta">
            ${ct.destino ? `<span>${icon("i-pin")}${esc(ct.destino)}</span>` : ""}
            <span>${icon("i-cal")}${esc(fRange(ct.inicio, ct.fin))}</span>
          </div>
          ${heroFigs(sm)}
          ${heroProgress(ct, sm)}
        </a>
      </div>`;
    }

    let html = appbar({
      overline: esc(fLong(S.todayISO())),
      title: "Rendición de viajes",
      actions: `${infoBtn}<button class="bar-btn" data-action="new-trip" aria-label="Nuevo viaje">${icon("i-plus")}</button>`,
      hero
    });

    html += `<div class="view-body">`;

    if (!trips.length) {
      html += emptyHome() + `</div>`;
      return html;
    }

    if (ct) {
      html += issuesCard(sm.issues);
      html += dailyCard(ct, sm);
      html += card({
        title: "Retenciones del viaje",
        aside: plural(sm.sum.n, "gasto", "gastos"),
        bodyCls: "flush",
        body: kv([
          { k: "Monto neto", v: sm.sum.mn },
          { k: "IT 3%", v: sm.sum.it, dimZero: true },
          { k: "IUE bien 5%", v: sm.sum.iue, dimZero: true },
          { k: "RC - IVA 13%", v: sm.sum.rciva, dimZero: true },
          { k: "Total retención", v: sm.sum.total, strong: true, cls: "total" },
          { k: "Líquido pagado", v: sm.sum.liq, strong: true }
        ])
      });
    }

    const sorted = trips.slice().sort((a, b) => {
      const ca = a.estado === "cerrado" ? 1 : 0;
      const cb = b.estado === "cerrado" ? 1 : 0;
      if (ca !== cb) return ca - cb;
      return a.inicio < b.inicio ? 1 : -1;
    });

    html += `<div class="sec-head"><h2>Viajes registrados<span class="count">${trips.length}</span></h2><button class="link" data-action="new-trip">+ Nuevo viaje</button></div>`;
    html += `<section class="card">${sorted.map(tripRow).join("")}</section>`;
    html += `</div>`;

    if (ct) html += `<button class="fab" data-action="quick-exp">${icon("i-plus")}Registrar gasto</button>`;
    return html;
  }

  function emptyHome() {
    return `<section class="card"><div class="empty">
      <h2>Bienvenido a RDC</h2>
      <p class="p">Registre los gastos de cada viaje con su retención calculada, adjunte la foto del comprobante y exporte la rendición en Excel o CSV.</p>
      <ol class="steps">
        <li><b>1</b><span>Cree un viaje con sus fechas y el anticipo recibido.</span></li>
        <li><b>2</b><span>Registre los gastos; la app le indica qué días y datos faltan.</span></li>
        <li><b>3</b><span>Exporte la rendición en Excel o CSV.</span></li>
      </ol>
      <button class="btn primary block" data-action="new-trip">${icon("i-plus")}Crear viaje</button>
      <a class="btn outline block mt8" href="#/calc">${icon("i-calc")}Usar solo la calculadora</a>
    </div></section>`;
  }

  function tripRow(t) {
    const sm = S.tripSummary(t);
    const st = tripStatus(t);
    const meta = [t.destino, fRange(t.inicio, t.fin)].filter(Boolean).join(" · ");
    return `<a class="list-row" href="#/viaje/${t.id}">
      <span class="trip-mark" style="--c:${S.tripColor(t.color)}"></span>
      <div style="min-width:0"><div class="t">${esc(t.nombre)}</div><div class="m"><span>${esc(meta)}</span></div></div>
      <div class="a tnum">${money(sm.sum.liq)}<div><span class="badge ${st.cls}">${st.text}</span></div></div>
    </a>`;
  }

  /* =======================================================
     Vista: Detalle de viaje
     ======================================================= */
  function viewTrip(id) {
    const t = S.getTrip(id);
    if (!t) {
      return `${appbar({ back: true, title: "Viaje no encontrado" })}
        <div class="card"><div class="card-body"><p class="p">Puede que haya sido eliminado.</p></div></div>`;
    }
    const sm = S.tripSummary(t);
    const st = tripStatus(t);
    const closed = t.estado === "cerrado";

    const hero = `<div class="appbar-hero">
      <span class="badge ${st.cls}">${st.text}</span>
      <div class="hero-meta">
        ${t.destino ? `<span>${icon("i-pin")}${esc(t.destino)}</span>` : ""}
        <span>${icon("i-cal")}${esc(fRange(t.inicio, t.fin))} · ${plural(sm.totalDias, "día", "días")}</span>
        ${t.responsable ? `<span>${icon("i-user")}${esc(t.responsable)}</span>` : ""}
      </div>
      ${t.motivo ? `<div class="hero-meta">${esc(t.motivo)}</div>` : ""}
      ${heroFigs(sm)}
      ${heroProgress(t, sm)}
    </div>`;

    let html = appbar({
      back: true,
      overline: "Detalle del viaje",
      title: esc(t.nombre),
      actions: `<button class="bar-btn" data-action="export-trip" data-id="${t.id}" aria-label="Exportar">${icon("i-download")}</button>
        <button class="bar-btn" data-action="edit-trip" data-id="${t.id}" aria-label="Editar viaje">${icon("i-edit")}</button>`,
      hero
    });

    html += `<div class="view-body">`;
    html += card({
      title: "Liquidación",
      bodyCls: "flush",
      body: kv([
        { k: "Anticipo recibido", v: sm.anticipo, dimZero: true },
        { k: "Monto neto (bruto)", v: sm.sum.mn },
        { k: "IT 3%", v: sm.sum.it, dimZero: true },
        { k: "IUE bien 5%", v: sm.sum.iue, dimZero: true },
        { k: "RC - IVA 13%", v: sm.sum.rciva, dimZero: true },
        { k: "Total retención", v: sm.sum.total, strong: true, cls: "total" },
        { k: "Líquido pagado", v: sm.sum.liq, strong: true },
        sm.anticipo
          ? { k: sm.saldo < 0 ? "Saldo a reembolsar" : "Saldo a devolver", v: Math.abs(sm.saldo), strong: true, cls: sm.saldo < 0 ? "neg" : "pos" }
          : { k: "Saldo", raw: `<button class="btn outline sm" data-action="edit-trip" data-id="${t.id}">Registrar anticipo</button>` }
      ])
    });
    html += dailyCard(t, sm);
    html += categoryCard(sm);
    html += issuesCard(sm.issues);

    html += `<div class="sec-head"><h2>Gastos<span class="count">${sm.sum.n}</span></h2>${closed ? "" : `<button class="link" data-action="add-exp" data-id="${t.id}">+ Agregar</button>`}</div>`;
    html += expenseList(t, sm, closed);

    html += card({
      title: "Exportar rendición",
      body: `<p class="p muted" style="font-size:13px">Incluye datos del viaje, liquidación del anticipo, resumen por categoría y el detalle con retenciones.</p>
        <div class="export-opts mt12">
          <button class="export-opt" data-action="exp-xlsx" data-id="${t.id}"><span class="file-ic xls">XLS</span><span><b>Excel</b><small>.xlsx con formato</small></span></button>
          <button class="export-opt" data-action="exp-csv" data-id="${t.id}"><span class="file-ic csv">CSV</span><span><b>CSV</b><small>Separado por “;”</small></span></button>
        </div>`,
      cls: "mt16"
    });

    html += `<div class="btn-row">
      <button class="btn outline" data-action="toggle-trip" data-id="${t.id}">${icon(closed ? "i-unlock" : "i-lock")}${closed ? "Reabrir viaje" : "Cerrar viaje"}</button>
      <button class="btn danger" data-action="delete-trip" data-id="${t.id}">${icon("i-trash")}Eliminar</button>
    </div>`;
    html += `</div>`;

    if (!closed) html += `<button class="fab" data-action="add-exp" data-id="${t.id}">${icon("i-plus")}Registrar gasto</button>`;
    return html;
  }

  function categoryCard(sm) {
    if (!sm.sum.n) return "";
    const by = S.groupBy(sm.expenses, (e) => e.categoria);
    const items = S.CATEGORIAS.filter((c) => by.has(c.id))
      .map((c) => ({ label: c.label, color: c.color, s: S.sumExpenses(by.get(c.id)) }))
      .sort((a, b) => b.s.liq - a.s.liq);
    return barsCard("Gastos por categoría", items, sm.sum.liq);
  }

  function barsCard(title, items, total) {
    const list = items.filter((x) => x.s.n).sort((a, b) => b.s.liq - a.s.liq);
    if (!list.length) return "";
    const max = Math.max(...list.map((x) => x.s.liq), 1);
    return card({
      title,
      bodyCls: "tight",
      body: list
        .map(
          (x) => `<div class="hbar" style="--c:${x.color}">
          <div class="top"><span class="sw"></span><span class="n">${x.label}<small>${x.s.n} · ${pct(x.s.liq, total)}</small></span><span class="v tnum">${money(x.s.liq)}</span></div>
          <div class="progress"><i style="width:${((x.s.liq / max) * 100).toFixed(1)}%"></i></div>
        </div>`
        )
        .join("")
    });
  }

  function expenseRow(e) {
    const cat = S.catById(e.categoria);
    const c = e.calc || S.computeExpense(e);
    const iss = S.expenseIssues(e).filter((i) => i.code !== "foto");
    const title = e.concepto || e.proveedor || cat.label;
    const meta = [
      C.tipoLabel(e.tipo) + (e.tipo === "Recibo" && e.bien ? " (bien)" : ""),
      e.nroDoc ? `N° ${e.nroDoc}` : "",
      e.concepto && e.proveedor ? e.proveedor : ""
    ]
      .filter(Boolean)
      .join(" · ");
    return `<button class="list-row" data-action="edit-exp" data-id="${e.id}">
      <span class="cat-ic" style="--c:${cat.color}">${icon("c-" + cat.icon)}</span>
      <div style="min-width:0">
        <div class="t">${esc(title)}</div>
        <div class="m">${iss.length ? `<i class="warn-dot" title="Datos pendientes"></i>` : ""}${
      e.tieneFoto ? `<svg class="cam-ok" viewBox="0 0 24 24" aria-label="Con foto"><use href="#i-camera"/></svg>` : ""
    }<span>${esc(meta)}</span></div>
      </div>
      <div class="a tnum">${money(c.liq)}${c.total ? `<small>Ret. ${money(c.total)}</small>` : ""}</div>
    </button>`;
  }

  function expenseList(t, sm, closed) {
    const dates = new Set(sm.expenses.map((e) => e.fecha));
    sm.diasSinGasto.forEach((d) => dates.add(d));
    if (!dates.size) {
      return `<section class="card"><div class="card-body center">
        <p class="p muted">Aún no hay gastos registrados en este viaje.</p>
        ${closed ? "" : `<button class="btn primary mt12" data-action="add-exp" data-id="${t.id}">${icon("i-plus")}Registrar primer gasto</button>`}
      </div></section>`;
    }
    const byDate = S.groupBy(sm.expenses, (e) => e.fecha);
    const groups = [...dates]
      .sort()
      .reverse()
      .map((d) => {
        const list = byDate.get(d) || [];
        const inRange = d >= t.inicio && d <= t.fin;
        const dayN = inRange ? `Día ${S.daysBetween(t.inicio, d) + 1}` : "Fuera de fechas";
        const total = list.length ? `Bs ${money(S.sumExpenses(list).liq)}` : "";
        const body = list.length
          ? list.map(expenseRow).join("")
          : `<div class="empty-day"><span>Sin gastos registrados en esta fecha.</span>${
              closed ? "" : `<button data-action="add-exp" data-id="${t.id}" data-date="${d}">${icon("i-plus")}Agregar</button>`
            }</div>`;
        return `<div class="day-head"><span><b>${fDayHead(d)}</b> · ${dayN}</span><span class="tnum">${total}</span></div>${body}`;
      })
      .join("");
    return `<section class="card">${groups}</section>`;
  }

  /* =======================================================
     Hoja: Viaje (crear / editar)
     ======================================================= */
  function openTripSheet(tripId) {
    const t = tripId ? S.getTrip(tripId) : null;
    const hoy = S.todayISO();
    const v = t || {
      nombre: "",
      destino: "",
      motivo: "",
      responsable: S.state.settings.responsable || "",
      inicio: hoy,
      fin: S.addDays(hoy, 2),
      anticipo: 0,
      color: S.TRIP_COLORS[S.state.trips.length % S.TRIP_COLORS.length].id,
      notas: ""
    };
    let color = v.color || "blue";

    const body = `<form class="form" id="trip-form" autocomplete="off" novalidate>
      <div class="form-sec">Datos del viaje</div>
      <label class="field"><span>Nombre del viaje <em>*</em></span><input name="nombre" maxlength="80" placeholder="Ej. Visita técnica Santa Cruz" value="${esc(v.nombre)}" /></label>
      <label class="field"><span>Destino</span><input name="destino" maxlength="80" placeholder="Ciudad / localidad" value="${esc(v.destino)}" /></label>
      <label class="field"><span>Motivo / proyecto</span><input name="motivo" maxlength="140" placeholder="Ej. Supervisión de obra" value="${esc(v.motivo)}" /></label>
      <label class="field"><span>Responsable</span><input name="responsable" maxlength="80" placeholder="Nombre de quien rinde" value="${esc(v.responsable)}" /></label>
      <div class="grid2">
        <label class="field"><span>Fecha de inicio <em>*</em></span><input type="date" name="inicio" value="${esc(v.inicio)}" /></label>
        <label class="field"><span>Fecha de fin <em>*</em></span><input type="date" name="fin" value="${esc(v.fin)}" /></label>
      </div>
      <div class="form-sec">Anticipo</div>
      <label class="field"><span>Anticipo recibido</span>
        <div class="money-in"><span class="cur">Bs</span><input name="anticipo" inputmode="decimal" placeholder="0,00" value="${esc(amountInputValue(v.anticipo))}" /></div>
      </label>
      <div class="form-sec">Identificación</div>
      <div class="field"><span>Color del viaje</span>
        <div class="swatches">${S.TRIP_COLORS.map(
          (c) => `<button type="button" class="swatch ${c.id === color ? "on" : ""}" data-color="${c.id}" style="--c:${c.hex}" aria-label="${c.id}">${icon("i-check")}</button>`
        ).join("")}</div>
      </div>
      <label class="field"><span>Notas</span><textarea name="notas" maxlength="500" placeholder="Información adicional (opcional)">${esc(v.notas)}</textarea></label>
    </form>`;

    const foot = t
      ? `<button class="btn danger icon-only" data-del aria-label="Eliminar viaje">${icon("i-trash")}</button><button class="btn primary" data-save>Guardar cambios</button>`
      : `<button class="btn primary" data-save>${icon("i-check")}Crear viaje</button>`;

    openSheet({
      title: t ? "Editar viaje" : "Nuevo viaje",
      sub: t ? esc(t.nombre) : "Complete los datos básicos",
      body,
      foot,
      onMount(el, layer) {
        const f = el.querySelector("#trip-form");
        el.querySelectorAll("[data-color]").forEach((b) =>
          b.addEventListener("click", () => {
            color = b.dataset.color;
            el.querySelectorAll("[data-color]").forEach((x) => x.classList.toggle("on", x === b));
          })
        );
        f.inicio.addEventListener("change", () => {
          if (f.fin.value && f.fin.value < f.inicio.value) f.fin.value = f.inicio.value;
        });
        const save = () => {
          el.querySelectorAll(".field.invalid").forEach((x) => x.classList.remove("invalid"));
          const nombre = f.nombre.value.trim();
          let ok = true;
          if (!nombre) {
            f.nombre.closest(".field").classList.add("invalid");
            ok = false;
          }
          if (!f.inicio.value) {
            f.inicio.closest(".field").classList.add("invalid");
            ok = false;
          }
          if (!f.fin.value || f.fin.value < f.inicio.value) {
            f.fin.closest(".field").classList.add("invalid");
            ok = false;
          }
          if (!ok) return toast("Revise los campos marcados", "err");
          const ant = parseAmount(f.anticipo.value);
          const data = {
            nombre,
            destino: f.destino.value.trim(),
            motivo: f.motivo.value.trim(),
            responsable: f.responsable.value.trim(),
            inicio: f.inicio.value,
            fin: f.fin.value,
            anticipo: Number.isFinite(ant) && ant > 0 ? C.round2(ant) : 0,
            color,
            notas: f.notas.value.trim()
          };
          if (t) data.id = t.id;
          const saved = S.upsertTrip(data);
          if (data.responsable && !S.state.settings.responsable) S.updateSettings({ responsable: data.responsable });
          closeLayer(layer);
          toast(t ? "Viaje actualizado" : "Viaje creado");
          if (!t) go(`#/viaje/${saved.id}`);
        };
        el.querySelector("[data-save]").addEventListener("click", save);
        f.addEventListener("submit", (e) => {
          e.preventDefault();
          save();
        });
        const del = el.querySelector("[data-del]");
        if (del)
          del.addEventListener("click", async () => {
            if (await deleteTripFlow(t.id)) closeLayer(layer);
          });
      }
    });
  }

  async function deleteTripFlow(id) {
    const t = S.getTrip(id);
    if (!t) return false;
    const n = S.tripExpenses(id).length;
    const ok = await confirmDialog({
      title: "¿Eliminar este viaje?",
      message: `Se eliminará <b>${esc(t.nombre)}</b>${n ? ` y sus ${plural(n, "gasto", "gastos")} con fotos` : ""}. Esta acción no se puede deshacer. Se recomienda exportarlo antes.`,
      ok: "Eliminar",
      danger: true
    });
    if (!ok) return false;
    await S.deleteTrip(id);
    toast("Viaje eliminado");
    if (parseHash().name === "viaje") go("#/", true);
    return true;
  }

  /* =======================================================
     Hoja: Gasto (crear / editar)
     ======================================================= */
  function openExpenseSheet({ tripId, expenseId, preset = {} }) {
    const ex = expenseId ? S.getExpense(expenseId) : null;
    const trip = S.getTrip(ex ? ex.viajeId : tripId);
    if (!trip) return toast("Seleccione un viaje primero", "err");

    const hoy = S.todayISO();
    const defDate = hoy >= trip.inicio && hoy <= trip.fin ? hoy : hoy > trip.fin ? trip.fin : trip.inicio;
    const st = {
      tipo: ex ? ex.tipo : preset.tipo || "Factura",
      bien: ex ? !!ex.bien : !!preset.bien,
      catTouched: !!ex || !!preset.categoria,
      photo: null,
      photoChanged: false
    };
    const v = ex || {
      fecha: preset.fecha || defDate,
      liquido: preset.liquido || "",
      proveedor: "",
      nit: "",
      nroDoc: "",
      concepto: "",
      pago: "Efectivo",
      categoria: preset.categoria || autoCat(st.tipo) || "alimentacion"
    };

    const body = `<form class="form" id="exp-form" autocomplete="off" novalidate>
      <div class="form-sec">Cálculo de retención</div>
      <label class="field"><span>Tipo de documento</span>
        <select name="tipo" id="f-tipo">${tipoOptions(st.tipo)}</select>
      </label>
      <label class="toggle" id="f-bien-wrap" style="${st.tipo === "Recibo" ? "" : "display:none"}">
        <div><div class="tl">¿Es un bien?</div><div class="ts">Bien: IUE 5% · Servicio: RC-IVA 13%</div></div>
        <input type="checkbox" id="f-bien" ${st.bien ? "checked" : ""} /><span class="switch"></span>
      </label>
      <label class="field"><span>Líquido pagado <em>*</em></span>
        <div class="money-in" id="f-liq-box"><span class="cur">Bs</span><input id="f-liq" name="liquido" inputmode="decimal" placeholder="0,00" value="${esc(amountInputValue(v.liquido))}" /></div>
      </label>
      <section class="card" style="margin:0">
        <div class="card-head"><h3>Resultados</h3></div>
        <div class="card-body flush" id="f-res"></div>
        <div class="card-foot"><div class="words"><div><div class="k">Monto neto en palabras</div><div class="wv" id="f-words">—</div></div></div></div>
      </section>
      <p class="hint" id="f-hint"></p>

      <div class="form-sec">Datos del gasto</div>
      <div class="grid2">
        <label class="field"><span>Fecha <em>*</em></span><input type="date" name="fecha" value="${esc(v.fecha)}" /></label>
        <label class="field"><span>Forma de pago</span><select name="pago">${S.PAGOS.map((p) => `<option ${p === v.pago ? "selected" : ""}>${p}</option>`).join("")}</select></label>
      </div>
      <label class="field"><span>Categoría</span>
        <select name="categoria" id="f-cat">${S.CATEGORIAS.map((c) => `<option value="${c.id}" ${c.id === v.categoria ? "selected" : ""}>${c.label}</option>`).join("")}</select>
      </label>
      <label class="field"><span id="l-prov">Proveedor / beneficiario</span><input name="proveedor" maxlength="120" placeholder="Nombre o razón social" value="${esc(v.proveedor)}" /></label>
      <div class="grid2">
        <label class="field"><span id="l-nit">NIT / CI</span><input name="nit" maxlength="30" inputmode="numeric" value="${esc(v.nit)}" /></label>
        <label class="field"><span id="l-doc">N° documento</span><input name="nroDoc" maxlength="40" value="${esc(v.nroDoc)}" /></label>
      </div>
      <label class="field"><span>Concepto / detalle</span><textarea name="concepto" maxlength="300" placeholder="Ej. Almuerzo equipo técnico, pasaje La Paz – Oruro…">${esc(v.concepto)}</textarea></label>

      <div class="form-sec">Comprobante</div>
      <div class="photo-box" id="f-photo"></div>
      <input type="file" accept="image/*" capture="environment" class="file-input" id="f-cam" />
      <input type="file" accept="image/*" class="file-input" id="f-gal" />
    </form>`;

    const foot = ex
      ? `<button class="btn danger icon-only" data-del aria-label="Eliminar gasto">${icon("i-trash")}</button><button class="btn primary" data-save>Guardar cambios</button>`
      : `<button class="btn primary" data-save>${icon("i-check")}Guardar gasto</button>`;

    openSheet({
      title: ex ? "Editar gasto" : "Registrar gasto",
      sub: esc(trip.nombre),
      body,
      foot,
      onMount(el, layer) {
        const f = el.querySelector("#exp-form");
        const $liq = el.querySelector("#f-liq");
        const $bien = el.querySelector("#f-bien");
        const $bienWrap = el.querySelector("#f-bien-wrap");
        const $tipo = el.querySelector("#f-tipo");
        const $cat = el.querySelector("#f-cat");

        const update = () => {
          const liq = parseAmount($liq.value);
          const r = C.calcular(st.tipo, st.bien, Number.isFinite(liq) ? liq : NaN);
          el.querySelector("#f-res").innerHTML = retentionRows(r);
          el.querySelector("#f-words").textContent = Number.isFinite(r.mn) ? C.montoEnPalabras(r.mn) : "—";
          el.querySelector("#f-hint").innerHTML = `${icon("i-info")}<span>${esc(C.buildHint(st.tipo, st.bien))}</span>`;
          const isFac = st.tipo === "Factura" || st.tipo === "Peaje";
          el.querySelector("#l-prov").textContent = isFac ? "Proveedor" : "Beneficiario";
          el.querySelector("#l-nit").textContent = st.tipo === "Factura" ? "NIT del proveedor" : "NIT / CI";
          el.querySelector("#l-doc").textContent =
            st.tipo === "Factura" ? "N° de factura" : st.tipo === "Recibo" ? "N° de recibo" : "N° de documento";
        };

        $liq.addEventListener("input", () => {
          el.querySelector("#f-liq-box").classList.remove("invalid");
          update();
        });
        $bien.addEventListener("change", () => {
          st.bien = $bien.checked;
          update();
        });
        $tipo.addEventListener("change", () => {
          st.tipo = $tipo.value;
          $bienWrap.style.display = st.tipo === "Recibo" ? "" : "none";
          if (st.tipo !== "Recibo") {
            st.bien = false;
            $bien.checked = false;
          }
          if (!st.catTouched) {
            const ac = autoCat(st.tipo);
            if (ac) $cat.value = ac;
          }
          update();
        });
        $cat.addEventListener("change", () => {
          st.catTouched = true;
        });

        // Foto del comprobante
        const $photo = el.querySelector("#f-photo");
        const $cam = el.querySelector("#f-cam");
        const $gal = el.querySelector("#f-gal");
        const drawPhoto = () => {
          $photo.innerHTML = st.photo
            ? `<div class="photo-prev"><img src="${st.photo}" alt="Comprobante" data-view /><button type="button" class="rm" data-rm aria-label="Quitar foto">${icon("i-x")}</button></div>
               <button type="button" class="btn outline sm" data-cam>${icon("i-camera")}Reemplazar</button>
               <button type="button" class="btn outline sm" data-gal>${icon("i-image")}Galería</button>`
            : `<button type="button" class="btn outline" data-cam>${icon("i-camera")}Tomar foto</button>
               <button type="button" class="btn outline" data-gal>${icon("i-image")}Galería</button>`;
          $photo.querySelectorAll("[data-cam]").forEach((b) => b.addEventListener("click", () => $cam.click()));
          $photo.querySelectorAll("[data-gal]").forEach((b) => b.addEventListener("click", () => $gal.click()));
          const rm = $photo.querySelector("[data-rm]");
          if (rm)
            rm.addEventListener("click", () => {
              st.photo = null;
              st.photoChanged = true;
              drawPhoto();
            });
          const im = $photo.querySelector("[data-view]");
          if (im) im.addEventListener("click", () => openViewer(st.photo));
        };
        const onFile = async (inp) => {
          const file = inp.files && inp.files[0];
          inp.value = "";
          if (!file) return;
          try {
            st.photo = await compressImage(file);
            st.photoChanged = true;
            drawPhoto();
          } catch (err) {
            console.error(err);
            toast("No se pudo leer la imagen", "err");
          }
        };
        $cam.addEventListener("change", () => onFile($cam));
        $gal.addEventListener("change", () => onFile($gal));
        drawPhoto();
        if (ex && ex.tieneFoto) {
          S.photos.get(ex.id).then((url) => {
            if (url && !st.photoChanged) {
              st.photo = url;
              drawPhoto();
            }
          });
        }

        update();

        const save = async () => {
          el.querySelectorAll(".invalid").forEach((x) => x.classList.remove("invalid"));
          const liq = parseAmount($liq.value);
          if (!Number.isFinite(liq) || liq <= 0) {
            el.querySelector("#f-liq-box").classList.add("invalid");
            $liq.focus();
            return toast("Ingrese el monto líquido pagado", "err");
          }
          if (!f.fecha.value) {
            f.fecha.closest(".field").classList.add("invalid");
            return toast("Seleccione la fecha", "err");
          }
          const id = ex ? ex.id : S.uid();
          let tieneFoto = ex ? !!ex.tieneFoto : false;
          try {
            if (st.photoChanged) {
              if (st.photo) {
                await S.photos.set(id, st.photo);
                tieneFoto = true;
              } else {
                await S.photos.del(id);
                tieneFoto = false;
              }
            }
          } catch (err) {
            console.error(err);
            toast("No se pudo guardar la foto", "err");
          }
          const saved = S.upsertExpense({
            id,
            viajeId: trip.id,
            fecha: f.fecha.value,
            categoria: $cat.value,
            tipo: st.tipo,
            bien: st.tipo === "Recibo" ? st.bien : false,
            liquido: C.round2(liq),
            proveedor: f.proveedor.value.trim(),
            nit: f.nit.value.trim(),
            nroDoc: f.nroDoc.value.trim(),
            concepto: f.concepto.value.trim(),
            pago: f.pago.value,
            tieneFoto
          });
          closeLayer(layer);
          const iss = S.expenseIssues(saved);
          const outside = saved.fecha < trip.inicio || saved.fecha > trip.fin;
          if (outside) toast("Guardado · la fecha está fuera del viaje", "ok", 3200);
          else if (iss.length)
            toast(`Guardado · ${iss[0].text.toLowerCase()}${iss.length > 1 ? ` (+${iss.length - 1})` : ""}`, "ok", 3200);
          else toast(ex ? "Gasto actualizado" : "Gasto guardado");
        };
        el.querySelector("[data-save]").addEventListener("click", save);
        f.addEventListener("submit", (e) => {
          e.preventDefault();
          save();
        });
        const del = el.querySelector("[data-del]");
        if (del)
          del.addEventListener("click", async () => {
            const ok = await confirmDialog({
              title: "¿Eliminar este gasto?",
              message: `Se eliminará el gasto de <b>Bs ${money(ex.liquido)}</b> y su comprobante.`,
              ok: "Eliminar",
              danger: true
            });
            if (!ok) return;
            await S.deleteExpense(ex.id);
            closeLayer(layer);
            toast("Gasto eliminado");
          });
      }
    });
  }

  function autoCat(tipo) {
    if (tipo === "Peaje") return "peajes";
    if (tipo === "Viatico") return "viaticos";
    return null;
  }

  function compressImage(file, max = 1400, q = 0.72) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.round(img.naturalWidth * s);
        const h = Math.round(img.naturalHeight * s);
        const cv = document.createElement("canvas");
        cv.width = w;
        cv.height = h;
        const ctx = cv.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        resolve(cv.toDataURL("image/jpeg", q));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("imagen inválida"));
      };
      img.src = url;
    });
  }

  /* Selección de viaje (para "Registrar gasto" desde inicio o calculadora) */
  function pickTrip(cb) {
    const active = S.state.trips.filter((t) => t.estado !== "cerrado");
    if (!active.length) {
      confirmDialog({
        title: "Primero cree un viaje",
        message: "Los gastos se registran dentro de un viaje. ¿Desea crear uno ahora?",
        ok: "Crear viaje"
      }).then((ok) => ok && openTripSheet());
      return;
    }
    if (active.length === 1) return cb(active[0].id);
    const ct = S.currentTrip();
    const sorted = active
      .slice()
      .sort((a, b) => (ct && a.id === ct.id ? -1 : ct && b.id === ct.id ? 1 : a.inicio < b.inicio ? 1 : -1));
    openSheet({
      title: "Seleccione el viaje",
      sub: "¿Dónde desea registrar el gasto?",
      body: `<section class="card">${sorted
        .map(
          (t) => `<button class="list-row" data-pick="${t.id}">
          <span class="trip-mark" style="--c:${S.tripColor(t.color)}"></span>
          <div style="min-width:0"><div class="t">${esc(t.nombre)}</div><div class="m"><span>${esc([t.destino, fRange(t.inicio, t.fin)].filter(Boolean).join(" · "))}</span></div></div>
          ${icon("i-chev")}
        </button>`
        )
        .join("")}</section>`,
      onMount(el, layer) {
        el.querySelectorAll("[data-pick]").forEach((b) =>
          b.addEventListener("click", () => {
            closeLayer(layer);
            setTimeout(() => cb(b.dataset.pick), 120);
          })
        );
      }
    });
  }

  /* =======================================================
     Vista: Calculadora
     ======================================================= */
  const calcState = { tipo: "Factura", bien: false, liq: "" };

  function viewCalc() {
    return `${appbar({ overline: "Nativa · Bolivia", title: "Calculadora de retenciones", actions: infoBtn })}
    <div class="view-body">
      ${card({
        title: "Datos del documento",
        body: `<div class="form">
          <label class="field"><span>Tipo de documento</span>
            <select id="c-tipo">${tipoOptions(calcState.tipo)}</select>
          </label>
          <label class="toggle" id="c-bien-wrap" style="${calcState.tipo === "Recibo" ? "" : "display:none"}">
            <div><div class="tl">¿Es un bien?</div><div class="ts">Bien: IUE 5% · Servicio: RC-IVA 13%</div></div>
            <input type="checkbox" id="c-bien" ${calcState.bien ? "checked" : ""} /><span class="switch"></span>
          </label>
          <label class="field"><span>Líquido</span>
            <div class="money-in"><span class="cur">Bs</span><input id="c-liq" inputmode="decimal" placeholder="0,00" value="${esc(calcState.liq)}" /></div>
          </label>
        </div>`
      })}
      <section class="card">
        <div class="card-head"><h3>Resultados</h3><span class="aside" id="c-tipo-lbl"></span></div>
        <div class="card-body flush" id="c-res"></div>
        <div class="card-foot">
          <div class="words">
            <div><div class="k">Monto neto en palabras</div><div class="wv" id="c-words">—</div></div>
            <button class="icon-btn" data-action="copy-words" aria-label="Copiar monto en palabras">${icon("i-copy")}</button>
          </div>
        </div>
      </section>
      <p class="hint" id="c-hint"></p>
      <div class="btn-row mt16">
        <button class="btn outline" data-action="calc-clear">Limpiar</button>
        <button class="btn primary" data-action="calc-save">${icon("i-plus")}Registrar gasto</button>
      </div>
    </div>`;
  }

  function mountCalc() {
    const $liq = document.getElementById("c-liq");
    const $bien = document.getElementById("c-bien");
    const $wrap = document.getElementById("c-bien-wrap");
    const $tipo = document.getElementById("c-tipo");
    const update = () => {
      calcState.liq = $liq.value;
      const liq = parseAmount($liq.value);
      const r = C.calcular(calcState.tipo, calcState.bien, Number.isFinite(liq) ? liq : NaN);
      document.getElementById("c-res").innerHTML = retentionRows(r);
      document.getElementById("c-words").textContent = Number.isFinite(r.mn) ? C.montoEnPalabras(r.mn) : "—";
      document.getElementById("c-hint").innerHTML = `${icon("i-info")}<span>${esc(C.buildHint(calcState.tipo, calcState.bien))}</span>`;
      document.getElementById("c-tipo-lbl").textContent =
        C.tipoLabel(calcState.tipo) + (calcState.tipo === "Recibo" ? (calcState.bien ? " · bien" : " · servicio") : "");
    };
    $liq.addEventListener("input", update);
    $bien.addEventListener("change", () => {
      calcState.bien = $bien.checked;
      update();
    });
    $tipo.addEventListener("change", () => {
      calcState.tipo = $tipo.value;
      $wrap.style.display = calcState.tipo === "Recibo" ? "" : "none";
      if (calcState.tipo !== "Recibo") {
        calcState.bien = false;
        $bien.checked = false;
      }
      update();
    });
    update();
  }

  /* =======================================================
     Vista: Reportes
     ======================================================= */
  const reportState = { scope: "all" };

  function viewReports() {
    const trips = S.state.trips.slice().sort((a, b) => (a.inicio < b.inicio ? 1 : -1));
    if (reportState.scope !== "all" && !S.getTrip(reportState.scope)) reportState.scope = "all";
    const scopeTrips = reportState.scope === "all" ? trips : trips.filter((t) => t.id === reportState.scope);
    const ids = new Set(scopeTrips.map((t) => t.id));
    const ex = S.state.expenses.filter((e) => ids.has(e.viajeId));
    const s = S.sumExpenses(ex);
    const anticipos = C.round2(scopeTrips.reduce((a, t) => a + (Number(t.anticipo) || 0), 0));
    const saldo = C.round2(anticipos - s.liq);

    let html = appbar({ overline: "Análisis", title: "Reportes", actions: infoBtn });
    html += `<div class="view-body">`;

    if (!trips.length) {
      return (
        html +
        `<section class="card"><div class="card-body center"><p class="p muted">Aún no hay viajes para analizar.</p>
        <button class="btn primary mt12" data-action="new-trip">${icon("i-plus")}Crear viaje</button></div></section></div>`
      );
    }

    html += card({
      body: `<label class="field"><span>Alcance del reporte</span>
        <select id="rep-scope">
          <option value="all" ${reportState.scope === "all" ? "selected" : ""}>Todos los viajes (${trips.length})</option>
          ${trips.map((t) => `<option value="${t.id}" ${reportState.scope === t.id ? "selected" : ""}>${esc(t.nombre)}</option>`).join("")}
        </select></label>`
    });

    html += card({
      title: "Resumen",
      aside: `${plural(scopeTrips.length, "viaje", "viajes")} · ${plural(s.n, "gasto", "gastos")}`,
      bodyCls: "flush",
      body: kv([
        { k: "Anticipos recibidos", v: anticipos, dimZero: true },
        { k: "Monto neto (bruto)", v: s.mn },
        { k: "IT 3%", v: s.it, dimZero: true },
        { k: "IUE bien 5%", v: s.iue, dimZero: true },
        { k: "RC - IVA 13%", v: s.rciva, dimZero: true },
        { k: "Total retención", v: s.total, strong: true, cls: "total" },
        { k: "Líquido pagado", v: s.liq, strong: true },
        { k: saldo < 0 ? "Saldo a reembolsar" : "Saldo a devolver", v: Math.abs(saldo), strong: true, cls: saldo < 0 ? "neg" : "pos" }
      ])
    });

    html += chartCard(scopeTrips, ex);
    html += barsCard(
      "Por categoría",
      S.CATEGORIAS.map((c) => ({ label: c.label, color: c.color, s: S.sumExpenses(ex.filter((e) => e.categoria === c.id)) })),
      s.liq
    );
    const tipoColors = { Factura: "#1D4E89", Peaje: "#2A8A9E", Recibo: "#B7791F", Viatico: "#2F855A", Planilla: "#6B5BB5", DJ: "#556273" };
    html += barsCard(
      "Por tipo de documento",
      C.TIPOS.map((t) => ({ label: t.label, color: tipoColors[t.id], s: S.sumExpenses(ex.filter((e) => e.tipo === t.id)) })),
      s.liq
    );

    html += card({
      title: reportState.scope === "all" ? "Exportar todos los viajes" : "Exportar este viaje",
      body: `<div class="export-opts">
        <button class="export-opt" data-action="rep-xlsx"><span class="file-ic xls">XLS</span><span><b>Excel</b><small>.xlsx con formato</small></span></button>
        <button class="export-opt" data-action="rep-csv"><span class="file-ic csv">CSV</span><span><b>CSV</b><small>Separado por “;”</small></span></button>
      </div>`
    });
    html += `</div>`;
    return html;
  }

  function chartCard(scopeTrips, ex) {
    if (!ex.length) return "";
    const cols = [];
    let title;
    if (scopeTrips.length === 1) {
      const t = scopeTrips[0];
      title = "Gasto por día";
      const by = S.groupBy(ex, (e) => e.fecha);
      let n = 0;
      for (let d = t.inicio; d <= t.fin && n < 21; d = S.addDays(d, 1), n++) {
        cols.push({ label: String(S.parseISO(d).getDate()), v: S.sumExpenses(by.get(d) || []).liq });
      }
    } else {
      title = "Gasto por mes";
      const now = new Date();
      for (let k = 5; k >= 0; k--) {
        const m = new Date(now.getFullYear(), now.getMonth() - k, 1);
        const key = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}`;
        cols.push({ label: MES_C[m.getMonth()], v: S.sumExpenses(ex.filter((e) => e.fecha.startsWith(key))).liq });
      }
    }
    const max = Math.max(...cols.map((c) => c.v), 1);
    return card({
      title,
      aside: `máx. Bs ${money(max)}`,
      body: `<div class="vchart">${cols
        .map(
          (c) => `<div class="col" title="Bs ${money(c.v)}"><div class="b"><i style="height:${Math.max(1.5, (c.v / max) * 100).toFixed(1)}%;${c.v ? "" : "opacity:.25"}"></i></div><span>${c.label}</span></div>`
        )
        .join("")}</div>`
    });
  }

  /* =======================================================
     Vista: Ajustes
     ======================================================= */
  function viewSettings() {
    const st = S.state.settings;
    const nT = S.state.trips.length;
    const nE = S.state.expenses.length;
    return `${appbar({ overline: "Preferencias", title: "Ajustes", actions: infoBtn })}
    <div class="view-body">
      <div id="install-slot"></div>
      ${card({
        title: "Datos para la rendición",
        body: `<p class="p muted" style="font-size:13px">Se usan por defecto en nuevos viajes y en los archivos exportados.</p>
          <div class="form mt12" id="set-form">
            <label class="field"><span>Responsable</span><input name="responsable" maxlength="80" placeholder="Nombre completo" value="${esc(st.responsable)}" /></label>
            <label class="field"><span>Cargo / unidad</span><input name="cargo" maxlength="80" placeholder="Ej. Técnico de campo" value="${esc(st.cargo)}" /></label>
            <label class="field"><span>Organización</span><input name="organizacion" maxlength="80" placeholder="Ej. Nativa" value="${esc(st.organizacion)}" /></label>
          </div>`
      })}
      ${card({
        title: "Apariencia",
        body: `<label class="field"><span>Tema</span>
          <select id="set-tema">
            <option value="claro" ${st.tema !== "oscuro" ? "selected" : ""}>Claro (institucional)</option>
            <option value="oscuro" ${st.tema === "oscuro" ? "selected" : ""}>Oscuro</option>
          </select></label>`
      })}

      <div class="sec-head"><h2>Datos y respaldo</h2><span class="muted" style="font-size:12.5px">${plural(nT, "viaje", "viajes")} · ${plural(nE, "gasto", "gastos")}</span></div>
      <section class="card">
        <button class="set-item" data-action="rep-xlsx-all"><span class="si">${icon("i-table")}</span><span><div class="st">Exportar todo a Excel</div><div class="ss">Viajes, gastos y categorías (.xlsx)</div></span>${icon("i-chev")}</button>
        <button class="set-item" data-action="rep-csv-all"><span class="si">${icon("i-file")}</span><span><div class="st">Exportar todo a CSV</div><div class="ss">Todos los gastos en un archivo</div></span>${icon("i-chev")}</button>
        <button class="set-item" data-action="backup"><span class="si">${icon("i-download")}</span><span><div class="st">Crear respaldo</div><div class="ss">Archivo .json con datos y fotos</div></span>${icon("i-chev")}</button>
        <button class="set-item" data-action="restore"><span class="si">${icon("i-upload")}</span><span><div class="st">Restaurar respaldo</div><div class="ss">Reemplaza los datos actuales (también sirve para traer los datos de la app Android)</div></span>${icon("i-chev")}</button>
        <div class="set-item"><span class="si">${icon("i-lock")}</span><span><div class="st">Almacenamiento en este dispositivo</div><div class="ss" id="storage-info">Consultando…</div></span><span></span></div>
      </section>
      <input type="file" accept="application/json,.json" class="file-input" id="restore-input" />

      <div class="sec-head"><h2>Acerca de</h2></div>
      <section class="card">
        <button class="set-item" data-action="info"><span class="si">${icon("i-info")}</span><span><div class="st">Información y créditos</div><div class="ss">Nativa · Buckdi · reglas de cálculo</div></span>${icon("i-chev")}</button>
        <div class="set-item"><span class="si">${icon("i-check")}</span><span><div class="st">Versión</div><div class="ss">RDC ${VERSION} · ${isStandalone() ? "app instalada" : "web"} · funciona sin conexión</div></span><span></span></div>
      </section>

      <div class="sec-head"><h2>Zona de riesgo</h2></div>
      <section class="card">
        <button class="set-item" data-action="wipe" style="--c:var(--err)"><span class="si">${icon("i-trash")}</span><span><div class="st" style="color:var(--err)">Borrar todos los datos</div><div class="ss">Elimina viajes, gastos y fotos</div></span>${icon("i-chev")}</button>
      </section>
    </div>`;
  }

  function mountSettings() {
    const f = document.getElementById("set-form");
    let timer;
    f.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        S.updateSettings({
          responsable: f.querySelector("[name=responsable]").value.trim(),
          cargo: f.querySelector("[name=cargo]").value.trim(),
          organizacion: f.querySelector("[name=organizacion]").value.trim()
        });
      }, 350);
    });
    document.getElementById("set-tema").addEventListener("change", (e) => {
      S.updateSettings({ tema: e.target.value });
      applyTheme();
    });
    const inp = document.getElementById("restore-input");
    inp.addEventListener("change", async () => {
      const file = inp.files && inp.files[0];
      inp.value = "";
      if (!file) return;
      const ok = await confirmDialog({
        title: "¿Restaurar respaldo?",
        message: "Los viajes y gastos actuales se reemplazarán por los del archivo.",
        ok: "Restaurar",
        danger: true
      });
      if (!ok) return;
      try {
        await S.importBackup(await file.text());
        applyTheme();
        toast("Respaldo restaurado");
        render();
      } catch (err) {
        toast(err.message || "Archivo inválido", "err");
      }
    });
    paintInstall();
    paintStorage();
  }

  async function paintStorage() {
    const el = document.getElementById("storage-info");
    if (!el) return;
    const info = await S.storageInfo();
    const parts = [];
    if (info.persisted === true) parts.push("Persistente");
    else if (info.persisted === false) parts.push("El navegador podría liberarlo si falta espacio: cree respaldos");
    if (Number.isFinite(info.usage)) parts.push(`${fmtBytes(info.usage)} usados`);
    el.textContent = parts.length ? parts.join(" · ") : "Datos guardados solo en este dispositivo";
  }

  /* =======================================================
     Instalación (PWA)
     ======================================================= */
  let installEvt = null;

  function paintInstall() {
    const slot = document.getElementById("install-slot");
    if (!slot) return;
    if (isStandalone()) {
      slot.innerHTML = "";
      return;
    }
    if (installEvt) {
      slot.innerHTML = `<section class="card install-card"><button class="set-item" data-action="install">
        <span class="si">${icon("i-download")}</span>
        <span><div class="st">Instalar RDC</div><div class="ss">Acceso desde la pantalla de inicio y uso sin conexión</div></span>${icon("i-chev")}
      </button></section>`;
      return;
    }
    if (E.isIOS()) {
      slot.innerHTML = `<section class="card install-card"><button class="set-item" data-action="install-ios">
        <span class="si">${icon("i-share")}</span>
        <span><div class="st">Instalar en iPhone / iPad</div><div class="ss">Compartir → “Agregar a inicio”</div></span>${icon("i-chev")}
      </button></section>`;
      return;
    }
    slot.innerHTML = "";
  }

  async function doInstall() {
    if (!installEvt) return;
    const evt = installEvt;
    installEvt = null;
    evt.prompt();
    try {
      const r = await evt.userChoice;
      if (r && r.outcome === "accepted") toast("RDC se está instalando");
    } catch (e) {
      /* ignore */
    }
    paintInstall();
  }

  function openIOSInstall() {
    openSheet({
      title: "Instalar en iPhone / iPad",
      sub: "Desde Safari",
      body: `<section class="card"><div class="card-body">
        <ol class="steps">
          <li><b>1</b><span>Abra esta página en <strong>Safari</strong>.</span></li>
          <li><b>2</b><span>Toque el botón <strong>Compartir</strong> ${icon("i-share", "inline-ic")} en la barra inferior.</span></li>
          <li><b>3</b><span>Elija <strong>“Agregar a inicio”</strong> y confirme con <strong>Agregar</strong>.</span></li>
        </ol>
        <p class="hint mt12">${icon("i-info")}<span>La app quedará en la pantalla de inicio y funcionará sin conexión.</span></p>
      </div></section>`
    });
  }

  /* =======================================================
     Hoja: Información
     ======================================================= */
  function openInfo() {
    const body = `
      <a class="brand-card" href="https://nativabolivia.org" target="_blank" rel="noopener" aria-label="Sitio web de Nativa">
        <span class="brand-logo"><img src="img/nativa.webp" alt="Nativa · Naturaleza Tierra y Vida" /></span>
        <span class="brand-link">nativabolivia.org${icon("i-external")}</span>
      </a>
      <a class="brand-card dev mt12" href="https://buck-di.com" target="_blank" rel="noopener" aria-label="Sitio web de Buckdi">
        <span class="dev-row">
          <span class="dev-by">Desarrollado por</span>
          <span class="dev-logo"><img src="img/buckdi-logo.webp" alt="Buckdi" /></span>
        </span>
        <span class="brand-link">buck-di.com${icon("i-external")}</span>
      </a>
      <section class="card mt12"><div class="card-body">
        <div class="app-badge">
          <div class="app-mark">${appMark()}</div>
          <div><div style="font-weight:700;font-size:17px">RDC · Rendición de viajes</div><div class="muted" style="font-size:13px">Gestión de viajes, gastos y retenciones</div></div>
        </div>
        <p class="p mt12">Registre los gastos de cada viaje con su retención calculada automáticamente, adjunte la foto del comprobante y exporte la rendición en Excel o CSV. La aplicación señala los días sin registros, los datos faltantes y el saldo del anticipo.</p>
      </div></section>

      ${card({
        title: "Cálculo de retenciones",
        bodyCls: "flush0",
        body: `<table class="rules">
          <thead><tr><th>Tipo</th><th>Monto neto</th><th>Retenciones</th></tr></thead>
          <tbody>
            <tr><td>Factura / Peaje</td><td>= líquido</td><td>Sin retención</td></tr>
            <tr><td>Recibo (servicio)</td><td>líquido ÷ 0,84</td><td>IT 3% · RC-IVA 13%</td></tr>
            <tr><td>Recibo (bien)</td><td>líquido ÷ 0,92</td><td>IT 3% · IUE 5%</td></tr>
            <tr><td>Viático</td><td>líquido ÷ 0,87</td><td>RC-IVA 13%</td></tr>
            <tr><td>Planilla / DJ</td><td>líquido ÷ 0,84</td><td>IT 3% · RC-IVA 13%</td></tr>
          </tbody>
        </table>`,
        foot: `<p class="hint">${icon("i-info")}<span>El IT se obtiene por diferencia para que la suma cuadre exactamente con el líquido pagable.</span></p>`
      })}

      ${card({
        title: "Controles automáticos",
        bodyCls: "flush0",
        body: [
          ["warn", "i-cal", "Días del viaje sin gastos registrados"],
          ["info", "i-camera", "Gastos sin foto del comprobante"],
          ["warn", "i-file", "NIT, N° de factura, beneficiario o concepto faltantes"],
          ["error", "i-alert", "Gastos que superan el anticipo"],
          ["ok", "i-lock", "Viajes terminados pendientes de cierre"]
        ]
          .map(([c, ic, t]) => `<div class="issue ${c}"><span class="ic">${icon(ic)}</span><span>${t}</span></div>`)
          .join("")
      })}

      <p class="center muted mt16" style="font-size:12.5px;line-height:1.6">Desarrollado por <b style="color:var(--text-2)">Buckdi</b><br/>Nativa · Buckdi © ${new Date().getFullYear()} · v${VERSION}</p>`;
    openSheet({ title: "Información", sub: "Acerca de RDC", body });
  }

  function appMark() {
    return `<svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M8 4h16a2 2 0 0 1 2 2v22l-3-2-3 2-3-2-3 2-3-2-3 2V6a2 2 0 0 1 2-2z" fill="#ffffff"/>
      <rect x="10" y="9" width="12" height="2.4" rx="1.2" fill="#2F855A"/>
      <rect x="10" y="14" width="9" height="2.4" rx="1.2" fill="#B7791F"/>
      <rect x="10" y="19" width="6" height="2.4" rx="1.2" fill="#C0503A"/>
    </svg>`;
  }

  /* =======================================================
     Exportación
     ======================================================= */
  async function doExport(kind, target) {
    try {
      let file;
      if (Array.isArray(target)) {
        if (!target.length) return toast("No hay viajes para exportar", "err");
        file = kind === "csv" ? E.allCsv(target) : E.allXlsx(target);
      } else {
        file = kind === "csv" ? E.tripCsv(target) : E.tripXlsx(target);
      }
      const saved = await E.saveFile(file);
      if (saved.canShare) openSavedSheet(saved);
      else toast(`Descargado: ${saved.filename}`);
    } catch (err) {
      console.error(err);
      toast(`No se pudo exportar: ${err.message || err}`, "err", 4000);
    }
  }

  function openSavedSheet(saved) {
    const ext = saved.filename.split(".").pop().toLowerCase();
    const cls = ext === "csv" ? "csv" : ext === "json" ? "json" : "xls";
    openSheet({
      title: "Archivo generado",
      sub: saved.where ? `Guardado en ${saved.where}` : "Listo para compartir",
      body: `<section class="card"><div class="card-body" style="display:flex;gap:12px;align-items:center">
          <span class="file-ic ${cls}" style="width:44px;height:44px">${ext.toUpperCase().slice(0, 4)}</span>
          <div style="min-width:0"><div style="font-weight:700;word-break:break-all">${esc(saved.filename)}</div>
          <div class="muted" style="font-size:12.5px;margin-top:2px">${
            saved.where
              ? `Carpeta: ${esc(saved.where)}. Use Compartir para enviarlo por WhatsApp, correo o Drive.`
              : "Use Compartir para guardarlo en Archivos o enviarlo por WhatsApp o correo."
          }</div></div>
        </div></section>`,
      foot: `${
        saved.downloaded
          ? `<button class="btn outline" data-close-x>Cerrar</button>`
          : `<button class="btn outline" data-dl>${icon("i-download")}Descargar</button>`
      }<button class="btn primary" data-share>${icon("i-share")}Compartir</button>`,
      onMount(el, layer) {
        const x = el.querySelector("[data-close-x]");
        if (x) x.addEventListener("click", () => closeLayer(layer));
        const dl = el.querySelector("[data-dl]");
        if (dl)
          dl.addEventListener("click", () => {
            E.download(saved);
            closeLayer(layer);
            toast(`Descargado: ${saved.filename}`);
          });
        el.querySelector("[data-share]").addEventListener("click", async () => {
          const r = await E.shareFile(saved);
          if (r === "ok") closeLayer(layer);
          else if (r === "error") toast("No se pudo compartir el archivo", "err");
        });
      }
    });
  }

  function exportChooser(trip) {
    openSheet({
      title: "Exportar rendición",
      sub: esc(trip.nombre),
      body: `<section class="card">
        <button class="set-item" data-k="xlsx"><span class="si">${icon("i-table")}</span><span><div class="st">Excel (.xlsx)</div><div class="ss">Resumen + detalle con formato y totales</div></span>${icon("i-chev")}</button>
        <button class="set-item" data-k="csv"><span class="si">${icon("i-file")}</span><span><div class="st">CSV</div><div class="ss">Detalle de gastos separado por “;”</div></span>${icon("i-chev")}</button>
      </section>`,
      onMount(el, layer) {
        el.querySelectorAll("[data-k]").forEach((b) =>
          b.addEventListener("click", () => {
            closeLayer(layer);
            doExport(b.dataset.k, trip);
          })
        );
      }
    });
  }

  async function doBackup() {
    try {
      const json = await S.exportBackup();
      const saved = await E.saveFile({
        blob: new Blob([json], { type: "application/json" }),
        filename: `RDC_respaldo_${E.stamp()}.json`
      });
      if (saved.canShare) openSavedSheet(saved);
      else toast("Respaldo descargado");
    } catch (err) {
      console.error(err);
      toast("No se pudo crear el respaldo", "err");
    }
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (e2) {
        ok = false;
      }
      ta.remove();
      return ok;
    }
  }

  /* =======================================================
     Acciones (delegación)
     ======================================================= */
  const actions = {
    info: openInfo,
    install: doInstall,
    "install-ios": openIOSInstall,
    "new-trip": () => openTripSheet(),
    "edit-trip": (el) => openTripSheet(el.dataset.id),
    "go-home": () => go("#/", true),
    "quick-exp": () => pickTrip((id) => openExpenseSheet({ tripId: id })),
    "add-exp": (el) => {
      const t = S.getTrip(el.dataset.id);
      if (t && t.estado === "cerrado") return toast("El viaje está cerrado. Reábralo para agregar gastos.", "err");
      openExpenseSheet({ tripId: el.dataset.id, preset: { fecha: el.dataset.date } });
    },
    "edit-exp": (el) => openExpenseSheet({ expenseId: el.dataset.id }),
    "export-trip": (el) => {
      const t = S.getTrip(el.dataset.id);
      if (t) exportChooser(t);
    },
    "exp-csv": (el) => doExport("csv", S.getTrip(el.dataset.id)),
    "exp-xlsx": (el) => doExport("xlsx", S.getTrip(el.dataset.id)),
    "toggle-trip": async (el) => {
      const t = S.getTrip(el.dataset.id);
      if (!t) return;
      if (t.estado !== "cerrado") {
        const sm = S.tripSummary(t);
        const pend = sm.issues.filter((i) => i.code !== "cerrar").length;
        const ok = await confirmDialog({
          title: "¿Cerrar el viaje?",
          message: pend
            ? `Aún hay <b>${plural(pend, "observación", "observaciones")}</b> pendientes. Puede cerrarlo igual y reabrirlo después.`
            : "No se podrán agregar más gastos hasta que lo reabra.",
          ok: "Cerrar viaje"
        });
        if (!ok) return;
        S.upsertTrip({ id: t.id, estado: "cerrado" });
        toast("Viaje cerrado");
      } else {
        S.upsertTrip({ id: t.id, estado: "activo" });
        toast("Viaje reabierto");
      }
    },
    "delete-trip": (el) => deleteTripFlow(el.dataset.id),
    "copy-words": async () => {
      const txt = document.getElementById("c-words").textContent;
      if (!txt || txt === "—") return toast("Primero ingrese un monto", "err");
      toast((await copyText(txt)) ? "Monto en palabras copiado" : "No se pudo copiar");
    },
    "calc-clear": () => {
      calcState.liq = "";
      const i = document.getElementById("c-liq");
      i.value = "";
      i.dispatchEvent(new Event("input"));
      i.focus();
    },
    "calc-save": () => {
      const liq = parseAmount(calcState.liq);
      if (!Number.isFinite(liq) || liq <= 0) return toast("Ingrese un monto válido", "err");
      pickTrip((id) =>
        openExpenseSheet({
          tripId: id,
          preset: { tipo: calcState.tipo, bien: calcState.bien, liquido: liq, categoria: autoCat(calcState.tipo) || undefined }
        })
      );
    },
    "rep-csv": () => doExport("csv", reportTrips()),
    "rep-xlsx": () => doExport("xlsx", reportTrips()),
    "rep-csv-all": () => doExport("csv", S.state.trips.slice()),
    "rep-xlsx-all": () => doExport("xlsx", S.state.trips.slice()),
    backup: doBackup,
    restore: () => document.getElementById("restore-input").click(),
    wipe: async () => {
      const ok = await confirmDialog({
        title: "¿Borrar todos los datos?",
        message: "Se eliminarán todos los viajes, gastos y fotos de este dispositivo. Cree un respaldo antes si lo necesita.",
        ok: "Borrar todo",
        danger: true
      });
      if (!ok) return;
      await S.clearAll();
      toast("Datos eliminados");
      render();
    }
  };

  function reportTrips() {
    if (reportState.scope === "all") return S.state.trips.slice();
    const t = S.getTrip(reportState.scope);
    return t ? t : S.state.trips.slice();
  }

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const fn = actions[el.dataset.action];
    if (!fn) return;
    e.preventDefault();
    fn(el, e);
  });

  document.addEventListener("change", (e) => {
    if (e.target && e.target.id === "rep-scope") {
      reportState.scope = e.target.value;
      render(true);
    }
  });

  // Mantener visible el campo enfocado cuando aparece el teclado
  document.addEventListener("focusin", (e) => {
    const t = e.target;
    if (!t.matches || !t.matches("input:not([type=checkbox]), textarea")) return;
    setTimeout(() => {
      try {
        t.scrollIntoView({ block: "center", behavior: "smooth" });
      } catch (err) {
        /* ignore */
      }
    }, 320);
  });

  /* =======================================================
     Tema (y color de la barra del sistema)
     ======================================================= */
  function applyTheme() {
    const dark = S.state.settings.tema === "oscuro";
    if (dark) document.documentElement.setAttribute("data-theme", "dark");
    else document.documentElement.removeAttribute("data-theme");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#0F2640" : "#0F2C4C");
  }

  /* =======================================================
     PWA: historial (botón atrás), instalación y actualizaciones
     ======================================================= */
  function setupHistory() {
    window.addEventListener("popstate", () => {
      // Fin de un history.back() hecho por la app al cerrar una capa
      if (pendingBack) {
        pendingBack = false;
        guard = false;
        if (deferredNav) {
          const n = deferredNav;
          deferredNav = null;
          navigate(n.hash, n.replace);
        } else if (layers.length) {
          armGuard(); // se abrió otra capa mientras se cerraba la anterior
        }
        return;
      }
      // Atrás del sistema con una hoja/diálogo abierto: cerrarlo
      if (guard) {
        guard = false;
        if (layers.length) {
          closeTop("history");
          if (layers.length) armGuard();
        }
      }
    });

    window.addEventListener("hashchange", () => {
      while (layers.length) closeTop("nav");
      if (!pendingBack) guard = false;
      render();
    });
  }

  function setupInstall() {
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      installEvt = e;
      paintInstall();
    });
    window.addEventListener("appinstalled", () => {
      installEvt = null;
      paintInstall();
      toast("RDC instalada en este dispositivo");
    });
  }

  function setupServiceWorker() {
    if (!("serviceWorker" in navigator) || !/^https?:$/.test(location.protocol)) return;
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || reloading) return;
      reloading = true;
      location.reload();
    });
    const offerUpdate = (w) =>
      toastAction("Nueva versión de RDC disponible", "Actualizar", () => w.postMessage("SKIP_WAITING"));
    navigator.serviceWorker
      .register("sw.js")
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener("statechange", () => {
            if (nw.state === "installed" && navigator.serviceWorker.controller) offerUpdate(nw);
          });
        });
        // Buscar actualizaciones al volver a la app
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") reg.update().catch(() => {});
        });
      })
      .catch((err) => console.warn("Service worker no registrado", err));
  }

  /* =======================================================
     Arranque
     ======================================================= */
  async function start() {
    await S.load();
    applyTheme();
    S.onChange(refresh);
    setupHistory();
    setupInstall();
    render();
    setupServiceWorker();
    S.requestPersist();
  }

  start();
})();
