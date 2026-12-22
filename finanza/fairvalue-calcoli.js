/* fAIrvalue sul web: i calcoli.
   Solo funzioni pure: niente DOM, niente memoria del browser, niente rete.
   Usato da fairvalue.js nel browser e da strumenti/fairvalue_test.js con node. */
(function (root) {
  'use strict';

  /* Valori di lavoro. NON sono dati di mercato: l'interfaccia li mostra sempre
     come esempio o come ipotesi da cambiare. */
  var IPOTESI = {
    multiploEsempio: { lo: 4, base: 5.5, hi: 7 },
    tassoEsempio: 10,
    imposte: { IT: 27.9, CH: 15 },          // IT: IRES 24% + IRAP 3,9% ordinarie. CH: ipotesi, varia per cantone
    sconto: { poco: 2, medio: 5, molto: 10 }, // punti percentuali
    anni: 5,
    passoTasso: 1,       // caso basso e alto: tasso +1 e -1
    passoCrescita: 0.5   // caso basso e alto: crescita -0,5 e +0,5
  };

  /* ---------- Lettura dei numeri ---------- */

  // tipo: 'importo' | 'decimale' (percentuali, multipli)
  function leggi(grezzo, tipo) {
    var s = String(grezzo == null ? '' : grezzo).trim();
    if (!s) return { vuoto: true, ok: false, v: null };
    s = s.toLowerCase().replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/[\u2212\u2013\u2014]/g, '-').replace(/[\u2018\u2019\u00b4`]/g, "'");
    var neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    s = s.replace(/^([tkm])\s?(?:chf|eur|€)\s*(.*)$/, '$2 $1').replace(/([\d\s][tkm])(?:chf|eur)\.?$/, '$1');   // TCHF 850, 850 kCHF
    s = s.replace(/€|\beuro?s?\b|\bchf\b|\bfranchi\b|\bfrancs?\b|\bfranken\b|\bfrancos?\b|\bsfr\b\.?|\bfr\.?(?=\s|\d|$)/g, ' ');
    if (tipo === 'decimale') s = s.replace(/%|×|\bvolte\b|\btimes\b|\bfois\b|\bmal\b|\bveces\b|x\s*$/g, ' ');
    s = s.trim().replace(/[.,]\s*-+$/, '');           // 1'200.-
    var mol = 1;
    var u = s.match(/^(.*?[\d.,'])\s*(milion[ei]|millions?|million(?:en)?|mill[oó]n|millones|mln|mio|m|migliaia|mila|mille|thousand|tausend|tsd|tds|miles|mil|k|t)\.?$/);
    if (u) { mol = /^(milion|mill?[ió]o?n|millones|mln|mio|m$)/.test(u[2]) ? 1e6 : 1e3; s = u[1]; }
    s = s.replace(/\s+/g, '');
    if (/^-/.test(s)) { neg = !neg; s = s.slice(1); } else if (/^\+/.test(s)) s = s.slice(1);
    else if (/\d-$/.test(s)) { neg = !neg; s = s.slice(0, -1); }
    var no = { vuoto: false, ok: false, v: null };
    if (!/^[\d.,']*\d[\d.,']*$/.test(s)) return no;

    s = s.replace(/'/g, '');
    var punti = (s.match(/\./g) || []).length, virgole = (s.match(/,/g) || []).length;
    if (punti && virgole) {                           // l'ultimo segno è il decimale, come nell'app
      var dec = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',', migl = dec === '.' ? ',' : '.';
      if (s.split(dec).length > 2) return no;
      if (!gruppi(s.split(dec)[0], migl)) return no;
      s = s.split(migl).join('').replace(dec, '.');
    } else if (punti + virgole > 1) {
      var g = punti ? '.' : ',';
      if (!gruppi(s, g)) return no;
      s = s.split(g).join('');
    } else if (punti + virgole === 1) {
      var p = s.split(/[.,]/);
      var migliaia = tipo !== 'decimale' && mol !== 1e6 && p[1].length === 3 && /^[1-9]\d{0,2}$/.test(p[0]);
      s = migliaia ? p.join('') : p.join('.');
    }
    var v = Number(s);
    if (!isFinite(v)) return no;
    v = v * mol;
    if (tipo !== 'decimale') v = Math.round(v * 100) / 100;
    else v = Math.round(v * 1e6) / 1e6;
    return { vuoto: false, ok: true, v: neg && v ? -v : v, unita: mol !== 1 };
  }
  function gruppi(s, sep) {
    var p = s.split(sep);
    return /^\d{1,3}$/.test(p[0]) && p.slice(1).every(function (x) { return /^\d{3}$/.test(x); });
  }

  // Numero sospettosamente piccolo: proponi migliaia o milioni
  function proposte(letto, soglia) {
    if (!letto.ok || letto.unita) return [];
    var a = Math.abs(letto.v);
    if (!a || a >= soglia) return [];
    if (a % 1) return a < 100 ? [letto.v * 1e6] : [letto.v * 1e3];
    return a < 50 ? [letto.v * 1e3, letto.v * 1e6] : [letto.v * 1e3];
  }

  /* ---------- Metodi ---------- */

  function ebitdaRettificato(ebitda, rettifiche) {
    return rettifiche.reduce(function (t, r) { return t + (r.v || 0); }, ebitda);
  }

  // Multipli in ordine; un solo valore vale più o meno un punto
  function multipli(lo, hi, base) {
    if (lo == null && hi == null) return null;
    var unico = false;
    if (lo == null || hi == null) {
      var u = lo == null ? hi : lo;
      unico = true; lo = Math.max(0, u - 1); hi = u + 1;
      if (base == null) base = u;
    }
    if (lo > hi) { var t = lo; lo = hi; hi = t; }
    var fuori = base != null && (base < lo || base > hi);
    if (base == null || fuori) base = (lo + hi) / 2;
    return { lo: lo, base: base, hi: hi, unico: unico, baseFuori: fuori };
  }

  // Flussi previsti da poche ipotesi: crescita costante
  function pianoDaIpotesi(p) {
    var righe = [], prec = p.ebitda, circ = p.circolante || 0;
    for (var i = 1; i <= p.anni; i++) {
      var e = prec * (1 + p.crescita / 100);
      var imp = p.imposteImporto != null
        ? (p.ebitdaBilancio > 0 ? p.imposteImporto * Math.max(0, e) / p.ebitdaBilancio : p.imposteImporto)
        : Math.max(0, e - p.ammortamenti) * p.aliquota / 100;
      var dc = circ * p.crescita / 100;
      righe.push(riga(e, imp, p.investimenti, dc));
      prec = e; circ += dc;
    }
    return righe;
  }
  function riga(e, imposte, investimenti, dCirc) {
    return { ebitda: e, imposte: imposte, investimenti: investimenti, circolante: dCirc, flusso: e - imposte - investimenti - dCirc };
  }

  // r e g in percentuale. Restituisce null se r <= g
  function dcf(flussi, r, g) {
    r /= 100; g /= 100;
    if (!flussi.length || r - g < 1e-9 || r <= -1) return null;
    var att = 0, n = flussi.length;
    flussi.forEach(function (f, i) { att += f / Math.pow(1 + r, i + 1); });
    var vt = flussi[n - 1] * (1 + g) / (r - g), vtAtt = vt / Math.pow(1 + r, n);
    return { flussi: att, terminale: vt, terminaleAttuale: vtAtt, valore: att + vtAtt, quotaTerminale: vtAtt / (att + vtAtt) };
  }

  function sensibilita(flussi, r, g) {
    var rr = [-2, -1, 0, 1, 2].map(function (d) { return r + d; });
    var gg = [-1, -0.5, 0, 0.5, 1].map(function (d) { return g + d; });
    return { tassi: rr, crescite: gg, celle: rr.map(function (a) {
      return gg.map(function (b) { var x = a > 0 ? dcf(flussi, a, b) : null; return x ? x.valore : null; });
    }) };
  }

  function dcfCasi(flussi, r, g) {
    var h = IPOTESI;
    if (r - h.passoTasso - (g + h.passoCrescita) < 0.5) return { stato: 'tassoVicino' };
    var b = dcf(flussi, r, g), l = dcf(flussi, r + h.passoTasso, g - h.passoCrescita), a = dcf(flussi, r - h.passoTasso, g + h.passoCrescita);
    if (flussi[flussi.length - 1] <= 0 || b.valore <= 0 || l.valore <= 0) return { stato: 'negativo', base: b };
    return { stato: 'ok', lo: l.valore, b: b.valore, hi: a.valore, base: b };
  }

  function posizioneNetta(debiti, liquidita, altri) {
    return (altri || []).reduce(function (t, x) { return t + (x || 0); }, (debiti || 0) - (liquidita || 0));
  }

  /* ---------- Tutto insieme ----------
     i = { ebitda, rettifiche:[{id,v}], multipli:{lo,base,hi}|null, dcf:{stato,lo,b,hi,...}|null, dcfConta:bool,
           pesoMultipli:0..100|null, sconti:[{id,p}], debitiNoti:bool, debiti, liquidita, altriDebiti:[n],
           circolante:n (effettivo - normale), beni:n|null } */
  function valuta(i) {
    var o = { stato: 'vuoto', beni: i.beni };
    if (i.ebitda == null) return o;
    var e = o.ebitda = ebitdaRettificato(i.ebitda, i.rettifiche || []);
    var m = null, d = null;
    if (e > 0 && i.multipli) m = { lo: e * i.multipli.lo, b: e * i.multipli.base, hi: e * i.multipli.hi };
    if (i.dcf && i.dcf.stato === 'ok') d = { lo: i.dcf.lo, b: i.dcf.b, hi: i.dcf.hi };
    o.multipli = m; o.dcf = d;

    var conta = d && (i.dcfConta || i.pesoMultipli != null);
    var pm;
    if (m && conta) pm = i.pesoMultipli != null ? i.pesoMultipli : 50;
    else if (m) pm = 100;
    else if (conta) pm = 0;
    else { o.stato = e <= 0 ? 'ebitdaNegativo' : 'senzaMultiplo'; return o; }
    o.pesoMultipli = pm;
    o.distanza = m && d ? Math.abs(m.b - d.b) / Math.min(m.b, d.b) : null;

    o.sconto = Math.min(100, (i.sconti || []).reduce(function (t, x) { return t + (x.p || 0); }, 0));
    o.netti = i.debitiNoti ? posizioneNetta(i.debiti, i.liquidita, i.altriDebiti) : null;
    o.circolante = i.circolante || 0;
    ['lo', 'b', 'hi'].forEach(function (k) {
      var lordo = ((m ? m[k] : 0) * pm + (d && pm < 100 ? d[k] : 0) * (100 - pm)) / 100;
      var imp = lordo * (1 - o.sconto / 100);
      o[k] = { lordo: lordo, impresa: imp, capitale: o.netti == null ? null : imp - o.netti + o.circolante };
    });
    var campo = o.netti == null ? 'impresa' : 'capitale';
    o.tipo = campo;
    o.intervallo = { lo: o.lo[campo], b: o.b[campo], hi: o.hi[campo] };
    o.stato = 'ok';
    if (o.intervallo.hi <= 0) o.stato = 'debitiOltre';
    o.pesano = fattori(i, o);
    return o;
  }

  // Quanto sposta il caso base ciascun fattore, dal più pesante
  function fattori(i, o) {
    var k = o.pesoMultipli / 100, s = 1 - o.sconto / 100, f = [];
    if (o.multipli && k) f.push({ id: 'multiplo', v: (o.multipli.hi - o.multipli.lo) * k * s });
    if (o.dcf && k < 1) f.push({ id: 'tasso', v: (o.dcf.hi - o.dcf.lo) * (1 - k) * s });
    if (o.multipli && k) (i.rettifiche || []).forEach(function (r) {
      if (r.v) f.push({ id: 'rettifica', rif: r.id, v: r.v * i.multipli.base * k * s });
    });
    (i.sconti || []).forEach(function (x) { if (x.p) f.push({ id: 'sconto', rif: x.id, v: -o.b.lordo * x.p / 100 }); });
    if (o.netti) f.push({ id: 'debiti', v: -o.netti });
    if (o.netti != null && o.circolante) f.push({ id: 'circolante', v: o.circolante });
    return f.sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v); });
  }

  // Arrotonda come si direbbe a voce: nessuno vale 4.803.591
  function tondo(v) {
    var a = Math.abs(v), p = a >= 1e7 ? 1e5 : a >= 1e6 ? 1e4 : a >= 1e5 ? 1e3 : 100;
    return Math.round(v / p) * p || 0;
  }

  /* ---------- Scrittura dei numeri ---------- */

  function separatori(lingua, valuta) {
    var d = lingua === 'en' ? '.' : ',';
    if (valuta === 'CHF') return { m: '\u2019', d: d };
    return { m: lingua === 'en' ? ',' : lingua === 'fr' ? '\u202f' : '.', d: d };
  }
  function numero(v, dec, lingua, valuta) {
    var s = separatori(lingua, valuta), x = Math.abs(v).toFixed(dec).split('.');
    var neg = v < 0 && Number(Math.abs(v).toFixed(dec)) !== 0;
    return (neg ? '\u2212' : '') + x[0].replace(/\B(?=(\d{3})+(?!\d))/g, s.m) + (x[1] ? s.d + x[1] : '');
  }
  function importo(v, lingua, valuta) {
    var dec = Math.abs(v) < 1000 && Math.abs(v * 100 % 100) > 0.5 ? 2 : 0;
    var n = numero(v, dec, lingua, valuta);
    if (valuta === 'CHF') return 'CHF\u00a0' + n;
    return lingua === 'en' ? n.replace(/^(\u2212?)/, '$1€') : n + '\u00a0€';
  }
  // 5 -> "5", 5.5 -> "5,5"
  function breve(v, lingua, max) {
    var t = String(Number(v.toFixed(max == null ? 2 : max)));
    return (lingua === 'en' ? t : t.replace('.', ',')).replace('-', '\u2212');
  }

  var api = { IPOTESI: IPOTESI, leggi: leggi, proposte: proposte, ebitdaRettificato: ebitdaRettificato, multipli: multipli,
    pianoDaIpotesi: pianoDaIpotesi, riga: riga, dcf: dcf, dcfCasi: dcfCasi, sensibilita: sensibilita, posizioneNetta: posizioneNetta,
    valuta: valuta, tondo: tondo, numero: numero, importo: importo, breve: breve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FVCalcoli = api;
})(this);
