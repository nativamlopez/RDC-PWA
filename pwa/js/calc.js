/* =========================================================
   RDC · Lógica de retenciones (portada de la calculadora
   original, mismas fórmulas y redondeos)
   ========================================================= */
(function (global) {
  "use strict";

  const TIPOS = [
    { id: "Factura", label: "Factura" },
    { id: "Peaje", label: "Peaje" },
    { id: "Recibo", label: "Recibo" },
    { id: "Viatico", label: "Viático" },
    { id: "Planilla", label: "Planilla" },
    { id: "DJ", label: "DJ" }
  ];

  function tipoLabel(id) {
    const t = TIPOS.find((x) => x.id === id);
    return t ? t.label : id;
  }

  function round2(x) {
    const n = Number(x);
    if (!Number.isFinite(n)) return NaN;
    return Math.round(n * 100) / 100;
  }

  /**
   * Devuelve [montoNeto, IT, IUE, RC-IVA, totalRetencion, liquidoPagable]
   * Igual que la calculadora original.
   */
  function calcularMontos({ tipo, bien, liquido }) {
    const liq = Number(liquido);

    if (!Number.isFinite(liq) || liq < 0) {
      return [NaN, NaN, NaN, NaN, NaN, NaN];
    }

    if (tipo === "Factura" || tipo === "Peaje") {
      const mn = liq;
      return [mn, 0, 0, 0, 0, mn];
    }

    if (tipo === "Recibo") {
      let mn, it, iue, rciva, total;

      if (bien === "SI") {
        mn = round2(liq / 0.92);
        iue = round2(mn * 0.05);
        rciva = round2(mn * 0);
        it = mn - iue - rciva - liq;
        total = it + iue + rciva;
      } else {
        mn = round2(liq / 0.84);
        iue = round2(mn * 0);
        rciva = round2(mn * 0.13);
        it = mn - iue - rciva - liq;
        total = it + iue + rciva;
      }

      return [round2(mn), round2(it), round2(iue), round2(rciva), round2(total), round2(liq)];
    }

    if (tipo === "Viatico" || tipo === "Viático") {
      const mn = round2(liq / 0.87);
      const rciva = round2(mn * 0.13);
      const total = rciva;
      return [round2(mn), 0, 0, round2(rciva), round2(total), round2(liq)];
    }

    if (tipo === "Planilla" || tipo === "DJ") {
      const mn = round2(liq / 0.84);
      const rciva = round2(mn * 0.13);
      const iue = 0;
      const it = mn - iue - rciva - liq;
      const total = it + iue + rciva;
      return [round2(mn), round2(it), round2(iue), round2(rciva), round2(total), round2(liq)];
    }

    return [NaN, NaN, NaN, NaN, NaN, NaN];
  }

  /** Versión con nombres: { mn, it, iue, rciva, total, liq } */
  function calcular(tipo, bien, liquido) {
    const [mn, it, iue, rciva, total, liq] = calcularMontos({
      tipo,
      bien: bien ? "SI" : "NO",
      liquido
    });
    return { mn, it, iue, rciva, total, liq };
  }

  /** Formato boliviano fijo: 1.234,56 (siempre agrupa miles) */
  function money(n) {
    const x = Number(n);
    if (!Number.isFinite(x)) return "—";
    const r = Math.round((x + (x >= 0 ? Number.EPSILON : -Number.EPSILON)) * 100) / 100;
    const neg = r < 0;
    const [i, d] = Math.abs(r).toFixed(2).split(".");
    return (neg ? "-" : "") + i.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + d;
  }

  /* ---------- Número a palabras (ES) ---------- */
  function twoDigits(n) {
    return String(n).padStart(2, "0");
  }

  // "UNO" -> "UN" / "VEINTIUNO" -> "VEINTIÚN" antes de MIL, MILLONES o la moneda
  function apocope(s) {
    return s.replace(/VEINTIUNO$/, "VEINTIÚN").replace(/\bUNO$/, "UN");
  }

  function toWordsES_int(n) {
    n = Math.floor(Math.abs(n));
    if (n === 0) return "CERO";

    const unidades = ["", "UNO", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE"];
    const especiales = {
      10: "DIEZ", 11: "ONCE", 12: "DOCE", 13: "TRECE", 14: "CATORCE", 15: "QUINCE",
      16: "DIECISÉIS", 17: "DIECISIETE", 18: "DIECIOCHO", 19: "DIECINUEVE",
      20: "VEINTE", 21: "VEINTIUNO", 22: "VEINTIDÓS", 23: "VEINTITRÉS", 24: "VEINTICUATRO",
      25: "VEINTICINCO", 26: "VEINTISÉIS", 27: "VEINTISIETE", 28: "VEINTIOCHO", 29: "VEINTINUEVE"
    };
    const decenas = ["", "", "", "TREINTA", "CUARENTA", "CINCUENTA", "SESENTA", "SETENTA", "OCHENTA", "NOVENTA"];
    const centenas = ["", "CIENTO", "DOSCIENTOS", "TRESCIENTOS", "CUATROCIENTOS", "QUINIENTOS", "SEISCIENTOS", "SETECIENTOS", "OCHOCIENTOS", "NOVECIENTOS"];

    function menosDe100(x) {
      if (x < 10) return unidades[x];
      if (x in especiales) return especiales[x];
      const d = Math.floor(x / 10);
      const u = x % 10;
      return u === 0 ? decenas[d] : `${decenas[d]} Y ${unidades[u]}`;
    }

    function menosDe1000(x) {
      if (x === 0) return "";
      if (x === 100) return "CIEN";
      const c = Math.floor(x / 100);
      const r = x % 100;
      const a = c ? centenas[c] : "";
      const b = r ? menosDe100(r) : "";
      return [a, b].filter(Boolean).join(" ").trim();
    }

    if (n >= 1000000) {
      const m = Math.floor(n / 1000000);
      const rest = n % 1000000;
      const mm = m === 1 ? "UN MILLÓN" : `${apocope(toWordsES_int(m))} MILLONES`;
      const rr = rest ? toWordsES_int(rest) : "";
      return [mm, rr].filter(Boolean).join(" ").trim();
    }

    if (n >= 1000) {
      const t = Math.floor(n / 1000);
      const rest = n % 1000;
      const tt = t === 1 ? "MIL" : `${apocope(menosDe1000(t))} MIL`;
      const rr = rest ? menosDe1000(rest) : "";
      return [tt, rr].filter(Boolean).join(" ").trim();
    }

    return menosDe1000(n);
  }

  function montoEnPalabras(monto) {
    const x = Number(monto);
    if (!Number.isFinite(x)) return "—";

    const red = Math.round((x + Number.EPSILON) * 100) / 100;
    const abs = Math.abs(red);
    let entero = Math.floor(abs);
    let cent = Math.round((abs - entero) * 100);
    if (cent === 100) {
      entero += 1;
      cent = 0;
    }

    let palabras = toWordsES_int(entero);
    palabras = apocope(palabras);

    const cents = `${twoDigits(cent)}/100`;
    const moneda = entero === 1 ? "BOLIVIANO" : "BOLIVIANOS";
    const signo = red < 0 ? "MENOS " : "";
    return `${signo}${palabras} ${cents} ${moneda}`.trim();
  }

  function buildHint(tipo, bien) {
    if (tipo === "Recibo") {
      return bien
        ? "Recibo (bien): MN = líquido ÷ 0,92 · IT 3% · IUE 5%."
        : "Recibo (servicio): MN = líquido ÷ 0,84 · IT 3% · RC-IVA 13%.";
    }
    if (tipo === "Viatico" || tipo === "Viático") return "Viático: MN = líquido ÷ 0,87 · RC-IVA 13%.";
    if (tipo === "Planilla") return "Planilla: MN = líquido ÷ 0,84 · IT 3% · RC-IVA 13%.";
    if (tipo === "DJ") return "DJ: MN = líquido ÷ 0,84 · IT 3% · RC-IVA 13%.";
    return "Factura / Peaje: MN = líquido · sin retenciones.";
  }

  global.RUVCalc = {
    TIPOS,
    tipoLabel,
    round2,
    calcularMontos,
    calcular,
    money,
    montoEnPalabras,
    buildHint
  };
})(window);
