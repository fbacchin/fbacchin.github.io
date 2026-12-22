/* fAIrvalue sul web: percorso guidato. I calcoli stanno in fairvalue-calcoli.js.
   Tutto resta nel browser: nessuna richiesta di rete, bozza in localStorage («fairvalue-bozza»).
   Testi: t(italiano, inglese). Per aggiungere una lingua: codice in LINGUE e un argomento in più in ogni t(). */
(function () {
  'use strict';

  var CONFIG = {
    // Passi riservati all'app: esempio [2, 3, 4, 6, 7]. Vuoto = tutto aperto.
    // Vale per gli approfondimenti; le tre domande del primo intervallo restano aperte.
    passiBloccati: [],
    linkApp: { it: '/FairValue', en: '/en/FairValue' }
  };

  var C = window.FVCalcoli, I = C.IPOTESI;
  var LINGUE = ['it', 'en'];
  var lingua = document.documentElement.lang === 'it' ? 'it' : 'en';
  var CHIAVE = 'fairvalue-bozza';
  var app = document.getElementById('app'), lato = document.getElementById('lato'), barra = document.getElementById('barra'), foglio = document.getElementById('foglio');

  function t() { var a = arguments[LINGUE.indexOf(lingua)]; return a == null ? arguments[1] : a; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

  /* ================= Bozza ================= */

  function vuota() { return { v: 1, cc: null, cur: 'EUR', f: {}, c: {}, fatto: {}, foto: null, nota: null }; }
  function carica() {
    try {
      var b = JSON.parse(localStorage.getItem(CHIAVE));
      if (b && b.v === 1 && b.f && b.c && b.fatto) return b;
    } catch (e) {}
    return null;
  }
  var st = carica() || vuota(), esempio = false, memoriaOk = true;
  function salva() {
    if (esempio) return;
    try { localStorage.setItem(CHIAVE, JSON.stringify(st)); memoriaOk = true; } catch (e) { memoriaOk = false; }
  }
  function cancella() {
    try { localStorage.removeItem(CHIAVE); } catch (e) {}
    st = vuota(); esempio = false;
  }

  // La stessa azienda di esempio delle schermate dell'app
  function aziendaEsempio() {
    var s = vuota();
    s.cc = 'IT';
    s.f = {
      ebitda: '900.000', mlo: '5', mhi: '7', deb: '900.000', liq: '200.000',
      titPaga: '300.000', titCosta: '150.000', spese: '30.000', utOut: '0', utIn: '80.000',
      p1e: '1.000.000', p1t: '250.000', p1i: '150.000', p1c: '50.000',
      p2e: '1.075.000', p2t: '270.000', p2i: '130.000', p2c: '50.000',
      p3e: '1.150.000', p3t: '290.000', p3i: '110.000', p3c: '50.000',
      r: '10', g: '2', pn: '2.500.000', wclienti: '5', peso: '60',
      nome: t('Azienda di esempio', 'Example company'), motivoPeso: t('Buoni comparabili', 'Good comparables'),
      titNota: t('Titolare pagato sopra il mercato', 'Owner paid above market'), speseNota: t('Auto del titolare', 'Owner\'s car'), utNota: t('Plusvalenza straordinaria', 'One-off gain')
    };
    s.c = { em: 'so', tit: 'si', fam: 'no', spese: 'si', aff: 'no', ut: 'si', altro: 'no', fut: 'piano', anni: 3,
      wtitolare: 'no', wclienti: 'medio', wfornitori: 'no', wmargini: 'no', wconti: 'no', wrischi: 'no' };
    s.fatto = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 };
    return s;
  }

  /* ================= Numeri ================= */

  var DECIMALI = { mlo: 1, mhi: 1, mbase: 1, r: 1, g: 1, cresc: 1, peso: 1 };
  function tipoDi(k) { return DECIMALI[k] || /^w[a-z]+$/.test(k) && k !== 'wc' && k !== 'wcNorm' ? 'decimale' : 'importo'; }
  function letto(k) { return C.leggi(st.f[k], tipoDi(k)); }
  function num(k) { return letto(k).v; }
  function nonso(k) { return st.c['ns_' + k] === 1; }
  function val(k) { return nonso(k) ? null : num(k); }

  function soldi(v) { return C.importo(v, lingua, st.cur); }
  function soldiT(v) { return soldi(C.tondo(v)); }
  function segno(v) { return (v > 0 ? '+' : '') + soldi(v); }
  function pct(v, d) { return C.breve(v, lingua, d == null ? 1 : d) + '%'; }
  function per(v) { return C.breve(v, lingua) + '×'; }
  function corto(v) {
    var a = Math.abs(v);
    if (a >= 999500) return C.breve(v / 1e6, lingua, a < 2e6 ? 2 : 1) + t(' mln', 'm');
    if (a >= 1000) return C.breve(v / 1e3, lingua, 0) + t(' mila', 'k');
    return C.breve(v, lingua, 0);
  }
  function cortoV(v) {
    if (st.cur === 'CHF') return 'CHF\u00a0' + corto(v);
    return lingua === 'it' ? corto(v) + '\u00a0€' : corto(v).replace(/^(\u2212?)/, '$1€');
  }

  var PUNTI = ['titolare', 'clienti', 'fornitori', 'margini', 'conti', 'rischi'];

  function ebitdaBilancio() {
    var m = st.c.em || 'so';
    if (m === 'so') return num('ebitda');
    if (m === 'ce') return num('ebit') == null || num('amm') == null ? null : num('ebit') + num('amm');
    if (num('utile') == null || num('amm') == null) return null;
    return num('utile') + num('amm') + (num('imposteCe') || 0) + (num('interessi') || 0);
  }
  function rettifiche() {
    var r = [], c = st.c;
    function piu(id, v, nome, nota) { if (v) r.push({ id: id, v: v, nome: nome, nota: st.f[nota] }); }
    if (c.tit === 'si' && num('titPaga') != null && num('titCosta') != null)
      piu('titolare', num('titPaga') - num('titCosta'), t('Compenso del titolare', 'Owner\'s pay'), 'titNota');
    if (c.fam === 'si') piu('familiari', num('fam'), t('Familiari a libro paga', 'Family on the payroll'), 'famNota');
    if (c.spese === 'si') piu('spese', num('spese'), t('Spese personali', 'Personal expenses'), 'speseNota');
    if (c.aff === 'si' && num('affPaga') != null && num('affMerc') != null)
      piu('affitti', num('affPaga') - num('affMerc'), t('Affitti e servizi da parti correlate', 'Related-party rent and services'), 'affNota');
    if (c.ut === 'si') {
      piu('unatantum', num('utOut'), t('Costi una tantum', 'One-off costs'), 'utNota');
      piu('unatantum', -(num('utIn') || 0), t('Ricavi una tantum', 'One-off income'), 'utNota');
    }
    if (c.altro === 'si') for (var i = 1; i <= (c.righe || 1); i++)
      piu('altro', num('av' + i), st.f['an' + i] || t('Altra rettifica', 'Other adjustment'), 'altroNota');
    return r;
  }
  function multiploEsempio() { return nonso('m') && num('mlo') == null && num('mhi') == null; }
  function sconti() {
    return PUNTI.filter(function (p) { return I.sconto[st.c['w' + p]]; }).map(function (p) {
      var x = num('w' + p);
      return { id: p, p: x == null ? I.sconto[st.c['w' + p]] : Math.max(0, x) };
    });
  }
  function anni() { return st.c.anni || I.anni; }
  function ammortamenti() { return (st.c.em === 'ce' || st.c.em === 'ut') ? num('amm') : null; }

  // Flussi di cassa: { righe, stato, note }
  function piano(ebRett) {
    var righe = [], i;
    if (st.c.fut === 'piano') {
      for (i = 1; i <= anni(); i++) {
        if (num('p' + i + 'e') == null) return { stato: 'manca', anno: i };
        righe.push(C.riga(num('p' + i + 'e'), num('p' + i + 't') || 0, num('p' + i + 'i') || 0, num('p' + i + 'c') || 0));
      }
      return { stato: 'ok', righe: righe };
    }
    if (!st.c.fut) return { stato: 'manca' };
    var amm = ammortamenti(), inv = val('inv');
    if (inv == null && nonso('inv')) inv = amm;
    if (inv == null) return { stato: 'mancaInv' };
    var imp = val('imp');
    if (imp == null && !nonso('imp')) return { stato: 'mancaImp' };
    return { stato: 'ok', righe: C.pianoDaIpotesi({
      ebitda: ebRett, ebitdaBilancio: ebitdaBilancio(), crescita: crescita(), anni: anni(),
      imposteImporto: imp, aliquota: I.imposte[st.cc] || I.imposte.IT, ammortamenti: amm == null ? inv : amm,
      investimenti: inv, circolante: val('wc') || 0 }) };
  }
  function crescita() {
    var x = num('cresc');
    if (st.c.fut === 'su') return x == null ? 0 : Math.abs(x);
    if (st.c.fut === 'giu') return x == null ? 0 : -Math.abs(x);
    return 0;
  }
  function tasso() { return val('r') != null ? val('r') : nonso('r') ? I.tassoEsempio : null; }
  function crescitaFinale() { return val('g') != null ? val('g') : nonso('g') ? 0 : null; }

  function beni() {
    if (val('pn') == null) return null;
    return num('pn') + (num('immPiu') || 0) + (num('altPiu') || 0) - (num('nasc') || 0);
  }
  function altriDebiti() { return ['leas', 'soci', 'fact', 'tfr', 'altd'].map(function (k) { return num(k) || 0; }); }
  function circolante() { return val('wc') != null && val('wcNorm') != null ? num('wc') - num('wcNorm') : 0; }

  function conta() {
    var eb = ebitdaBilancio(), ret = rettifiche(), er = eb == null ? null : C.ebitdaRettificato(eb, ret);
    var m = multiploEsempio() ? I.multiploEsempio : C.multipli(num('mlo'), num('mhi'), num('mbase'));
    var p = er == null ? { stato: 'manca' } : piano(er), d = null, r = tasso(), g = crescitaFinale();
    if (p.stato === 'ok' && r != null && g != null) d = C.dcfCasi(p.righe.map(function (x) { return x.flusso; }), r, g);
    var peso = num('peso'), dcfVero = val('r') != null;
    var o = C.valuta({
      ebitda: eb, rettifiche: ret, multipli: m, dcf: d, dcfConta: dcfVero,
      pesoMultipli: peso == null ? null : Math.min(100, Math.max(0, peso)), sconti: sconti(),
      debitiNoti: val('deb') != null, debiti: num('deb'), liquidita: num('liq'), altriDebiti: altriDebiti(),
      circolante: circolante(), beni: beni()
    });
    o.bilancio = eb; o.rett = ret; o.m = m; o.piano = p; o.d = d; o.r = r; o.g = g; o.sc = sconti();
    return o;
  }

  // Tutto ciò che è un'ipotesi o un «non lo so»
  function daVerificare(o) {
    var l = [];
    function piu(testo, dove) { l.push({ testo: testo, dove: dove }); }
    if (multiploEsempio() && o.m) piu(t('Il multiplo è un esempio (da ' + per(I.multiploEsempio.lo) + ' a ' + per(I.multiploEsempio.hi) + '), non un dato del tuo settore', 'The multiple is an example (' + per(I.multiploEsempio.lo) + ' to ' + per(I.multiploEsempio.hi) + '), not a figure for your sector'), 'p2/multiplo2');
    else if (o.m && o.m.unico) piu(t('Hai indicato un solo multiplo: abbiamo usato un punto in meno e uno in più', 'You gave a single multiple: we used one point below and one above'), 'p2/multiplo2');
    if (nonso('deb') || (o.stato === 'ok' && o.netti == null)) piu(t('I debiti non sono ancora sottratti', 'Debts have not been subtracted yet'), 'q/debiti');
    else if (num('deb') != null && num('liq') == null) piu(t('Liquidità non indicata: contata come zero', 'Cash not given: counted as zero'), 'q/debiti');
    var nomi = { tit: [t('Compenso del titolare rispetto al mercato', 'Owner\'s pay against the market'), 'titolare'], fam: [t('Familiari a libro paga', 'Family on the payroll'), 'familiari'], spese: [t('Spese personali in azienda', 'Personal expenses in the company'), 'spese'], aff: [t('Affitti e servizi da parti correlate', 'Related-party rent and services'), 'affitti'], ut: [t('Voci una tantum', 'One-off items'), 'unatantum'] };
    Object.keys(nomi).forEach(function (k) { if (st.c[k] === 'ns') piu(nomi[k][0], 'p1/' + nomi[k][1]); });
    var senza = o.rett.filter(function (r) { return !r.nota; }).length;
    if (senza) piu(senza === 1 ? t('Una rettifica senza prova', 'One adjustment without evidence') : t(senza + ' rettifiche senza prova', senza + ' adjustments without evidence'), 'p1/titolare');
    PUNTI.forEach(function (p) { if (st.c['w' + p] === 'ns' || (st.fatto[5] && !st.c['w' + p])) piu(PD[p].nome, 'p5/w-' + p); });
    if (o.sc.length) piu(t('Gli sconti sono una tua stima, non una statistica', 'The discounts are your own estimate, not a statistic'), 'p5/w-fine');
    if (o.d) {
      if (nonso('r')) piu(t('Tasso di esempio al ' + pct(I.tassoEsempio), 'Example discount rate of ' + pct(I.tassoEsempio)) + (o.pesoMultipli === 100 ? t(': i flussi non entrano nell\'intervallo', ': cash flows are left out of the range') : ''), 'p3/tasso');
      if (st.c.fut !== 'piano') {
        if (nonso('imp')) piu(t('Imposte stimate al ' + pct(I.imposte[st.cc]), 'Tax estimated at ' + pct(I.imposte[st.cc])), 'p3/uscite');
        if (nonso('inv')) piu(t('Investimenti stimati pari agli ammortamenti', 'Investment assumed equal to depreciation'), 'p3/uscite');
        if (st.c.fut === 'ns') piu(t('Utili futuri ipotizzati uguali a oggi', 'Future profit assumed the same as today'), 'p3/futuro');
        if (crescita() > 0 && val('wc') == null) piu(t('Crescita senza circolante: i flussi sono ottimistici', 'Growth with no working capital: the cash flows are flattering'), 'p3/uscite');
      }
      if (o.dcf && o.multipli && num('peso') == null && !nonso('r')) piu(t('Peso dei metodi: metà e metà, come punto di partenza', 'Method weights: half and half, as a starting point'), 'p3/pesi');
    }
    if (nonso('wc') || nonso('wcNorm')) piu(t('Capitale circolante normale', 'Normal working capital'), 'p6/circolante');
    if (nonso('pn')) piu(t('Valore dei beni', 'Value of the assets'), 'p4/beni');
    return l;
  }

  /* ================= Pezzi di pagina ================= */

  var CH = function () { return st.cc === 'CH'; };
  function perPaese(it, ch) { return CH() ? ch : it; }

  // Campo numerico: { k, eti, tec, aiuto, aiutoTit, nonso, neg, unita, soglia, facolt }
  function campo(o) {
    var dec = tipoDi(o.k) === 'decimale', ns = nonso(o.k), u = o.unita || (dec ? '%' : st.cur === 'CHF' ? 'CHF' : '€');
    return '<div class="ft-campo' + (ns ? ' ft-campo--ns' : '') + '">' +
      '<label for="' + o.k + '">' + o.eti + (o.tec ? ' <span class="ft-tec">' + o.tec + '</span>' : '') + (o.facolt ? ' <span class="ft-tec">' + t('facoltativo', 'optional') + '</span>' : '') + '</label>' +
      '<div class="ft-riga">' +
        (o.neg ? '<button type="button" class="ft-segno" data-segno="' + o.k + '" aria-label="' + t('Cambia segno: positivo o negativo', 'Change sign: positive or negative') + '">±</button>' : '') +
        '<input id="' + o.k + '" data-f="' + o.k + '" data-soglia="' + (o.soglia || 1000) + '" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" value="' + esc(ns ? '' : st.f[o.k]) + '" aria-describedby="' + o.k + '-eco"' + (dec ? ' class="ft-corto"' : '') + '>' +
        '<span class="ft-unita" aria-hidden="true">' + u + '</span></div>' +
      '<div class="ft-eco" id="' + o.k + '-eco"></div>' +
      (o.zero && !ns ? '<button type="button" class="ft-ns ft-ns--zero" data-az="zero" data-k="' + o.k + '">' + o.zero + '</button>' : '') +
      (o.nonso ? '<button type="button" class="ft-ns" data-ns="' + o.k + '" aria-pressed="' + ns + '">' + t('Non lo so', 'I don\'t know') + '</button>' + (ns ? '<p class="ft-trattamento">' + o.nonso + '</p>' : '') : '') +
      (o.aiuto ? aiuto(o.aiutoTit || t('Dove lo trovo?', 'Where do I find it?'), o.aiuto) : '') + '</div>';
  }
  function aiuto(tit, testo) { return '<details class="ft-aiuto"><summary>' + tit + '</summary><div>' + testo + '</div></details>'; }
  function testo(k, eti, ph) {
    return '<div class="ft-campo"><label for="' + k + '">' + eti + ' <span class="ft-tec">' + t('facoltativo', 'optional') + '</span></label><input id="' + k + '" data-t="' + k + '" type="text" autocomplete="off" maxlength="' + (/^an/.test(k) ? 40 : 70) + '" class="ft-testo" value="' + esc(st.f[k]) + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '></div>';
  }
  function prova(k) { return testo(k, t('Come lo dimostri?', 'How would you prove it?'), t('Contratto, busta paga, fattura…', 'Contract, payslip, invoice…')); }
  // Scelta: opzioni [valore, testo, nota, avanza]
  function scelta(k, opz, eti) {
    return '<div class="ft-scelte" role="group"' + (eti ? ' aria-label="' + esc(eti) + '"' : ' aria-labelledby="tit"') + '>' + opz.map(function (o) {
      return '<button type="button" data-c="' + k + '" data-v="' + o[0] + '"' + (o[3] ? ' data-vai="1"' : '') + ' aria-pressed="' + (String(k === 'anni' ? anni() : k === 'em' ? st.c.em || 'so' : st.c[k]) === String(o[0])) + '"><span>' + o[1] + '</span>' + (o[2] ? '<small>' + o[2] + '</small>' : '') + '</button>';
    }).join('') + '</div>';
  }
  function nota(html, tipo) { return '<div class="ft-nota' + (tipo ? ' ft-nota--' + tipo : '') + '">' + html + '</div>'; }
  function vivo(id) { return '<div data-vivo="' + id + '" aria-live="polite"></div>'; }

  // Il righello: intervallo su una scala con tacche vere
  function righello(v, op) {
    op = op || {};
    var tutti = [v.lo, v.hi].concat(op.prima ? [op.prima.lo, op.prima.hi] : [], op.beni != null ? [op.beni] : []);
    var min = Math.min.apply(0, tutti), max = Math.max.apply(0, tutti), am = (max - min) || Math.abs(max) || 1;
    var passo = Math.pow(10, Math.floor(Math.log10(am * 1.5 / 4)));
    [1, 2, 2.5, 5, 10].some(function (k) { if (am * 1.5 / (passo * k) <= 5) { passo *= k; return true; } });
    var da = Math.floor((min - am * 0.12) / passo) * passo, a = Math.ceil((max + am * 0.12) / passo) * passo;
    if (min >= 0 && da < 0) da = 0;
    function x(n) { return ((n - da) / (a - da) * 100).toFixed(2) + '%'; }
    var h = '';
    for (var n = da; n <= a + passo / 2; n += passo) h += '<i class="ft-tacca" style="left:' + x(n) + '"><b>' + corto(Math.round(n)) + '</b></i>';
    for (n = da + passo / 2; n < a; n += passo) h += '<i class="ft-tacca ft-tacca--mezza" style="left:' + x(n) + '"></i>';
    function banda(q, cl) { return '<span class="' + cl + '" style="left:' + x(q.lo) + ';width:' + ((q.hi - q.lo) / (a - da) * 100).toFixed(2) + '%"></span>'; }
    return '<div class="ft-righello" aria-hidden="true">' + (op.prima ? banda(op.prima, 'ft-prima') : '') + banda(v, 'ft-banda') +
      '<span class="ft-base" style="left:' + x(v.b) + '"></span>' + (op.beni != null ? '<span class="ft-beni" style="left:' + x(op.beni) + '"></span>' : '') +
      '<div class="ft-scala">' + h + '</div></div>' +
      '<p class="ft-legenda"><span class="ft-l-base">' + t('caso base', 'base case') + ' ' + cortoV(v.b) + '</span>' +
      (op.prima ? '<span class="ft-l-prima">' + t('prima', 'before') + ' ' + estremi(op.prima, cortoV) + '</span>' : '') +
      (op.beni != null ? '<span class="ft-l-beni">' + t('valore dei beni', 'asset value') + ' ' + cortoV(op.beni) + '</span>' : '') + '</p>';
  }
  function chiuso(v) { return { lo: Math.max(0, v.lo), b: Math.max(0, v.b), hi: Math.max(0, v.hi) }; }
  function estremi(v, f) { return f(v.lo) + ' – ' + f(v.hi); }

  // I passaggi dietro il numero
  function conti(o) {
    if (o.bilancio == null) return '';
    var h = '';
    function r(eti, v, dove, cl) {
      var e = dove && !esempio ? '<a href="#/' + dove + '" aria-label="' + t('Modifica', 'Edit') + ': ' + esc(eti.replace(/<[^>]+>/g, '')) + '">' + eti + '</a>' : eti;
      h += '<tr' + (cl ? ' class="' + cl + '"' : '') + '><th scope="row">' + e + '</th><td>' + v + '</td></tr>';
    }
    r(t('EBITDA di bilancio', 'Reported EBITDA'), soldi(o.bilancio), 'q/ebitda');
    o.rett.forEach(function (x) { r(esc(x.nome), segno(x.v), 'p1/' + x.id); });
    if (o.rett.length) r(t('EBITDA rettificato', 'Adjusted EBITDA'), soldi(o.ebitda), null, 'ft-tot');
    if (o.multipli) r(t('Multipli', 'Multiples') + ': × ' + C.breve(o.m.base, lingua) + (multiploEsempio() ? ' (' + t('esempio', 'example') + ')' : ''), soldi(o.multipli.b), multiploEsempio() ? 'q/multiplo' : 'p2/multiplo2');
    if (o.dcf) r(t('Flussi di cassa', 'Cash flows') + (o.pesoMultipli === 100 ? ' (' + t('non contati', 'not counted') + ')' : ''), soldi(o.dcf.b), 'p3/tabella');
    if (o.stato === 'ok' || o.stato === 'debitiOltre') {
      if (o.dcf && o.multipli && o.pesoMultipli < 100) r(t('Media, pesi', 'Average, weights') + ' ' + C.breve(o.pesoMultipli, lingua, 0) + '/' + C.breve(100 - o.pesoMultipli, lingua, 0), soldi(o.b.lordo), 'p3/pesi');
      if (o.sconto) r(t('Punti deboli', 'Weaknesses') + ' −' + pct(o.sconto), soldi(o.b.impresa - o.b.lordo), 'p5/w-fine');
      r(t('Valore dell\'azienda', 'Value of the business') + ' <small>' + t('valore d\'impresa', 'enterprise value') + '</small>', soldi(o.b.impresa), null, 'ft-tot');
      if (o.netti != null) {
        r(o.netti < 0 ? t('Più liquidità netta', 'Plus net cash') : t('Meno debiti netti', 'Less net debt'), segno(-o.netti || 0), 'p6/debiti');
        if (o.circolante) r(t('Circolante rispetto al normale', 'Working capital against normal'), segno(o.circolante), 'p6/circolante');
        r(t('Quanto spetta ai soci', 'What the owners receive') + ' <small>' + t('valore del capitale', 'equity value') + '</small>', soldi(o.b.capitale), null, 'ft-tot');
      }
    }
    return '<table class="ft-conti"><caption>' + (o.stato === 'ok' ? t('Come ci arriviamo, caso base', 'How we get there, base case') : t('I conti fin qui', 'The workings so far')) + '</caption><tbody>' + h + '</tbody></table>' +
      (o.stato === 'ok' ? '<p class="ft-piccolo">' + t('Il caso basso e quello alto seguono gli stessi passaggi', 'The low and high cases follow the same steps') + (o.multipli ? t(', con il multiplo a ' + per(o.m.lo) + ' oppure a ' + per(o.m.hi), ', with the multiple at ' + per(o.m.lo) + ' or ' + per(o.m.hi)) : '') +
        (o.dcf && o.pesoMultipli < 100 ? t('; nei flussi il tasso si sposta di 1 punto, la crescita finale di mezzo punto', '; in the cash flows the rate moves by 1 point and the final growth by half a point') : '') + '. ' + t('Gli importi in evidenza sono arrotondati.', 'Headline amounts are rounded.') + '</p>' : '');
  }

  /* ================= Percorsi ================= */

  function percorso(f) {
    var o;
    if (f === 'q') return ebitdaBilancio() != null && conta().ebitda <= 0 ? ['ebitda', 'beni'] : ['ebitda', 'multiplo', 'debiti'];
    if (f === 'p1') return ['titolare', 'familiari', 'spese', 'affitti', 'unatantum', 'altro'];
    if (f === 'p2') return ['multiplo2'];
    if (f === 'p3') return ['futuro', st.c.fut === 'piano' ? 'piano' : 'uscite', 'tasso', 'tabella'].concat((o = conta()).multipli && (!o.d || o.d.stato === 'ok') ? ['pesi'] : []);
    if (f === 'p4') return ['beni'];
    if (f === 'p5') return PUNTI.map(function (p) { return 'w-' + p; }).concat(['w-fine']);
    if (f === 'p6') return ['debiti', 'dimenticati', 'circolante'].concat(pesiServono() ? ['pesi'] : []);
    if (f === 'p7') return ['riepilogo'];
    return [];
  }
  function pesiServono() { var o = conta(); return !!(o.multipli && o.dcf); }

  var PASSI = {
    p1: { n: 1, tit: t('Ripulisci l\'utile', 'Clean up the profit'), tec: t('EBITDA rettificato', 'adjusted EBITDA'), perche: t('Togli ciò che un nuovo proprietario non pagherebbe, o non incasserebbe.', 'Take out what a new owner would not pay, or would not earn.') },
    p2: { n: 2, tit: t('Precisa il multiplo', 'Pin down the multiple'), tec: t('multipli', 'multiples'), perche: t('Quanto vengono pagate aziende simili alla tua.', 'What companies like yours sell for.') },
    p3: { n: 3, tit: t('Guarda avanti', 'Look ahead'), tec: t('flussi di cassa scontati, DCF', 'discounted cash flow, DCF'), perche: t('Un secondo metodo, basato sul denaro che l\'azienda produrrà.', 'A second method, based on the cash the business will produce.') },
    p4: { n: 4, tit: t('Conta i beni', 'Count the assets'), tec: t('valore patrimoniale', 'asset value'), perche: t('Un riferimento minimo: quanto valgono le cose possedute.', 'A minimum reference: what the things you own are worth.') },
    p5: { n: 5, tit: t('Trova i punti deboli', 'Find the weak points'), tec: t('sconti', 'discounts'), perche: t('Sei domande che un compratore farà di sicuro. Meglio arrivarci prima.', 'Six questions any buyer will ask. Better to get there first.') },
    p6: { n: 6, tit: t('Controlla i debiti', 'Check the debts'), tec: t('debiti netti e circolante', 'net debt and working capital'), perche: t('Leasing, prestiti dei soci, impegni verso i dipendenti: quelli che si dimenticano.', 'Leases, shareholder loans, commitments to staff: the ones people forget.') },
    p7: { n: 7, tit: t('Riepilogo di una pagina', 'One-page summary'), tec: t('stampa o PDF', 'print or PDF'), perche: t('Da portare al tavolo.', 'To take to the table.') }
  };
  function bloccato(f) { return !!PASSI[f] && CONFIG.passiBloccati.indexOf(PASSI[f].n) >= 0; }

  // Punti deboli: nome, domanda, spiegazione, rimedio
  var PD = {
    titolare: { nome: t('Dipendenza dal titolare', 'Reliance on the owner'), q: t('Se ti fermi sei mesi, l\'azienda va avanti?', 'If you stopped for six months, would the business keep going?'),
      d: t('Clienti, prezzi, decisioni tecniche: se passano tutti da te, chi compra teme di comprare un lavoro e non un\'azienda.', 'Customers, prices, technical decisions: if they all go through you, a buyer fears buying a job rather than a business.'),
      si: t('Sì, senza problemi', 'Yes, without trouble'), poco: t('Quasi, con qualche intoppo', 'Mostly, with a few hitches'), medio: t('Con fatica', 'With difficulty'), molto: t('No, si ferma con me', 'No, it stops with me'),
      f: t('Delega le relazioni, scrivi ciò che sai solo tu, metti un secondo nome sui clienti principali. Servono circa due anni.', 'Hand over relationships, write down what only you know, put a second name on the key accounts. Allow about two years.') },
    clienti: { nome: t('Concentrazione dei clienti', 'Customer concentration'), q: t('Se perdi il cliente più grande, quanto male ti fa?', 'If you lost your biggest customer, how badly would it hurt?'),
      d: t('Quando un cliente pesa molto, chi compra teme di acquistare un contratto che può finire.', 'When one customer weighs heavily, a buyer fears paying for a contract that could end.'),
      si: t('Quasi non me ne accorgo', 'I would hardly notice'), poco: t('Un po\', si recupera', 'A little, we would recover'), medio: t('Parecchio', 'Quite a lot'), molto: t('Sarebbe un disastro', 'It would be a disaster'),
      f: t('Prepara i dati su quota di fatturato, durata dei contratti, anni di rapporto. Allunga il contratto se puoi.', 'Prepare the figures on share of sales, contract length, years of relationship. Extend the contract if you can.') },
    fornitori: { nome: t('Dipendenza da fornitori o licenze', 'Reliance on suppliers or licences'), q: t('C\'è un fornitore, una licenza o un\'esclusiva di cui non puoi fare a meno?', 'Is there a supplier, licence or exclusive deal you cannot do without?'),
      d: t('Alcuni contratti si possono sciogliere quando l\'azienda cambia proprietario (clausola di «change of control»).', 'Some contracts can be ended when the company changes hands (a "change of control" clause).'),
      si: t('No, ho alternative', 'No, I have alternatives'), poco: t('Sì, sostituibile in poco tempo', 'Yes, but quick to replace'), medio: t('Sì, sostituirlo è difficile', 'Yes, and hard to replace'), molto: t('Sì, senza non lavoro', 'Yes, I cannot work without it'),
      f: t('Rileggi adesso i contratti importanti, cerca le clausole sul cambio di proprietà.', 'Reread the important contracts now and look for clauses on change of ownership.') },
    margini: { nome: t('Andamento dei margini', 'Margin trend'), q: t('Negli ultimi tre anni, i tuoi margini come sono andati?', 'How have your margins moved over the last three years?'),
      d: t('Un utile in calo o altalenante fa pensare che l\'ultimo anno non si ripeterà.', 'Falling or erratic profit suggests last year may not repeat.'),
      si: t('Stabili o in crescita', 'Stable or growing'), poco: t('Un po\' altalenanti', 'Somewhat up and down'), medio: t('In calo', 'Falling'), molto: t('In forte calo', 'Falling sharply'),
      f: t('Spiega le cause con i numeri: prezzi, materie prime, mix di vendita. Mostra che cosa hai già corretto.', 'Explain the causes with figures: prices, materials, sales mix. Show what you have already put right.') },
    conti: { nome: t('Qualità dei conti', 'Quality of the accounts'), q: t('Un estraneo capirebbe i tuoi conti senza chiederti spiegazioni?', 'Would a stranger understand your accounts without asking you to explain?'),
      d: t('Conti in ritardo o confusi creano dubbi. Il dubbio si paga nel prezzo.', 'Late or confusing accounts create doubt, and doubt is priced in.'),
      si: t('Sì, sono puntuali, chiari', 'Yes, they are timely and clear'), poco: t('Quasi tutto', 'Almost all of them'), medio: t('Servono parecchie spiegazioni', 'They need a lot of explaining'), molto: t('No, sono in disordine', 'No, they are a mess'),
      f: t('Chiudi i conti ogni mese, tieni un file con le rettifiche documentate. Costa poco rispetto a ciò che protegge.', 'Close the books monthly and keep a file of documented adjustments. It costs little compared with what it protects.') },
    rischi: { nome: t('Rischi nascosti', 'Hidden liabilities'), q: t('Ci sono cause, controlli fiscali o garanzie che potrebbero costare?', 'Are there disputes, tax inspections or guarantees that could cost you?'),
      d: t('Fisco, dipendenti, ambiente, garanzie sui prodotti. Se conosci l\'importo, scrivilo invece tra i debiti (passo 6), così non lo conti due volte.', 'Tax, staff, environment, product guarantees. If you know the amount, enter it under debts instead (step 6), so that it is not counted twice.'),
      si: t('No, che io sappia', 'Not that I know of'), poco: t('Qualcosa di piccolo', 'Something small'), medio: t('Qualcosa di serio', 'Something serious'), molto: t('Sì, potrebbe pesare molto', 'Yes, it could weigh heavily'),
      f: t('Dillo tu per primo, con i documenti. Un problema dichiarato si tratta, uno scoperto fa saltare la fiducia.', 'Be the first to say it, with the documents. A disclosed problem is negotiated; a discovered one destroys trust.') }
  };

  /* ================= Schermate =================
     Ognuna: { tit, sotto, corpo, blocca():errore|null } */

  function gate(k, si, no) { return scelta(k, [['no', no, '', 1], ['si', si], ['ns', t('Non lo so', 'I don\'t know'), t('Non cambia il conto, te lo ricordiamo tra le cose da verificare', 'The figures stay as they are; we list it as something to check'), 1]]); }
  function ultimiAnni() { return t('Usa l\'ultimo anno chiuso.', 'Use the last closed year.'); }

  var S = {
    ebitda: function () {
      var m = st.c.em || 'so', h = '';
      h += scelta('em', [['so', t('Conosco l\'EBITDA', 'I know the EBITDA')], ['ce', t('Lo ricavo dal bilancio: due righe', 'Work it out from the accounts: two lines')], ['ut', t('Conosco solo l\'utile finale', 'I only know the final profit')]]);
      if (m === 'so') h += campo({ k: 'ebitda', eti: t('EBITDA dell\'ultimo anno', 'EBITDA for the last year'), neg: 1, soglia: 10000, aiutoTit: t('Che cos\'è l\'EBITDA?', 'What is EBITDA?'),
        aiuto: '<p>' + t('È quanto resta dei ricavi dopo aver pagato merci, personale, affitti e spese, prima di interessi, imposte e ammortamenti. In italiano si chiama anche margine operativo lordo (MOL).', 'It is what is left of sales after paying for goods, staff, rent and expenses, before interest, tax and depreciation.') + '</p><p>' + t('Nel bilancio ufficiale spesso non c\'è una riga con questo nome. Se non lo conosci, scegli «Lo ricavo dal bilancio».', 'Official accounts often have no line with this name. If you do not know it, choose "Work it out from the accounts".') + '</p>' });
      if (m === 'ce') h += campo({ k: 'ebit', eti: perPaese(t('Differenza tra valore e costi della produzione', 'Difference between value and costs of production'), t('Risultato prima di interessi e imposte', 'Result before interest and tax')), tec: perPaese('A − B', 'EBIT'), neg: 1, soglia: 10000,
        aiuto: '<p>' + perPaese(t('È nel conto economico, subito dopo il totale dei costi della produzione (B). Può essere negativa.', 'In the income statement (conto economico), just after the total of production costs (B): "Differenza tra valore e costi della produzione". It can be negative.'), t('È nel conto economico, prima dei costi e ricavi finanziari. Spesso è indicato come EBIT o risultato d\'esercizio.', 'In the income statement, before financial expense and income. Often shown as EBIT or operating result.')) + '</p>' }) +
        campoAmm();
      if (m === 'ut') h += campo({ k: 'utile', eti: t('Utile o perdita dell\'anno', 'Profit or loss for the year'), neg: 1, soglia: 10000, aiuto: '<p>' + perPaese(t('È l\'ultima riga del conto economico, voce 21.', 'The last line of the income statement, item 21 ("Utile dell\'esercizio").'), t('È l\'ultima riga del conto economico: utile o perdita annuale.', 'The last line of the income statement: annual profit or loss.')) + '</p>' }) +
        campo({ k: 'imposteCe', eti: t('Imposte dell\'anno', 'Tax for the year'), aiuto: '<p>' + perPaese(t('Voce 20, imposte sul reddito dell\'esercizio.', 'Item 20, "imposte sul reddito dell\'esercizio".'), t('Voce imposte dirette.', 'The "direct taxes" line.')) + '</p>' }) +
        campo({ k: 'interessi', eti: t('Interessi pagati', 'Interest paid'), aiuto: '<p>' + perPaese(t('Voce C.17, interessi e altri oneri finanziari.', 'Item C.17, "interessi e altri oneri finanziari".'), t('Voce costi finanziari.', 'The "financial expense" line.')) + '</p>' }) + campoAmm();
      h += vivo('ebitda');
      if (m !== 'so') h += aiuto(t('Non ho il bilancio qui', 'I do not have the accounts here'), '<p>' + t('Senza questo numero non possiamo calcolare niente di serio, quindi non inventiamo una cifra. Chiedilo al commercialista: gli bastano due minuti. Quello che hai scritto resta salvato in questo browser.', 'Without this number we cannot work out anything serious, so we will not make one up. Ask your accountant: it takes them two minutes. What you have typed stays saved in this browser.') + '</p><p><a href="' + mailto() + '">' + t('Prepara l\'email per il commercialista', 'Draft the email to your accountant') + '</a></p>');
      h += '<p class="ft-piccolo">' + t('Importi in ' + (st.cur === 'CHF' ? 'franchi' : 'euro') + '.', 'Amounts in ' + (st.cur === 'CHF' ? 'Swiss francs' : 'euros') + '.') + ' <button type="button" class="ft-link" data-az="valuta">' + t('Passa a ' + (st.cur === 'CHF' ? 'euro' : 'franchi'), 'Switch to ' + (st.cur === 'CHF' ? 'euros' : 'Swiss francs')) + '</button></p>';
      return { tit: t('Quanto guadagna l\'azienda in un anno?', 'How much does the business earn in a year?'), sotto: t('Prima di interessi, imposte e ammortamenti: è l\'EBITDA. ', 'Before interest, tax and depreciation: that is EBITDA. ') + ultimiAnni(), corpo: h,
        blocca: function () {
          if (ebitdaBilancio() != null) return null;
          var primo = m === 'so' ? 'ebitda' : m === 'ce' ? (num('ebit') == null ? 'ebit' : 'amm') : (num('utile') == null ? 'utile' : 'amm');
          return [primo, m === 'so' ? t('Scrivi un importo. Se non lo conosci, scegli «Lo ricavo dal bilancio».', 'Enter an amount. If you do not know it, choose "Work it out from the accounts".') : t('Ci serve questo importo. Se è zero, scrivi 0.', 'We need this amount. If it is zero, type 0.')];
        } };
    },
    multiplo: function () {
      return { tit: t('Quante volte questo utile pagherebbe chi compra?', 'How many times that profit would a buyer pay?'),
        sotto: t('Si chiama multiplo. Con un multiplo di 5, un\'azienda che guadagna 200.000 vale un milione.', 'This is called the multiple. At a multiple of 5, a business earning 200,000 is worth one million.'),
        corpo: coppiaMultipli() + '<button type="button" class="ft-ns" data-ns="m" aria-pressed="' + nonso('m') + '">' + t('Non lo so', 'I don\'t know') + '</button>' +
          (nonso('m') ? nota('<p>' + t('Capita a quasi tutti. Intanto ti mostriamo il conto con un multiplo <strong>di esempio</strong>, da ' + C.breve(I.multiploEsempio.lo, 'it') + ' a ' + C.breve(I.multiploEsempio.hi, 'it') + '. Non è un dato del tuo settore: serve solo a farti vedere il meccanismo. Lo cambi quando ne trovi uno vero.', 'That is true of almost everyone. For now we will show the sums with an <strong>example</strong> multiple, from ' + I.multiploEsempio.lo + ' to ' + I.multiploEsempio.hi + '. It is not a figure for your sector: it only shows you how it works. Change it when you find a real one.') + '</p>') : '') + vivo('multiplo') + aiutoMultiplo(),
        blocca: function () { return conta().m || nonso('m') ? controllaMultipli() : ['mlo', t('Scrivi almeno un numero, oppure tocca «Non lo so».', 'Enter at least one number, or tap "I don\'t know".')]; } };
    },
    debiti: function () {
      return { tit: t('Quanti debiti ha l\'azienda, quanto ha in banca?', 'How much does the business owe, and how much is in the bank?'),
        sotto: t('Chi compra toglie i debiti dal prezzo, poi aggiunge la liquidità. Quello che resta va ai soci.', 'A buyer takes debts off the price and adds the cash. What is left goes to the owners.'),
        corpo: campo({ k: 'deb', eti: t('Debiti con banche e finanziatori', 'Debts to banks and lenders'), tec: t('debiti finanziari', 'financial debt'), soglia: 10000, zero: t('Nessun debito', 'No debts'),
            nonso: t('Va bene. Ti mostriamo il valore dell\'azienda <strong>prima dei debiti</strong>. Ai soci andrà di meno, se ce ne sono.', 'That is fine. We will show the value of the business <strong>before debts</strong>. The owners will receive less if there are any.'),
            aiuto: '<p>' + perPaese(t('Nello stato patrimoniale, passivo, lettera D: voci 1 e 2 (obbligazioni), 3 (soci per finanziamenti), 4 (banche), 5 (altri finanziatori). Non contare fornitori, dipendenti.', 'In the balance sheet, liabilities, letter D: items 1 and 2 (bonds), 3 (shareholder loans), 4 (banks), 5 (other lenders). Leave out suppliers and staff.'), t('A bilancio, tra i passivi: debiti onerosi a breve e a lungo termine. Non contare i debiti per forniture.', 'In the balance sheet, under liabilities: short-term and long-term interest-bearing liabilities. Leave out trade creditors.')) + '</p><p>' + t('Leasing, prestiti dei soci e altri debiti che si dimenticano li vediamo dopo, al passo 6.', 'Leases, shareholder loans and other debts people forget come later, in step 6. Do not enter them twice.') + '</p>' }) +
          (nonso('deb') ? '' : campo({ k: 'liq', eti: t('Soldi in cassa e in banca', 'Cash and bank balances'), tec: t('liquidità', 'cash'), soglia: 10000, aiuto: '<p>' + perPaese(t('Stato patrimoniale, attivo, voce C.IV, disponibilità liquide.', 'Balance sheet, assets, item C.IV, "disponibilità liquide".'), t('A bilancio, prima voce dell\'attivo circolante: liquidità.', 'Balance sheet, first line of current assets: cash and cash equivalents.')) + '</p>' })) + vivo('debiti'),
        blocca: function () { return nonso('deb') || num('deb') != null ? null : ['deb', t('Scrivi un importo (0 se non ce ne sono), oppure tocca «Non lo so».', 'Enter an amount (0 if there are none), or tap "I don\'t know".')]; } };
    },

    titolare: function () {
      return { tit: t('Il tuo compenso è quello che pagheresti a un direttore?', 'Is your pay what you would pay a manager to do your job?'),
        sotto: t('Un nuovo proprietario dovrà pagare qualcuno al tuo posto, a prezzo di mercato.', 'A new owner will have to pay someone in your place, at the market rate.'),
        corpo: gate('tit', t('No, è diverso, o non mi pago', 'No, it is different, or I take no pay'), t('Sì, più o meno', 'Yes, more or less')) + (st.c.tit === 'si' ?
          campo({ k: 'titPaga', eti: t('Quanto ti paga l\'azienda in un anno', 'What the business pays you in a year'), aiuto: '<p>' + t('Costo totale per l\'azienda, contributi compresi. Se prendi solo dividendi scrivi 0: i dividendi non sono un costo.', 'Total cost to the business, including social charges. If you only take dividends, type 0: dividends are not a cost.') + ' ' + perPaese(t('Di solito è tra i servizi (B.7) o il personale (B.9).', 'Usually under services (B.7) or staff (B.9).'), t('Di solito è nei costi del personale.', 'Usually under staff costs.')) + '</p>' }) +
          campo({ k: 'titCosta', eti: t('Quanto costerebbe un direttore al tuo posto', 'What a manager in your place would cost'), aiutoTit: t('Come lo stimo?', 'How do I estimate it?'), aiuto: '<p>' + t('Pensa a chi dovresti assumere per fare davvero tutto quello che fai. Un consulente del lavoro o una società di selezione ti danno una cifra. Tieni conto del costo pieno, non del netto.', 'Think of who you would have to hire to do everything you really do. A payroll adviser or recruiter can give you a figure. Use the full cost, not take-home pay.') + '</p>' }) + prova('titNota') : '') + vivo('titolare') };
    },
    familiari: function () {
      return { tit: t('Paghi familiari che un nuovo proprietario non terrebbe?', 'Do you pay family members a new owner would not keep?'), sotto: t('Conta solo chi non andrebbe sostituito. Se il lavoro lo fanno davvero, il costo resta.', 'Only count people who would not need replacing. If they really do the work, the cost stays.'),
        corpo: gate('fam', t('Sì', 'Yes'), t('No', 'No')) + (st.c.fam === 'si' ? campo({ k: 'fam', eti: t('Quanto costano in un anno', 'What they cost in a year'), aiuto: '<p>' + t('Costo totale, contributi compresi, dalle buste paga dell\'anno.', 'Total cost including social charges, from the year\'s payslips.') + '</p>' }) + prova('famNota') : '') + vivo('familiari') };
    },
    spese: function () {
      return { tit: t('L\'azienda paga spese tue, personali?', 'Does the business pay for things that are personal to you?'), sotto: t('Auto, viaggi, casa, abbonamenti: spese che spariscono con un altro proprietario.', 'Cars, travel, a home, subscriptions: costs that disappear under another owner.'),
        corpo: gate('spese', t('Sì', 'Yes'), t('No', 'No')) + (st.c.spese === 'si' ? campo({ k: 'spese', eti: t('Quanto, in un anno', 'How much in a year'), aiutoTit: t('Quanto metto?', 'How much should I put?'), aiuto: '<p>' + t('Solo ciò che sapresti documentare. Una rettifica debole fa dubitare anche di quelle buone.', 'Only what you could document. One weak adjustment casts doubt on the good ones.') + '</p>' }) + prova('speseNota') : '') + vivo('spese') };
    },
    affitti: function () {
      return { tit: t('Paghi affitti o servizi a te stesso o alla famiglia?', 'Do you pay rent or services to yourself or your family?'), sotto: t('Per esempio il capannone di una tua immobiliare. Contano al prezzo di mercato.', 'For example premises owned by your own property company. They count at the market price.'),
        corpo: gate('aff', t('Sì, a un prezzo diverso dal mercato', 'Yes, at a price different from the market'), t('No, oppure a prezzo di mercato', 'No, or at the market price')) + (st.c.aff === 'si' ? campo({ k: 'affPaga', eti: t('Quanto paga oggi l\'azienda in un anno', 'What the business pays today in a year') }) +
          campo({ k: 'affMerc', eti: t('Quanto pagherebbe a un estraneo', 'What it would pay a stranger'), aiutoTit: t('Come lo stimo?', 'How do I estimate it?'), aiuto: '<p>' + t('Guarda gli annunci per spazi simili nella stessa zona, o chiedi a un\'agenzia.', 'Look at listings for similar premises in the area, or ask an agent.') + '</p>' }) + prova('affNota') : '') + vivo('affitti') };
    },
    unatantum: function () {
      return { tit: t('Nell\'ultimo anno è successo qualcosa di irripetibile?', 'Did anything happen last year that will not repeat?'), sotto: t('Una causa, un incendio, la vendita di un macchinario, una commessa unica. Conta il bello come il brutto.', 'A lawsuit, a fire, the sale of a machine, a single exceptional order. Good news counts as well as bad.'),
        corpo: gate('ut', t('Sì', 'Yes'), t('No', 'No')) + (st.c.ut === 'si' ? campo({ k: 'utOut', eti: t('Costi che non torneranno', 'Costs that will not come back') }) + campo({ k: 'utIn', eti: t('Guadagni che non torneranno', 'Income that will not come back') }) + prova('utNota') : '') + vivo('unatantum') };
    },
    altro: function () {
      var h = '', n = st.c.righe || 1;
      if (st.c.altro === 'si') {
        for (var i = 1; i <= n; i++) h += '<fieldset class="ft-gruppo"><legend>' + t('Rettifica', 'Adjustment') + ' ' + i + '</legend>' + testo('an' + i, t('Che cos\'è', 'What it is')) + campo({ k: 'av' + i, eti: t('Importo', 'Amount'), neg: 1 }) + '</fieldset>';
        if (n < 3) h += '<button type="button" class="ft-link" data-az="riga">' + t('Aggiungi un\'altra rettifica', 'Add another adjustment') + '</button>';
        h += prova('altroNota');
      }
      return { tit: t('C\'è altro da correggere nell\'utile?', 'Is there anything else to correct in the profit?'), sotto: t('Quasi mai. Serve per differenze contabili: magazzino, costi capitalizzati, ricavi anticipati.', 'Rarely. This is for accounting differences: stock, capitalised costs, early revenue.') + (CH() ? ' ' + t('In Svizzera, anche la variazione delle riserve latenti.', 'In Switzerland, also changes in hidden reserves.') : ''),
        corpo: scelta('altro', [['no', t('No', 'No'), '', 1], ['si', t('Sì', 'Yes'), t('Un importo positivo alza l\'utile, uno negativo lo abbassa', 'A positive amount raises the profit, a negative one lowers it')]]) + h + vivo('altro') };
    },

    multiplo2: function () {
      return { tit: t('Da dove viene il tuo multiplo?', 'Where does your multiple come from?'), sotto: t('È il numero che ti contesteranno di più. Serve un intervallo, con una fonte da citare.', 'This is the number you will be challenged on most. You need a range, with a source you can name.'),
        corpo: (multiploEsempio() ? nota('<p>' + t('Per ora il conto usa un multiplo di esempio, da ' + C.breve(I.multiploEsempio.lo, 'it') + ' a ' + C.breve(I.multiploEsempio.hi, 'it') + '. Sostituiscilo con il tuo.', 'For now the sums use an example multiple, from ' + I.multiploEsempio.lo + ' to ' + I.multiploEsempio.hi + '. Replace it with your own.') + '</p>') : '') + coppiaMultipli() +
          campo({ k: 'mbase', eti: t('Il più probabile', 'The most likely'), facolt: 1, unita: t('volte', 'times') }) + '<p class="ft-piccolo">' + t('Se lo lasci vuoto usiamo il punto a metà.', 'Leave it empty and we use the midpoint.') + '</p>' +
          testo('mfonte', t('Fonte', 'Source'), t('Due cessioni nel settore, 2025', 'Two sales in the sector, 2025')) + vivo('multiplo') + aiutoMultiplo(true),
        blocca: controllaMultipli };
    },

    futuro: function () {
      return { tit: t('Nei prossimi anni, come vedi gli utili?', 'How do you see profit over the next few years?'), sotto: t('Partiamo dall\'EBITDA di oggi. Un compratore rifarà questo conto con occhi più severi dei tuoi.', 'We start from today\'s EBITDA. A buyer will redo this with harsher eyes than yours.'),
        corpo: scelta('fut', [['pari', t('Più o meno come oggi', 'Much the same as today')], ['su', t('In crescita', 'Growing')], ['giu', t('In calo', 'Falling')], ['ns', t('Non lo so', 'I don\'t know'), t('Li teniamo uguali a oggi', 'We keep them the same as today')], ['piano', t('Ho un piano, lo inserisco anno per anno', 'I have a plan, I will enter it year by year')]]) +
          (st.c.fut === 'su' || st.c.fut === 'giu' ? campo({ k: 'cresc', eti: st.c.fut === 'su' ? t('Di quanto crescono all\'anno', 'By how much a year they grow') : t('Di quanto calano all\'anno', 'By how much a year they fall'), aiutoTit: t('Quale numero metto?', 'What number should I put?'), aiuto: '<p>' + t('Guarda che cosa è successo davvero negli ultimi tre anni. Se prevedi di più, chiediti che cosa è già cambiato: nuovi clienti, nuova capacità, nuovi prodotti.', 'Look at what really happened over the last three years. If you expect more, ask what has already changed: new customers, new capacity, new products.') + '</p>' }) : '') +
          '<p class="ft-eti" id="et-anni">' + t('Quanti anni guardiamo?', 'How many years do we look at?') + '</p>' + scelta('anni', [[3, '3'], [4, '4'], [5, '5']], t('Quanti anni guardiamo?', 'How many years do we look at?')).replace('ft-scelte', 'ft-scelte ft-scelte--fila'),
        blocca: function () {
          if (!st.c.fut) return [null, t('Scegli una risposta. «Non lo so» va bene.', 'Choose an answer. "I don\'t know" is fine.')];
          if ((st.c.fut === 'su' || st.c.fut === 'giu') && num('cresc') == null) return ['cresc', t('Scrivi una percentuale, per esempio 3.', 'Enter a percentage, for example 3.')];
          return null;
        } };
    },
    uscite: function () {
      var amm = ammortamenti();
      return { tit: t('Dell\'utile, quanto se ne va prima di diventare cassa?', 'How much of the profit goes out before it becomes cash?'), sotto: t('Tre uscite, in un anno normale.', 'Three outflows, in a normal year.'),
        corpo: campo({ k: 'imp', eti: t('Imposte', 'Tax'), nonso: t('Le stimiamo al ' + pct(I.imposte[st.cc]) + ' dell\'utile dopo gli ammortamenti. ', 'We estimate it at ' + pct(I.imposte[st.cc]) + ' of profit after depreciation. ') + perPaese(t('Sono le aliquote ordinarie IRES (24%) più IRAP (3,9%); la tua situazione può essere diversa.', 'These are the ordinary Italian IRES (24%) plus IRAP (3.9%) rates; your own position may differ.'), t('È solo un\'ipotesi di partenza: l\'aliquota cambia molto da cantone a cantone.', 'This is only a starting assumption: the rate varies widely between cantons.')),
            aiuto: '<p>' + perPaese(t('Conto economico, voce 20.', 'Income statement, item 20 ("imposte sul reddito").'), t('Conto economico, voce imposte dirette.', 'Income statement, "direct taxes".')) + ' ' + t('Se gli utili cambiano, le adeguiamo in proporzione.', 'If profit changes, we scale it in proportion.') + '</p>' }) +
          campo({ k: 'inv', eti: t('Investimenti per restare in piedi', 'Investment to keep going'), tec: 'capex', nonso: amm != null ? t('Usiamo gli ammortamenti che hai indicato: ' + soldi(amm) + '.', 'We use the depreciation you gave: ' + soldi(amm) + '.') : t('Allora serve un appiglio: scrivi qui gli ammortamenti dell\'anno (', 'Then we need something to go on: enter the year\'s depreciation here (') + perPaese('B.10', t('ammortamenti e rettifiche di valore', 'depreciation and valuation adjustments')) + t('). Di solito gli somigliano.', '). It is usually similar.'),
            aiuto: '<p>' + t('Quanto spendi in un anno normale per macchinari, attrezzature, veicoli, software. Fai la media degli ultimi tre anni.', 'What you spend in a normal year on machinery, equipment, vehicles, software. Average the last three years.') + '</p>' }) +
          campo({ k: 'wc', eti: t('Soldi fermi tra magazzino e clienti', 'Money tied up in stock and customers'), tec: t('capitale circolante', 'working capital'), neg: 1, nonso: t('Lo contiamo zero. Se prevedi di crescere, il risultato sarà un po\' ottimistico.', 'We count it as zero. If you expect to grow, the result will be a little flattering.'), aiuto: aiutoCircolante() }) + vivo('piano'),
        blocca: function () {
          if (val('imp') == null && !nonso('imp')) return ['imp', t('Scrivi le imposte, oppure tocca «Non lo so».', 'Enter the tax, or tap "I don\'t know".')];
          if (piano(1).stato === 'mancaInv') return ['inv', t('Senza investimenti i flussi sarebbero gonfiati. Scrivi un importo, anche 0.', 'Without investment the cash flows would be inflated. Enter an amount, even 0.')];
          return null;
        } };
    },
    piano: function () {
      var h = '';
      for (var i = 1; i <= anni(); i++) {
        h += '<fieldset class="ft-anno"><legend>' + t('Anno', 'Year') + ' ' + i + '</legend>' + (i > 1 ? '<button type="button" class="ft-link" data-az="copia" data-k="' + i + '">' + t('Copia dall\'anno ' + (i - 1), 'Copy from year ' + (i - 1)) + '</button>' : '') + '<div class="ft-quattro">' +
          campo({ k: 'p' + i + 'e', eti: 'EBITDA', neg: 1 }) + campo({ k: 'p' + i + 't', eti: t('Imposte', 'Tax') }) + campo({ k: 'p' + i + 'i', eti: t('Investimenti', 'Investment') }) + campo({ k: 'p' + i + 'c', eti: t('Aumento del circolante', 'Increase in working capital'), neg: 1 }) + '</div>' + vivo('anno' + i) + '</fieldset>';
      }
      return { tit: t('Il tuo piano, anno per anno', 'Your plan, year by year'), sotto: t('Le voci lasciate vuote contano zero. L\'EBITDA serve per ogni anno.', 'Items left empty count as zero. EBITDA is needed for every year.'), corpo: h,
        blocca: function () { var p = piano(1); return p.stato === 'ok' ? null : ['p' + p.anno + 'e', t('Manca l\'EBITDA di questo anno.', 'The EBITDA for this year is missing.')]; } };
    },
    tasso: function () {
      return { tit: t('Quanto rischio c\'è nel tuo futuro?', 'How much risk is there in your future?'), sotto: t('Un euro tra cinque anni vale meno di uno oggi. Il tasso dice quanto meno.', 'A euro in five years is worth less than one today. The rate says how much less.'),
        corpo: campo({ k: 'r', eti: t('Rendimento che un compratore pretende', 'Return a buyer would demand'), tec: t('tasso di sconto', 'discount rate'),
            nonso: t('Ti mostriamo il conto con un <strong>tasso di esempio, ' + pct(I.tassoEsempio) + '</strong>. Finché non ne indichi uno tuo, i flussi restano un confronto: non entrano nell\'intervallo.', 'We show the sums with an <strong>example rate of ' + pct(I.tassoEsempio) + '</strong>. Until you give your own, cash flows are only a comparison: they stay out of the range.'),
            aiutoTit: t('Come lo scelgo?', 'How do I choose it?'), aiuto: '<p>' + t('È il guadagno annuo che qualcuno vorrebbe per mettere i suoi soldi nella tua azienda, invece che in qualcosa di sicuro. Per una PMI è più alto che per una società quotata: è più piccola, dipende da poche persone, le quote non si rivendono in un giorno.', 'It is the yearly gain someone would want for putting money into your business rather than something safe. For a small company it is higher than for a listed one: it is smaller, relies on few people, and the shares cannot be resold in a day.') + '</p><p>' + t('Non proponiamo un tasso «giusto», perché non esiste. Chiedilo a chi ti assiste, o al direttore della tua banca. Più rischio, tasso più alto, valore più basso.', 'We do not suggest a "right" rate because there is none. Ask your adviser or your bank manager. More risk means a higher rate and a lower value.') + '</p>' }) +
          campo({ k: 'g', eti: t('Crescita dopo l\'ultimo anno, per sempre', 'Growth after the last year, for ever'), tec: t('crescita perpetua', 'terminal growth'), neg: 1, nonso: t('Usiamo zero: nessuna crescita. È la scelta prudente.', 'We use zero: no growth. That is the cautious choice.'),
            aiutoTit: t('Quale numero metto?', 'What number should I put?'), aiuto: '<p>' + t('Nessuna azienda cresce per sempre più dell\'economia in cui vive. Resta basso: ogni mezzo punto qui sposta molto il risultato.', 'No business grows for ever faster than the economy around it. Keep it low: every half point here moves the result a lot.') + '</p>' }) + vivo('tasso'),
        blocca: function () {
          if (tasso() == null) return ['r', t('Scrivi un tasso, oppure tocca «Non lo so».', 'Enter a rate, or tap "I don\'t know".')];
          if (crescitaFinale() == null) return ['g', t('Scrivi una percentuale, oppure tocca «Non lo so».', 'Enter a percentage, or tap "I don\'t know".')];
          var o = conta();
          if (o.d && o.d.stato === 'tassoVicino') return ['r', t('Il tasso deve superare la crescita di almeno 2 punti, altrimenti il conto dà un valore infinito.', 'The rate must exceed growth by at least 2 points, otherwise the sum gives an infinite value.')];
          return null;
        } };
    },
    tabella: function () {
      var o = conta(), h = '';
      if (!o.d) return { tit: t('Manca ancora qualche dato', 'Some figures are still missing'), sotto: t('Torna indietro: serve completare le domande precedenti.', 'Go back: the earlier questions need completing.'), corpo: '' };
      if (o.d.stato !== 'ok') return { tit: t('Questo piano non produce cassa', 'This plan does not produce cash'), sotto: t('Tolte imposte e investimenti, resta poco o niente. Con questi numeri il metodo dei flussi darebbe un valore senza senso, quindi non lo usiamo.', 'After tax and investment, little or nothing is left. With these figures the cash flow method would give a meaningless value, so we do not use it.'), corpo: nota('<p>' + t('È un\'informazione utile: un compratore farà la stessa scoperta. Controlla investimenti e imposte, oppure lascia fuori questo metodo.', 'That is useful to know: a buyer will discover the same. Check investment and tax, or leave this method out.') + '</p>') + tabellaFlussi(o) };
      var s = C.sensibilita(o.piano.righe.map(function (x) { return x.flusso; }), o.r, o.g);
      h += '<div class="ft-scorri" tabindex="0" role="region" aria-label="' + t('Tabella di sensibilità', 'Sensitivity table') + '"><table class="ft-sens"><caption>' + t('Valore dell\'azienda in milioni. Righe: tasso. Colonne: crescita finale.', 'Value of the business in millions. Rows: rate. Columns: final growth.') + '</caption><thead><tr><td></td>' + s.crescite.map(function (g) { return '<th scope="col">' + pct(g) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        s.tassi.map(function (r, i) { return '<tr><th scope="row">' + pct(r) + '</th>' + s.celle[i].map(function (v, j) {
          var cl = i === 2 && j === 2 ? 'ft-s-base' : (i === 3 && j === 1) || (i === 1 && j === 3) ? 'ft-s-lim' : '';
          return '<td' + (cl ? ' class="' + cl + '"' : '') + '>' + (v == null ? '–' : C.numero(v / 1e6, v < 1e6 ? 2 : 1, lingua, 'EUR')) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' +
        '<p class="ft-piccolo">' + t('Piena: il caso base. Riquadrate: il caso basso, quello alto.', 'Filled: the base case. Framed: the low and high cases.') + '</p>';
      h += '<p>' + t('<strong>' + pct(o.d.base.quotaTerminale * 100, 0) + '</strong> di questo valore viene da ciò che succede dopo l\'anno ' + o.piano.righe.length + ' (valore terminale). È normale che sia più di metà, ma significa che contano soprattutto tasso e crescita finale.', '<strong>' + pct(o.d.base.quotaTerminale * 100, 0) + '</strong> of this value comes from what happens after year ' + o.piano.righe.length + ' (the terminal value). More than half is normal, but it means the rate and final growth matter most.') + '</p>';
      if (o.multipli && o.distanza > 0.25) h += nota('<p>' + t('I due metodi non vanno d\'accordo: ' + cortoV(o.multipli.b) + ' con i multipli, ' + cortoV(o.dcf.b) + ' con i flussi. Non è un errore. ' + (o.dcf.b > o.multipli.b ? 'Il tuo piano promette più di quanto il multiplo riconosca: preparati a spiegare perché.' : 'Il multiplo è più generoso della cassa che prevedi: controlla se è realistico.'), 'The two methods disagree: ' + cortoV(o.multipli.b) + ' from multiples, ' + cortoV(o.dcf.b) + ' from cash flows. This is not a mistake. ' + (o.dcf.b > o.multipli.b ? 'Your plan promises more than the multiple recognises: be ready to explain why.' : 'The multiple is more generous than the cash you expect: check that it is realistic.')) + '</p>');
      h += aiuto(t('Vedi i flussi anno per anno', 'See the cash flows year by year'), tabellaFlussi(o));
      return { tit: t('Con i flussi di cassa: ' + soldiT(o.d.b), 'From cash flows: ' + soldiT(o.d.b)), sotto: t('Il valore cambia molto se cambi le ipotesi. Meglio mostrarlo che nasconderlo.', 'The value changes a lot when the assumptions change. Better to show it than to hide it.'), corpo: h };
    },
    pesi: function () {
      var p = conta(), v = num('peso') == null ? p.pesoMultipli : num('peso');
      return { tit: t('A quale metodo credi di più?', 'Which method do you trust more?'), sotto: t('Azienda stabile, con vendite simili da confrontare: più peso ai multipli. Azienda che sta cambiando, con un piano solido: più peso ai flussi.', 'A stable business with comparable sales: more weight on multiples. A changing business with a sound plan: more weight on cash flows.'),
        corpo: '<div class="ft-campo"><label for="peso">' + t('Peso dei due metodi', 'Weight of the two methods') + '</label><input type="range" id="peso" data-peso min="0" max="100" step="5" value="' + v + '" aria-describedby="peso-eco"><div class="ft-pesi" id="peso-eco"></div></div>' +
          (nonso('r') ? nota('<p>' + t('Il tasso dei flussi è un esempio. Se sposti il cursore verso i flussi, quell\'esempio entra nel tuo intervallo.', 'The cash flow rate is an example. If you move the slider towards cash flows, that example enters your range.') + '</p>') : '') +
          testo('motivoPeso', t('Perché, in una frase', 'Why, in one sentence'), t('Buoni comparabili nel settore', 'Good comparables in the sector')) + '<p class="ft-piccolo">' + t('Te lo chiederanno. Comparirà nel riepilogo.', 'You will be asked. It appears in the summary.') + '</p>' };
    },

    beni: function () {
      return { tit: t('Quanto valgono le cose che l\'azienda possiede?', 'What are the things the business owns worth?'), sotto: t('Tolti i debiti. È un riferimento minimo: non entra nella media, ma nessuno vende volentieri sotto questa cifra.', 'After debts. It is a minimum reference: it is not averaged in, but nobody willingly sells below it.'),
        corpo: campo({ k: 'pn', eti: t('Patrimonio netto a bilancio', 'Net assets in the accounts'), tec: t('capitale proprio', 'shareholders\' equity'), neg: 1, soglia: 10000, nonso: t('Lo saltiamo. L\'intervallo non cambia, manca solo il riferimento minimo.', 'We skip it. The range stays the same; only the minimum reference is missing.'), aiuto: '<p>' + perPaese(t('Stato patrimoniale, passivo, lettera A, totale.', 'Balance sheet, liabilities side, letter A, total ("patrimonio netto").'), t('A bilancio, ultima parte dei passivi: totale capitale proprio.', 'Balance sheet, last part of the liabilities side: total shareholders\' equity.')) + '</p>' }) +
          (nonso('pn') ? '' : campo({ k: 'immPiu', eti: t('Immobili: quanto valgono in più rispetto al bilancio', 'Property: how much more it is worth than in the accounts'), neg: 1, facolt: 1, aiutoTit: t('Che cosa significa?', 'What does this mean?'), aiuto: '<p>' + t('A bilancio c\'è il prezzo pagato, meno gli ammortamenti. Se il capannone è a bilancio per 400.000 ma si vende a 700.000, scrivi 300.000. Se vale meno, usa il segno meno.', 'The accounts show the price paid less depreciation. If the premises are in the books at 400,000 but would sell for 700,000, enter 300,000. If they are worth less, use the minus sign.') + (CH() ? ' ' + t('In Svizzera qui vanno le riserve latenti.', 'In Switzerland, this is where hidden reserves go.') : '') + '</p>' }) +
          campo({ k: 'altPiu', eti: t('Macchinari, magazzino, marchi: differenza rispetto al bilancio', 'Machinery, stock, brands: difference from the accounts'), neg: 1, facolt: 1 }) +
          campo({ k: 'nasc', eti: t('Debiti o rischi non a bilancio', 'Debts or risks not in the accounts'), facolt: 1 })) + vivo('beni') };
    },

    'w-fine': function () {
      var s = sconti(), h = '';
      if (!s.length) return { tit: t('Nessuno sconto da applicare', 'No discount to apply'), sotto: PUNTI.some(function (p) { return !st.c['w' + p] || st.c['w' + p] === 'ns'; }) ? t('Le domande senza risposta e i «Non lo so» li trovi tra le cose da verificare.', 'Unanswered questions and "I don\'t know" answers are listed as things to check.') : t('Se è davvero così, preparati a dimostrarlo: un compratore farà le stesse domande.', 'If that is really so, be ready to show it: a buyer will ask the same questions.'), corpo: '' };
      s.forEach(function (x) { h += '<div class="ft-debole">' + campo({ k: 'w' + x.id, eti: PD[x.id].nome }).replace('value=""', 'value="' + C.breve(x.p, lingua) + '"') + '<p><strong>' + t('Che cosa fare:', 'What to do:') + '</strong> ' + PD[x.id].f + '</p></div>'; });
      return { tit: t('Quanto possono pesare sul prezzo', 'How much they could take off the price'), sotto: t('Le percentuali sono <strong>ipotesi di lavoro nostre</strong> (poco ' + I.sconto.poco + ', abbastanza ' + I.sconto.medio + ', molto ' + I.sconto.molto + '), non statistiche. Cambiale con chi conosce il tuo mercato.', 'The percentages are <strong>our working assumptions</strong> (a little ' + I.sconto.poco + ', quite a lot ' + I.sconto.medio + ', a lot ' + I.sconto.molto + '), not statistics. Adjust them with someone who knows your market.'), corpo: h + vivo('sconti') };
    },

    dimenticati: function () {
      return { tit: t('Ci sono debiti che si dimenticano?', 'Are there debts that get forgotten?'), sotto: t('Un compratore li cercherà. Scrivi solo quelli che non hai già contato; il resto lascialo vuoto.', 'A buyer will look for them. Enter only those you have not already counted; leave the rest empty.'),
        corpo: campo({ k: 'leas', eti: t('Leasing: rate ancora da pagare', 'Leases: instalments still to pay'), aiuto: '<p>' + perPaese(t('Spesso non è tra i debiti: guarda in nota integrativa.', 'Often not among the debts: look in the notes (nota integrativa).'), t('Spesso è solo nell\'allegato al conto annuale.', 'Often only in the notes to the accounts.')) + '</p>' }) +
          campo({ k: 'soci', eti: t('Prestiti dei soci', 'Shareholder loans'), aiuto: '<p>' + perPaese(t('Passivo D.3. Lasciali fuori se li hai già messi tra i debiti.', 'Liabilities D.3. Leave out if already included in debts.'), t('Debiti verso azionisti o soci.', 'Liabilities to shareholders.')) + '</p>' }) +
          campo({ k: 'fact', eti: t('Fatture anticipate dalla banca, factoring', 'Invoices advanced by the bank, factoring') }) +
          campo({ k: 'tfr', eti: perPaese(t('TFR dei dipendenti', 'Staff severance fund (TFR)'), t('Impegni verso la cassa pensione', 'Pension fund commitments')), aiuto: '<p>' + perPaese(t('Passivo, lettera C. Molti compratori lo trattano come un debito: spesso si negozia.', 'Liabilities, letter C. Many buyers treat it as debt; it is often negotiated.'), t('Per esempio una copertura insufficiente della previdenza. Chiedi alla tua cassa pensione.', 'For example an underfunded pension scheme. Ask your pension fund.')) + '</p>' }) +
          campo({ k: 'altd', eti: t('Imposte rateizzate, garanzie, altro', 'Deferred tax payments, guarantees, other') }) + vivo('netti') };
    },
    circolante: function () {
      return { tit: t('Oggi hai più o meno soldi in giro del solito?', 'Is more or less money tied up today than usual?'), sotto: t('Chi compra si aspetta magazzino e crediti a livello normale. Se il giorno della vendita sono più bassi, toglie la differenza dal prezzo. Se sono più alti, la aggiunge.', 'A buyer expects stock and receivables at a normal level. If they are lower on the day of the sale, the difference comes off the price. If higher, it is added.'),
        corpo: campo({ k: 'wc', eti: t('Circolante di oggi', 'Working capital today'), neg: 1, nonso: t('Nessuna correzione, te lo ricordiamo.', 'No correction; we will remind you.'), aiuto: aiutoCircolante() }) +
          campo({ k: 'wcNorm', eti: t('Circolante in un mese normale', 'Working capital in a normal month'), neg: 1, nonso: t('Nessuna correzione, te lo ricordiamo.', 'No correction; we will remind you.'), aiutoTit: t('Come lo calcolo?', 'How do I work it out?'), aiuto: '<p>' + t('Fai la media degli ultimi dodici mesi. Se il tuo lavoro è stagionale, un solo mese inganna.', 'Average the last twelve months. If your work is seasonal, a single month is misleading.') + '</p>' }) + vivo('circolante') };
    },
    riepilogo: function () {
      var o = conta();
      return { tit: t('Il tuo riepilogo', 'Your summary'), sotto: t('Una pagina da rileggere, poi da portare al tavolo.', 'One page to reread, then take to the table.'),
        corpo: testo('nome', t('Nome dell\'azienda', 'Company name')) + '<button type="button" class="ft-primo" data-az="stampa">' + t('Stampa o salva in PDF', 'Print or save as PDF') + '</button><p class="ft-piccolo">' + t('Nella finestra di stampa scegli «Salva come PDF». Il file nasce sul tuo dispositivo.', 'In the print window choose "Save as PDF". The file is created on your device.') + '</p><div class="ft-anteprima" data-vivo="foglio">' + pagina(o) + '</div>' };
    }
  };
  PUNTI.forEach(function (p) {
    S['w-' + p] = function () {
      var d = PD[p];
      return { tit: d.q, sotto: d.d, corpo: scelta('w' + p, [['no', d.si, '', 1], ['poco', d.poco, '', 1], ['medio', d.medio, '', 1], ['molto', d.molto, '', 1], ['ns', t('Non lo so', 'I don\'t know'), '', 1]]) };
    };
  });

  function campoAmm() {
    return campo({ k: 'amm', eti: t('Ammortamenti', 'Depreciation and amortisation'), tec: perPaese('B.10', ''), soglia: 10000, aiuto: '<p>' + perPaese(t('Conto economico, costi della produzione, voce 10: ammortamenti e svalutazioni, totale.', 'Income statement, production costs, item 10: "ammortamenti e svalutazioni", total.'), t('Conto economico: ammortamenti e rettifiche di valore su immobilizzazioni.', 'Income statement: depreciation and valuation adjustments on fixed assets.')) + '</p>' });
  }
  function mailto() {
    var righe = perPaese(t('la differenza tra valore e costi della produzione (A − B) e il totale di B.10, ammortamenti e svalutazioni', 'the "differenza tra valore e costi della produzione" (A − B) and the total of B.10, "ammortamenti e svalutazioni"'), t('il risultato prima di interessi e imposte (EBIT) e gli ammortamenti', 'the result before interest and tax (EBIT) and the depreciation charge'));
    return esc('mailto:?subject=' + encodeURIComponent(t('Due numeri del bilancio', 'Two figures from the accounts')) + '&body=' + encodeURIComponent(t('Buongiorno,\n\nmi servono due numeri dell\'ultimo bilancio chiuso: ' + righe + '.\n\nGrazie', 'Hello,\n\nI need two figures from the last closed accounts: ' + righe + '.\n\nThank you')));
  }
  function coppiaMultipli() {
    var u = t('volte', 'times');
    return '<div class="ft-due">' + campo({ k: 'mlo', eti: t('Da', 'From'), unita: u }) + campo({ k: 'mhi', eti: t('A', 'To'), unita: u }) + '</div><p class="ft-piccolo">' + t('Ne conosci uno solo? Scrivi quello: useremo un punto in meno e uno in più.', 'Only know one? Enter that: we will use one point below and one above.') + '</p>';
  }
  function aiutoMultiplo(aperto) {
    var h = '<ul><li>' + t('<strong>Cessioni simili</strong> nel tuo settore: la fonte migliore. Chiedi a un consulente, alla tua associazione, a un collega che ha venduto. Dividi il prezzo, debiti compresi, per l\'EBITDA.', '<strong>Similar sales</strong> in your sector: the best source. Ask an adviser, your trade association, a peer who has sold. Divide the price, including debts, by the EBITDA.') + '</li><li>' + t('<strong>Società quotate</strong>: solo un punto di partenza, va ridotto. Sono più grandi, le loro azioni si vendono in un giorno.', '<strong>Listed companies</strong>: only a starting point, to be reduced. They are larger and their shares can be sold in a day.') + '</li><li>' + t('<strong>Regole di settore</strong> sentite in giro: utili per orientarsi, deboli in trattativa.', '<strong>Rules of thumb</strong> you hear: useful for orientation, weak in a negotiation.') + '</li></ul><p>' + t('Non te ne proponiamo uno noi: un numero sbagliato qui fa più danni di un campo vuoto.', 'We do not suggest one: a wrong number here does more harm than an empty field.') + '</p>';
    return aiuto(t('Dove trovo il multiplo?', 'Where do I find the multiple?'), h) + (aperto ? aiuto(t('Che cosa lo alza, che cosa lo abbassa?', 'What raises it, what lowers it?'), '<p><strong>' + t('Lo alzano', 'Raising it') + ':</strong> ' + t('ricavi ricorrenti, clienti ben distribuiti, una squadra che lavora senza di te, margini stabili, conti puliti.', 'recurring revenue, a spread of customers, a team that works without you, steady margins, clean accounts.') + '</p><p><strong>' + t('Lo abbassano', 'Lowering it') + ':</strong> ' + t('dipendenza dal titolare, pochi clienti grandi, margini in calo, concorrenza sul prezzo, cause aperte. Se le hai già considerate nel multiplo, non contarle di nuovo al passo 5.', 'reliance on the owner, a few large customers, falling margins, competing on price, open disputes. If your multiple already reflects these, do not count them again in step 5.') + '</p>') : '');
  }
  function aiutoCircolante() {
    return '<p>' + t('Crediti verso clienti, più magazzino, meno debiti verso fornitori.', 'Customer receivables, plus stock, less supplier debts.') + ' ' + perPaese(t('Attivo C.II.1 più C.I, meno passivo D.7.', 'Assets C.II.1 plus C.I, less liabilities D.7.'), t('Crediti da forniture e prestazioni, più scorte, meno debiti per forniture e prestazioni.', 'Trade receivables, plus inventories, less trade creditors.')) + '</p>';
  }
  function controllaMultipli() {
    var o = conta().m;
    if (o && o.lo <= 0 && o.hi <= 0) return ['mlo', t('Il multiplo deve essere maggiore di zero.', 'The multiple must be greater than zero.')];
    if (num('mlo') < 0 || num('mhi') < 0) return ['mlo', t('Il multiplo deve essere maggiore di zero.', 'The multiple must be greater than zero.')];
    if (o && o.baseFuori && st.f.mbase) return ['mbase', t('Il più probabile deve stare tra gli altri due.', 'The most likely must lie between the other two.')];
    return null;
  }
  function tabellaFlussi(o) {
    if (!o.piano.righe) return '';
    var r = o.piano.righe, voci = [['ebitda', 'EBITDA', 1], ['imposte', t('Imposte', 'Tax'), -1], ['investimenti', t('Investimenti', 'Investment'), -1], ['circolante', t('Circolante', 'Working cap.'), -1], ['flusso', t('Resta', 'Left'), 1]];
    return '<div class="ft-scorri" tabindex="0" role="region" aria-label="' + t('Flussi anno per anno', 'Cash flows by year') + '"><table class="ft-flussi"><caption>' + t('Migliaia', 'Thousands') + '</caption><thead><tr><td></td>' + r.map(function (_, i) { return '<th scope="col">' + t('Anno', 'Year') + ' ' + (i + 1) + '</th>'; }).join('') + '</tr></thead><tbody>' + voci.map(function (v) {
      return '<tr' + (v[0] === 'flusso' ? ' class="ft-tot"' : '') + '><th scope="row">' + v[1] + '</th>' + r.map(function (x) { return '<td>' + C.numero(v[2] * x[v[0]] / 1000, 0, lingua, st.cur) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }

  /* ---------- Testi che cambiano mentre scrivi ---------- */

  var VIVI = {
    ebitda: function () {
      var e = ebitdaBilancio();
      if (e == null) return '';
      var h = st.c.em && st.c.em !== 'so' ? '<p class="ft-somma">EBITDA: <strong>' + soldi(e) + '</strong></p>' : '';
      if (e <= 0) h += nota('<p>' + t('L\'azienda ' + (e < 0 ? 'perde' : 'non guadagna') + ' prima ancora di interessi e imposte. Moltiplicare questo numero darebbe una cifra senza senso, quindi cambiamo strada: partiamo da quanto valgono i beni. Poi, se la perdita dipende da spese straordinarie, il passo 1 può riportarti ai multipli.', 'The business ' + (e < 0 ? 'loses money' : 'breaks even at best') + ' even before interest and tax. Multiplying this number would give a meaningless figure, so we take another route: we start from what the assets are worth. If the loss comes from one-off costs, step 1 can bring you back to multiples.') + '</p>');
      return h;
    },
    multiplo: function () {
      var o = conta();
      if (!o.multipli) return '';
      return '<p class="ft-somma">' + soldi(o.ebitda) + ' × ' + C.breve(o.m.lo, lingua) + ' = <strong>' + soldi(o.multipli.lo) + '</strong><br>' + soldi(o.ebitda) + ' × ' + C.breve(o.m.hi, lingua) + ' = <strong>' + soldi(o.multipli.hi) + '</strong></p><p class="ft-piccolo">' + t('Ogni punto di multiplo vale ' + soldi(o.ebitda) + '.', 'Each point of multiple is worth ' + soldi(o.ebitda) + '.') + '</p>';
    },
    debiti: function () { return vivoNetti(); }, netti: function () { return vivoNetti(); },
    titolare: function () {
      if (st.c.tit !== 'si' || num('titPaga') == null || num('titCosta') == null) return '';
      var d = num('titPaga') - num('titCosta');
      return effetto(d, d < 0 ? t('Ti paghi meno di quanto costerebbe un sostituto: l\'utile sembra più alto di quello vero.', 'You pay yourself less than a replacement would cost: the profit looks higher than it really is.') : d > 0 ? t('Ti paghi più di quanto costerebbe un sostituto: un nuovo proprietario guadagnerebbe di più.', 'You pay yourself more than a replacement would cost: a new owner would earn more.') : '');
    },
    familiari: function () { return st.c.fam === 'si' && num('fam') != null ? effetto(num('fam')) : ''; },
    spese: function () { return st.c.spese === 'si' && num('spese') != null ? effetto(num('spese')) : ''; },
    affitti: function () {
      if (st.c.aff !== 'si' || num('affPaga') == null || num('affMerc') == null) return '';
      var d = num('affPaga') - num('affMerc');
      return effetto(d, d < 0 ? t('Oggi paghi meno del mercato: un nuovo proprietario pagherà di più.', 'You pay less than the market today: a new owner will pay more.') : d > 0 ? t('Oggi paghi più del mercato: un nuovo proprietario risparmierà.', 'You pay more than the market today: a new owner will save.') : '');
    },
    unatantum: function () { return st.c.ut === 'si' && (num('utOut') != null || num('utIn') != null) ? effetto((num('utOut') || 0) - (num('utIn') || 0)) : ''; },
    altro: function () { var d = 0; if (st.c.altro !== 'si') return ''; for (var i = 1; i <= (st.c.righe || 1); i++) d += num('av' + i) || 0; return d ? effetto(d) : ''; },
    piano: function () { var o = conta(), r = o.piano.righe; return r ? '<p class="ft-somma">' + t('Il primo anno restano in cassa', 'Cash left in the first year') + ' <strong>' + soldi(Math.round(r[0].flusso)) + '</strong></p>' : ''; },
    tasso: function () { var o = conta(); return o.d && o.d.stato === 'ok' ? '<p class="ft-somma">' + t('Valore con i flussi', 'Value from cash flows') + ': <strong>' + soldiT(o.d.b) + '</strong></p>' : ''; },
    beni: function () {
      var b = beni(), o = conta();
      if (b == null) return '';
      return '<p class="ft-somma">' + t('Valore dei beni', 'Asset value') + ': <strong>' + soldi(b) + '</strong></p>' + (b < 0 ? nota('<p>' + t('I debiti superano i beni. Come riferimento minimo vale zero.', 'Debts exceed assets. As a minimum reference it is worth zero.') + '</p>') : o.tipo === 'capitale' && b > o.intervallo.hi ? nota('<p>' + t('I beni valgono più di quanto rendono. Succede con immobili importanti: forse conviene venderli a parte, o tenerli fuori dalla cessione.', 'The assets are worth more than they earn. This happens with valuable property: it may be better to sell it separately, or keep it out of the sale.') + '</p>') : '');
    },
    sconti: function () {
      var o = conta(), tot = Math.min(100, sconti().reduce(function (a, x) { return a + x.p; }, 0));
      return '<p class="ft-somma">' + t('In tutto', 'In total') + ' <strong>−' + pct(tot) + '</strong>' + (o.b ? ', ' + t('circa', 'about') + ' ' + soldiT(o.b.lordo * tot / 100) : '') + '</p>' + (tot > 30 ? nota('<p>' + t('È uno sconto molto alto. Controlla di non contare lo stesso problema due volte, anche nel multiplo.', 'That is a very large discount. Check that you are not counting the same problem twice, including in the multiple.') + '</p>') : '');
    },
    circolante: function () { if (val('wc') == null || val('wcNorm') == null) return ''; var d = circolante(); return '<p class="ft-somma">' + (d < 0 ? t('Sotto il normale: il prezzo scende di', 'Below normal: the price falls by') : d > 0 ? t('Sopra il normale: il prezzo sale di', 'Above normal: the price rises by') : t('Livello normale: nessuna correzione', 'Normal level: no correction')) + (d ? ' <strong>' + soldi(Math.abs(d)) + '</strong>' : '') + '</p>'; },
    foglio: function () { return pagina(conta()); }
  };
  [1, 2, 3, 4, 5].forEach(function (i) { VIVI['anno' + i] = function () {
    if (num('p' + i + 'e') == null) return '';
    return '<p class="ft-somma">' + t('Resta in cassa', 'Cash left') + ' <strong>' + soldi(C.riga(num('p' + i + 'e'), num('p' + i + 't') || 0, num('p' + i + 'i') || 0, num('p' + i + 'c') || 0).flusso) + '</strong></p>'; }; });
  function effetto(d, perche) { return '<p class="ft-somma">' + t('Utile corretto di', 'Profit adjusted by') + ' <strong>' + segno(d) + '</strong></p>' + (perche ? '<p class="ft-piccolo">' + perche + '</p>' : ''); }
  function vivoNetti() {
    if (val('deb') == null) return '';
    var n = C.posizioneNetta(num('deb'), num('liq'), altriDebiti()), alt = altriDebiti().some(Boolean);
    return '<p class="ft-somma">' + (n < 0 ? t('Più soldi che debiti: si aggiungono', 'More cash than debt: we add') : t('Da togliere dal valore', 'To take off the value')) + (alt ? ' (' + t('tutto compreso', 'all included') + ')' : '') + ': <strong>' + soldi(Math.abs(n)) + '</strong></p>';
  }

  /* ---------- Riepilogo di una pagina ---------- */

  function titoloFattore(f, o) {
    if (f.id === 'multiplo') return t('Multiplo', 'Multiple') + ' ' + per(o.m.lo) + ' – ' + per(o.m.hi);
    if (f.id === 'tasso') return t('Tasso e crescita dei flussi', 'Cash flow rate and growth');
    if (f.id === 'rettifica') { var r = o.rett.filter(function (x) { return x.id === f.rif; }); return esc(r.length > 1 ? r.filter(function (x) { return (x.v > 0) === (f.v > 0); })[0].nome : r[0].nome); }
    if (f.id === 'sconto') return PD[f.rif].nome;
    if (f.id === 'debiti') return f.v > 0 ? t('Liquidità netta', 'Net cash') : t('Debiti netti', 'Net debt');
    return t('Capitale circolante', 'Working capital');
  }
  function fattoriHtml(o) {
    return '<ol class="ft-fattori">' + o.pesano.slice(0, 3).map(function (f) { return '<li>' + titoloFattore(f, o) + ' <span>' + (f.id === 'multiplo' || f.id === 'tasso' ? t(cortoV(f.v) + ' tra basso e alto', cortoV(f.v) + ' between low and high') : (f.v > 0 ? '+' : '') + cortoV(f.v)) + '</span></li>'; }).join('') + '</ol>';
  }
  function avvertenza() { return t('fAIrvalue è un metodo per arrivare a un intervallo di valore difendibile per una piccola o media impresa non quotata. Non è una perizia certificata e non la sostituisce. Se ti serve una valutazione per un tribunale, un\'autorità fiscale, un contenzioso o un adempimento di legge, ti serve una perizia formale di un professionista qualificato incaricato a quello scopo.', 'fAIrvalue is a method for arriving at a defensible value range for a privately held small or mid-sized company. It is not a certified valuation and does not replace one. If you need a valuation for a court, a tax authority, a legal dispute or a statutory purpose, you need a formal appraisal from a qualified professional engaged for that purpose.'); }
  function pagina(o) {
    if (o.bilancio == null) return '';
    var ok = o.stato === 'ok', h = '', dv = daVerificare(o);
    function sez(tit, c) { h += '<section><h3>' + tit + '</h3>' + c + '</section>'; }
    function tab(r) { return '<table>' + r.filter(Boolean).map(function (x) { return '<tr' + (x[2] ? ' class="ft-tot"' : '') + '><th scope="row">' + x[0] + '</th><td>' + x[1] + '</td></tr>'; }).join('') + '</table>'; }
    h += '<header><h2>' + (esc(st.f.nome) || t('La mia azienda', 'My company')) + '</h2><p>' + t('Riepilogo della valutazione', 'Valuation summary') + ', ' + new Date().toLocaleDateString(lingua === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) + (esempio ? ' (' + t('cifre di esempio', 'example figures') + ')' : '') + '</p></header>';
    if (ok) {
      var v = chiuso(o.intervallo);
      h += '<div class="ft-f-valore"><p>' + (o.tipo === 'capitale' ? t('Quanto spetta ai soci (valore del capitale)', 'What the owners receive (equity value)') : t('Valore dell\'azienda prima dei debiti (valore d\'impresa)', 'Value of the business before debts (enterprise value)')) + '</p><strong>' + soldiT(v.lo) + ' – ' + soldiT(v.hi) + '</strong>' + righello(v, { beni: o.tipo === 'capitale' && o.beni > 0 ? o.beni : null }) + '</div>';
    } else if (o.beni != null) h += '<div class="ft-f-valore"><p>' + t('Valore dei beni, tolti i debiti', 'Asset value, after debts') + '</p><strong>' + soldiT(o.beni) + '</strong></div>';
    sez(t('EBITDA rettificato', 'Adjusted EBITDA'), tab([[t('EBITDA di bilancio', 'Reported EBITDA'), soldi(o.bilancio)]].concat(o.rett.map(function (r) { return [esc(r.nome) + (r.nota ? ' <small>' + esc(r.nota) + '</small>' : ''), segno(r.v)]; }), [[t('EBITDA rettificato', 'Adjusted EBITDA'), soldi(o.ebitda), 1]])));
    if (o.stato === 'ok' || o.stato === 'debitiOltre') {
      sez(t('Metodi, caso base', 'Methods, base case'), tab([
        o.multipli && [t('Multipli', 'Multiples') + ' ' + per(o.m.lo) + ' – ' + per(o.m.hi) + ' (' + t('peso', 'weight') + ' ' + pct(o.pesoMultipli, 0) + ')' + (st.f.mfonte && !multiploEsempio() ? ' <small>' + esc(st.f.mfonte) + '</small>' : multiploEsempio() ? ' <small>' + t('multiplo di esempio', 'example multiple') + '</small>' : ''), soldi(o.multipli.b)],
        o.dcf && [t('Flussi di cassa, tasso', 'Cash flows, rate') + ' ' + pct(o.r) + ', ' + t('crescita', 'growth') + ' ' + pct(o.g) + ' (' + t('peso', 'weight') + ' ' + pct(100 - o.pesoMultipli, 0) + ')', soldi(o.dcf.b)],
        o.beni != null && [t('Valore patrimoniale (riferimento)', 'Asset value (reference)'), soldi(o.beni)]]) + (st.f.motivoPeso && o.dcf ? '<p>' + t('Perché questi pesi: ', 'Why these weights: ') + esc(st.f.motivoPeso) + '</p>' : ''));
      sez(o.tipo === 'capitale' ? t('Dal valore dell\'azienda a quello dei soci', 'From the business to the owners') : t('Valore dell\'azienda', 'Value of the business'), tab([
        o.sconto && [t('Media dei metodi', 'Average of methods'), soldi(o.b.lordo)],
        o.sconto && [t('Sconti', 'Discounts') + ' −' + pct(o.sconto) + ' <small>' + o.sc.map(function (s) { return PD[s.id].nome + ' ' + pct(s.p); }).join(', ') + '</small>', soldi(o.b.impresa - o.b.lordo)],
        [t('Valore d\'impresa', 'Enterprise value'), soldi(o.b.impresa)],
        o.netti != null && [o.netti < 0 ? t('Liquidità netta', 'Net cash') : t('Debiti finanziari netti', 'Net financial debt'), segno(-o.netti || 0)],
        o.circolante && o.netti != null && [t('Circolante rispetto al normale', 'Working capital against normal'), segno(o.circolante)],
        o.netti != null && [t('Valore del capitale', 'Equity value'), soldi(o.b.capitale), 1]]));
      if (o.pesano.length) sez(t('Che cosa pesa di più', 'What moves it most'), fattoriHtml(o));
    }
    if (dv.length) sez(t('Da verificare', 'To be checked'), '<ul class="ft-f-dv">' + dv.map(function (x) { return '<li>' + x.testo + '</li>'; }).join('') + '</ul>');
    return '<div' + (o.rett.length + dv.length + o.sc.length > 15 ? ' class="ft-fitto"' : '') + '>' + h + '<footer>' + avvertenza() + '</footer></div>';
  }

  /* ================= Pagine speciali ================= */

  function inizio() {
    var b = !esempio && st.cc && Object.keys(st.f).length;
    var es = { lo: 4803591, b: 5854215, hi: 7126056 }, cur = st.cur; st.cur = 'EUR';
    var fig = righello(es); st.cur = cur;
    return '<div class="ft-inizio"><h1 id="tit" tabindex="-1">' + t('Quanto vale la mia azienda?', 'What is my company worth?') + '</h1>' +
      '<p class="ft-sotto">' + t('Rispondi a tre domande: hai subito un primo intervallo. Poi lo rendi più solido, un pezzo alla volta.', 'Answer three questions and you get a first range straight away. Then make it more solid, one piece at a time.') + '</p>' +
      (b ? '<div class="ft-ripresa"><p>' + t('Hai una valutazione in corso su questo browser.', 'You have a valuation in progress in this browser.') + '</p><a class="ft-primo" href="#/' + riprendi() + '">' + t('Riprendi da dove eri', 'Carry on where you left off') + '</a><button type="button" class="ft-link" data-az="cancella">' + t('Cancella tutto, ricomincia', 'Delete everything and start again') + '</button></div>'
        : '<p class="ft-eti" id="et-paese">' + t('Dove ha sede?', 'Where is it based?') + '</p><div class="ft-paesi" role="group" aria-labelledby="et-paese"><button type="button" data-paese="IT"><span>' + t('In Italia', 'In Italy') + '</span><small>' + t('conti in euro', 'accounts in euros') + '</small></button><button type="button" data-paese="CH"><span>' + t('In Svizzera', 'In Switzerland') + '</span><small>' + t('conti in franchi', 'accounts in francs') + '</small></button></div>') +
      '<p class="ft-piccolo">' + t('Tieni vicino l\'ultimo bilancio. Se non sai una risposta, puoi dirlo: si va avanti lo stesso.', 'Keep your latest accounts to hand. If you do not know an answer, say so: you can still carry on.') + '</p>' +
      '<figure class="ft-esempio">' + fig + '<figcaption>' + t('Il risultato è un intervallo come questo, non un numero solo. Cifre di esempio.', 'The result is a range like this, not a single number. Example figures.') + ' <button type="button" class="ft-link" data-az="esempio">' + t('Guarda l\'esempio completo', 'See the full example') + '</button></figcaption></figure>' +
      '<div class="ft-patto"><p><strong>' + t('I numeri restano qui.', 'Your numbers stay here.') + '</strong> ' + t('Niente account, niente server. La bozza è salvata solo in questo browser: la cancelli quando vuoi. Su un computer condiviso, cancellala prima di andare via.', 'No account, no server. The draft is saved only in this browser and you can delete it whenever you like. On a shared computer, delete it before you leave.') + '</p><p>' + avvertenza() + '</p></div></div>';
  }
  function riprendi() {
    if (ebitdaBilancio() == null) return 'q/ebitda';
    var o = conta();
    if (o.ebitda <= 0 || (ebitdaBilancio() <= 0 && !o.m)) return 'risultato';
    if (!o.m) return 'q/multiplo';
    if (val('deb') == null && !nonso('deb')) return 'q/debiti';
    return 'risultato';
  }

  function consigliato(o) {
    var ordine = [1, 5, 6, 3, 4, 2];
    if (o.ebitda <= 0) ordine = [1, 4, 3, 5, 6];
    else if (!o.m || multiploEsempio()) ordine = [2, 1, 5, 6, 3, 4];
    for (var i = 0; i < ordine.length; i++) if (!st.fatto[ordine[i]] && !bloccato('p' + ordine[i])) return 'p' + ordine[i];
    return null;
  }
  function statoPasso(f, o) {
    var n = PASSI[f].n;
    if (bloccato(f)) return t('Nell\'app', 'In the app');
    if (n === 2 && o.m && !multiploEsempio()) return per(o.m.lo) + ' – ' + per(o.m.hi) + (st.f.mfonte ? '' : t(': manca la fonte', ': source missing'));
    if (n === 7 || !st.fatto[n]) return '';
    if (n === 1) return t('Rettifiche: ', 'Adjustments: ') + (o.rett.length ? segno(o.ebitda - o.bilancio) : t('nessuna', 'none'));
    if (n === 2) return o.m ? t('Ancora di esempio', 'Still an example') : '';
    if (n === 3) return o.dcf ? cortoV(o.dcf.b) + (o.pesoMultipli === 100 ? t(', solo confronto', ', comparison only') : '') : t('Non utilizzabili con questi dati', 'Not usable with these figures');
    if (n === 4) return o.beni != null ? cortoV(o.beni) : t('Da verificare', 'To check');
    if (n === 5) return t('Sconto: ', 'Discount: ') + (o.sc.length ? '−' + pct(o.sc.reduce(function (a, x) { return a + x.p; }, 0)) : t('nessuno', 'none'));
    if (n === 6) return val('deb') == null ? t('Debiti da indicare', 'Debts still to enter') : t('Netti: ', 'Net: ') + soldi(C.posizioneNetta(num('deb'), num('liq'), altriDebiti()));
  }

  function risultato() {
    var o = conta(), h = '', dv = daVerificare(o), v = o.intervallo && chiuso(o.intervallo), foto = st.foto;
    if (o.stato === 'ok') {
      h += '<p class="ft-eti">' + (o.tipo === 'capitale' ? t('Quanto spetta ai soci, secondo i numeri che hai dato', 'What the owners receive, on the numbers you gave') : t('Valore dell\'azienda, prima di togliere i debiti', 'Value of the business, before taking off debts')) + '</p>' +
        '<h1 id="tit" tabindex="-1" class="ft-grande"><span>' + t('da', 'from') + ' <b>' + soldiT(v.lo) + '</b></span> <span>' + t('a', 'to') + ' <b>' + soldiT(v.hi) + '</b></span></h1>';
      var cambiato = foto && foto.tipo === o.tipo && (C.tondo(foto.lo) !== C.tondo(v.lo) || C.tondo(foto.hi) !== C.tondo(v.hi));
      h += righello(v, { prima: cambiato ? foto : null, beni: o.tipo === 'capitale' && o.beni > 0 ? o.beni : null });
      if (cambiato) h += '<p class="ft-mossa" role="status">' + mossa(foto, v) + '</p>';
      else if (foto && foto.tipo !== o.tipo) h += '<p class="ft-mossa" role="status">' + t('Adesso i debiti sono sottratti: è quanto arriva ai soci.', 'Debts are now taken off: this is what reaches the owners.') + '</p>';
      else if (foto) h += '<p class="ft-mossa" role="status">' + t('L\'intervallo non si è mosso, ma ora poggia su qualcosa di più.', 'The range has not moved, but it now rests on firmer ground.') + '</p>';
      if (o.intervallo.lo < 0) h += nota('<p>' + t('Nel caso basso i debiti superano il valore dell\'azienda: ai soci non resterebbe niente, perciò l\'intervallo parte da zero.', 'In the low case debts exceed the value of the business: the owners would receive nothing, so the range starts at zero.') + '</p>');
      if (o.tipo === 'capitale' && o.beni > v.hi) h += nota('<p>' + t('I beni valgono più di tutto l\'intervallo. Prima di trattare, chiediti se vendere separatamente gli immobili.', 'The assets are worth more than the whole range. Before negotiating, ask whether to sell any property separately.') + '</p>');
      if (multiploEsempio() && o.pesoMultipli) h += nota('<p>' + t('Questo intervallo usa un <strong>multiplo di esempio</strong>. Serve a capire il meccanismo, non a trattare.', 'This range uses an <strong>example multiple</strong>. It shows how things work; do not negotiate with it.') + '</p>', 'forte');
    } else if (o.stato === 'debitiOltre') {
      h += '<h1 id="tit" tabindex="-1">' + t('I debiti superano il valore dell\'azienda', 'Debts exceed the value of the business') + '</h1><p class="ft-sotto">' + t('L\'azienda vale da ' + soldiT(o.lo.impresa) + ' a ' + soldiT(o.hi.impresa) + ', ma i debiti netti sono ' + soldiT(o.netti) + '. Con questi numeri ai soci non resta niente.', 'The business is worth ' + soldiT(o.lo.impresa) + ' to ' + soldiT(o.hi.impresa) + ', but net debt is ' + soldiT(o.netti) + '. On these numbers nothing is left for the owners.') + '</p>' + nota('<p>' + t('Non significa che non valga la pena parlarne: un compratore può accollarsi parte dei debiti. Prima controlla di non averne contato qualcuno due volte, poi parlane con un professionista.', 'It does not mean a sale is pointless: a buyer may take on part of the debt. First check that nothing is counted twice, then speak to a professional.') + '</p>');
    } else if (o.stato === 'ebitdaNegativo') {
      h += '<h1 id="tit" tabindex="-1">' + (o.beni != null ? t('Il punto fermo sono i beni: ' + soldiT(Math.max(0, o.beni)), 'Your firm ground is the assets: ' + soldiT(Math.max(0, o.beni))) : t('Per ora non c\'è un intervallo onesto da darti', 'For now there is no honest range to give you')) + '</h1><p class="ft-sotto">' + t('L\'EBITDA' + (o.rett.length ? ' rettificato' : '') + ' è ' + soldi(o.ebitda) + '. I metodi basati sugli utili qui non funzionano. Hai due strade: ripulire l\'utile dalle voci irripetibili, oppure inserire un piano credibile di ripresa.', (o.rett.length ? 'Adjusted ' : '') + 'EBITDA is ' + soldi(o.ebitda) + '. Methods based on profit do not work here. You have two routes: clean one-off items out of the profit, or enter a credible recovery plan.') + '</p>';
    } else if (o.stato === 'senzaMultiplo') {
      h += '<h1 id="tit" tabindex="-1">' + t('L\'utile adesso è positivo: manca il multiplo', 'Profit is now positive: the multiple is missing') + '</h1><p><a class="ft-primo" href="#/q/multiplo">' + t('Indica il multiplo', 'Enter the multiple') + '</a></p>';
    }
    var c = consigliato(o);
    if (o.stato !== 'senzaMultiplo') h += c ? '<div class="ft-prossimo"><p>' + (Object.keys(st.fatto).length ? t('Il prossimo passo utile', 'The next useful step') : t('Vuoi renderlo più solido? Comincia da qui', 'Want to make it more solid? Start here')) + '</p><a class="ft-primo" href="#/' + c + '/' + percorso(c)[0] + '">' + PASSI[c].tit + '</a></div>'
      : '<div class="ft-prossimo"><p>' + t('Hai fatto tutto il percorso', 'You have completed every step') + '</p><a class="ft-primo" href="#/p7/riepilogo">' + t('Apri il riepilogo', 'Open the summary') + '</a></div>';
    h += '<h2>' + t('Tutti i passi', 'All the steps') + '</h2><ol class="ft-passi">' + Object.keys(PASSI).map(function (f) {
      var p = PASSI[f], s = statoPasso(f, o), fatto = st.fatto[p.n] && p.n !== 7;
      return '<li' + (fatto ? ' class="ft-fatto"' : '') + '><a href="#/' + f + '/' + percorso(f)[0] + '"><span class="ft-n" aria-hidden="true">' + p.n + '</span><span class="ft-p"><strong>' + p.tit + '</strong> <span class="ft-tec">' + p.tec + '</span><small>' + (s || p.perche) + '</small></span>' + (fatto ? '<span class="ft-spunta">' + t('fatto', 'done') + '</span>' : '') + '</a></li>'; }).join('') + '</ol>';
    if (dv.length) h += '<h2>' + t('Da verificare', 'To be checked') + '</h2><p>' + t('Risposte incerte o ipotesi. Ognuna che confermi rende il numero più difendibile.', 'Uncertain answers and assumptions. Each one you confirm makes the number easier to defend.') + '</p><ul class="ft-dv">' + dv.map(function (x) { return '<li><a href="#/' + x.dove + '">' + x.testo + '</a></li>'; }).join('') + '</ul>';
    if (o.pesano && o.pesano.length) h += '<h2>' + t('Che cosa pesa di più', 'What moves it most') + '</h2>' + fattoriHtml(o);
    h += '<div class="ft-solo-tel">' + conti(o) + '</div>';
    h += '<p class="ft-piccolo ft-coda">' + avvertenza() + '</p>';
    return h;
  }
  function mossa(a, b) {
    var am = a.hi - a.lo, bm = b.hi - b.lo, d = b.b - a.b, pezzi = [];
    if (Math.abs(d) > Math.abs(a.b) * 0.005) pezzi.push(d > 0 ? t('è salito di circa ' + cortoV(d), 'has moved up by about ' + cortoV(d)) : t('è sceso di circa ' + cortoV(-d), 'has moved down by about ' + cortoV(-d)));
    if (Math.abs(bm - am) > am * 0.05) pezzi.push(bm < am ? t('è più stretto', 'is narrower') : t('è più largo', 'is wider'));
    return t('L\'intervallo ' + (pezzi.join('; ') || 'si è mosso appena') + '.', 'The range ' + (pezzi.join(' and ') || 'has barely moved') + '.');
  }
  function schermoBloccato(f) {
    return '<h1 id="tit" tabindex="-1">' + PASSI[f].tit + '</h1><p class="ft-sotto">' + PASSI[f].perche + '</p>' + nota('<p>' + t('Questo passo è nell\'app fAIrvalue per iPhone, iPad e Mac.', 'This step is in the fAIrvalue app for iPhone, iPad and Mac.') + '</p>') + '<p><a class="ft-primo" href="' + CONFIG.linkApp[lingua] + '">' + t('Scopri l\'app', 'See the app') + '</a></p><p><a href="#/risultato">' + t('Torna al risultato', 'Back to the result') + '</a></p>';
  }

  /* ================= Navigazione ================= */

  var qui = { f: null, s: null };
  function haRisultato() { var s = conta().stato; return s !== 'vuoto' && riprendi() === 'risultato'; }
  function vai(h) { if (location.hash === '#/' + h) disegna(); else location.hash = '#/' + h; }

  function disegna(tieni) {
    var p = location.hash.replace(/^#\/?/, '').split('/'), f = p[0], s = p[1], vecchio = qui.f;
    if (f && !st.cc) { f = ''; }
    if (f && f !== 'risultato' && percorso(f).indexOf(s) < 0) { if (f === 'p3') s = 'futuro'; else f = 'risultato'; }
    if (f === 'risultato' && !haRisultato()) { p = riprendi().split('/'); f = p[0]; s = p[1]; }
    if (/^p\d/.test(f) && ebitdaBilancio() == null) { f = 'q'; s = 'ebitda'; }
    if (s === 'pesi' && !pesiServono()) { if (f === 'p3') s = 'futuro'; else f = 'risultato'; }
    // Fotografia dell'intervallo quando si entra in un passo, per mostrare che cosa è cambiato
    if (f !== vecchio && f && f !== 'risultato' && haRisultato()) { var o = conta(); st.foto = o.stato === 'ok' ? Object.assign(chiuso(o.intervallo), { tipo: o.tipo }) : null; salva(); }
    if (f === 'q' && !haRisultato()) st.foto = null;
    qui = { f: f, s: s };
    document.body.setAttribute('data-schermo', f || 'inizio');
    if (!f) app.innerHTML = (esempio ? striscia() : '') + inizio();
    else if (f === 'risultato') app.innerHTML = striscia() + risultato();
    else if (bloccato(f)) app.innerHTML = striscia() + schermoBloccato(f);
    else {
      var x = S[s](), per_ = percorso(f), i = per_.indexOf(s), solo = per_.length === 1;
      var dove = f === 'q' ? t('Domanda', 'Question') + ' ' + (i + 1) + ' ' + t('di', 'of') + ' ' + per_.length : PASSI[f].tit + (solo ? '' : ', ' + (i + 1) + ' ' + t('di', 'of') + ' ' + per_.length);
      app.innerHTML = striscia() + '<div class="ft-dove"><span>' + dove + '</span>' + (haRisultato() ? '<a href="#/risultato">' + t('Vai al risultato', 'Go to the result') + '</a>' : '') + '</div>' +
        (solo ? '' : '<div class="ft-avanza" aria-hidden="true">' + per_.map(function (_, j) { return '<i' + (j <= i ? ' class="ft-si"' : '') + '></i>'; }).join('') + '</div>') +
        '<form novalidate class="ft-domanda"><h1 id="tit" tabindex="-1">' + x.tit + '</h1><p class="ft-sotto">' + x.sotto + '</p>' + x.corpo +
        '<p class="ft-errore" role="alert" hidden></p><div class="ft-nav"><button type="button" class="ft-indietro" data-az="indietro">' + t('Indietro', 'Back') + '</button><button type="submit" class="ft-primo">' + (i < per_.length - 1 ? t('Avanti', 'Next') : f === 'p7' ? t('Torna al risultato', 'Back to the result') : t('Vedi il risultato', 'See the result')) + '</button></div></form>';
    }
    aggiorna();
    if (!tieni) {
      window.scrollTo(0, 0);
      var h1 = document.getElementById('tit');
      if (h1 && vecchio !== null) h1.focus({ preventScroll: true });
    }
  }
  function striscia() { return esempio ? '<div class="ft-striscia"><span>' + t('Azienda di esempio: numeri inventati', 'Example company: invented numbers') + '</span><button type="button" class="ft-link" data-az="esci">' + t('Inserisci i tuoi', 'Enter your own') + '</button></div>' : ''; }

  function avanti() {
    var x = S[qui.s](), e = x.blocca && x.blocca(), box = app.querySelector('.ft-errore');
    var rotto = Array.prototype.filter.call(app.querySelectorAll('[data-f]'), function (n) { var l = letto(n.id); return !l.ok && !l.vuoto; })[0];
    app.querySelectorAll('[aria-invalid]').forEach(function (n) { n.removeAttribute('aria-invalid'); });
    if (rotto) e = [rotto.id, t('Questo numero non si legge. Scrivilo con sole cifre, per esempio 1.200.000.', 'This number cannot be read. Use digits only, for example 1,200,000.')];
    if (e) {
      box.textContent = e[1]; box.hidden = false;
      var n = e[0] && document.getElementById(e[0]);
      if (n) { n.setAttribute('aria-invalid', 'true'); n.closest('.ft-campo').appendChild(box); n.focus(); }
      return;
    }
    var p = percorso(qui.f), i = p.indexOf(qui.s);
    if (i < p.length - 1 && i >= 0) return vai(qui.f + '/' + p[i + 1]);
    if (PASSI[qui.f] && PASSI[qui.f].n !== 7) st.fatto[PASSI[qui.f].n] = 1;
    if (qui.f === 'q' && qui.s === 'beni') st.fatto[4] = 1;
    salva(); vai('risultato');
  }
  function indietro() {
    var p = percorso(qui.f), i = p.indexOf(qui.s);
    if (i > 0) vai(qui.f + '/' + p[i - 1]);
    else if (qui.f === 'q' && !haRisultato()) vai('');
    else vai('risultato');
  }

  /* ================= Aggiornamento dal vivo ================= */

  function aggiorna() {
    var o = conta();
    app.querySelectorAll('[data-f]').forEach(function (n) {
      var k = n.id, l = C.leggi(n.value, tipoDi(k)), e = document.getElementById(k + '-eco'), h = '';
      if (l.ok) {
        var dec = tipoDi(k) === 'decimale';
        if (!dec) {
          h = soldi(l.v) + (Math.abs(l.v) >= 1e6 ? ' <span>(' + C.breve(l.v / 1e6, lingua, 3) + ' ' + (Math.abs(l.v) === 1e6 ? t('milione', 'million') : t('milioni', 'million')) + ')</span>' : '');
          h += C.proposte(l, Number(n.dataset.soglia)).map(function (v) { return ' <button type="button" class="ft-forse" data-forse="' + k + '" data-v="' + v + '">' + t('Volevi dire ', 'Did you mean ') + soldi(v) + '?</button>'; }).join('');
        }
      } else if (!l.vuoto && !/^[-−+]$/.test(n.value.trim())) h = '<span class="ft-no">' + t('Non riesco a leggerlo', 'I cannot read this') + '</span>';
      e.innerHTML = h;
    });
    app.querySelectorAll('[data-vivo]').forEach(function (n) { var h = VIVI[n.dataset.vivo](); if (n._h !== h) { n._h = h; n.innerHTML = h; } });
    var pe = document.getElementById('peso-eco');
    if (pe) { var w = o.pesoMultipli; pe.innerHTML = '<span>' + t('Multipli', 'Multiples') + ' <strong>' + pct(w, 0) + '</strong><small>' + cortoV(o.multipli.b) + '</small></span><span>' + t('Flussi di cassa', 'Cash flows') + ' <strong>' + pct(100 - w, 0) + '</strong><small>' + cortoV(o.dcf.b) + '</small></span>'; }

    var ok = o.stato === 'ok', v = ok && chiuso(o.intervallo), ris = qui.f === 'risultato', dentro = !!qui.f;
    barra.hidden = !(dentro && !ris && ok && qui.f !== 'p7');
    if (!barra.hidden) barra.innerHTML = '<a href="#/' + (haRisultato() ? 'risultato' : 'q/' + qui.s) + '"><span>' + (o.tipo === 'capitale' ? t('Adesso, ai soci', 'Now, to the owners') : t('Adesso, prima dei debiti', 'Now, before debts')) + '</span><strong>' + estremi(v, cortoV) + '</strong></a>';
    var hl = '';
    if (dentro && ok && !ris) hl += '<h2>' + (o.tipo === 'capitale' ? t('Adesso, ai soci', 'Now, to the owners') : t('Adesso, prima dei debiti', 'Now, before debts')) + '</h2><p class="ft-lato-v">' + soldiT(v.lo) + '<br>' + soldiT(v.hi) + '</p>' + righello(v, { prima: st.foto && st.foto.tipo === o.tipo && C.tondo(st.foto.b) !== C.tondo(v.b) ? st.foto : null });
    if (dentro) hl += conti(o);
    if (dentro && !hl) hl = '<p class="ft-piccolo">' + t('Qui vedrai il risultato prendere forma, con tutti i passaggi.', 'The result will take shape here, with all the workings.') + '</p>';
    lato.innerHTML = hl; lato.hidden = !hl || qui.f === 'p7';
    foglio.innerHTML = o.bilancio != null && dentro && !bloccato('p7') ? pagina(o) : '';
    document.body.classList.toggle('ft-ha-foglio', !!foglio.innerHTML);
    document.getElementById('dati').hidden = !st.cc || esempio;
    document.getElementById('dati-testo').textContent = memoriaOk ? t('Bozza salvata solo in questo browser.', 'Draft saved in this browser only.') : t('Questo browser non permette di salvare: se chiudi la pagina perdi i dati.', 'This browser does not allow saving: if you close the page you lose the data.');
  }

  /* ================= Eventi ================= */

  app.addEventListener('input', function (e) {
    var n = e.target, k = n.dataset;
    if (k.f) { st.f[n.id] = n.value; if (n.value.trim()) { delete st.c['ns_' + n.id]; if (n.id === 'mlo' || n.id === 'mhi') delete st.c.ns_m; var b = app.querySelector('[data-ns="' + (n.id === 'mlo' || n.id === 'mhi' ? 'm' : n.id) + '"][aria-pressed="true"]'); if (b) { b.setAttribute('aria-pressed', 'false'); var tr = b.nextElementSibling; if (tr && /ft-(trattamento|nota)/.test(tr.className)) tr.remove(); var ca = b.closest('.ft-campo'); if (ca) ca.classList.remove('ft-campo--ns'); } } }
    else if (k.t) st.f[n.id] = n.value;
    else if ('peso' in k) st.f.peso = n.value;
    else return;
    salva(); aggiorna();
  });
  app.addEventListener('submit', function (e) { e.preventDefault(); avanti(); });
  document.addEventListener('click', function (e) {
    var n = e.target.closest('button'); if (!n) return;
    var d = n.dataset, y = window.scrollY;
    function ridisegna(sel) { salva(); disegna(true); window.scrollTo(0, y); var x = app.querySelector(sel); if (x) x.focus({ preventScroll: true }); }
    if (d.paese) { if (esempio) { esempio = false; st = carica() || vuota(); } st.cc = d.paese; st.cur = d.paese === 'CH' ? 'CHF' : 'EUR'; salva(); return vai('q/ebitda'); }
    if (d.c) {
      st.c[d.c] = d.v;
      if (d.c === 'anni') st.c.anni = Number(d.v);
      if (/^w/.test(d.c)) delete st.f[d.c];
      ridisegna('[data-c="' + d.c + '"][data-v="' + d.v + '"]');
      if (d.vai) { var s = qui.s; setTimeout(function () { if (qui.s === s) avanti(); }, 220); }
      else { var primo = app.querySelector('.ft-campo input'); if (primo && d.v !== 'pari' && d.c !== 'anni' && d.v !== 'ns' && d.v !== 'piano' && !primo.value) primo.focus({ preventScroll: true }); }
      return;
    }
    if (d.ns) { if (nonso(d.ns)) delete st.c['ns_' + d.ns]; else { st.c['ns_' + d.ns] = 1; if (d.ns === 'm') { delete st.f.mlo; delete st.f.mhi; delete st.f.mbase; } else delete st.f[d.ns]; } return ridisegna('[data-ns="' + d.ns + '"]'); }
    if (d.segno || d.forse) {
      var i = document.getElementById(d.segno || d.forse);
      if (d.forse) i.value = C.numero(Number(d.v), 0, lingua, st.cur);
      else i.value = /^\s*[-−]/.test(i.value) ? i.value.replace(/^\s*[-−]\s*/, '') : '−' + i.value.trim();
      i.dispatchEvent(new Event('input', { bubbles: true })); i.focus({ preventScroll: true }); return;
    }
    switch (d.az) {
      case 'indietro': return indietro();
      case 'valuta': st.cur = st.cur === 'CHF' ? 'EUR' : 'CHF'; return ridisegna('[data-az="valuta"]');
      case 'zero': st.f[d.k] = '0'; delete st.c['ns_' + d.k]; ridisegna('#x'); var l = document.getElementById('liq'); if (l) l.focus(); return;
      case 'riga': st.c.righe = (st.c.righe || 1) + 1; return ridisegna('#an' + st.c.righe);
      case 'copia': ['e', 't', 'i', 'c'].forEach(function (c) { st.f['p' + d.k + c] = st.f['p' + (d.k - 1) + c] || ''; }); return ridisegna('#p' + d.k + 'e');
      case 'esempio': esempio = true; st = aziendaEsempio(); return vai('risultato');
      case 'esci': esempio = false; st = carica() || vuota(); return vai('');
      case 'cancella': if (window.confirm(t('Cancellare tutti i numeri che hai inserito? Non si possono recuperare.', 'Delete all the numbers you entered? They cannot be recovered.'))) { cancella(); vai(''); } return;
      case 'stampa': window.print(); return;
    }
  });
  var titolo = document.title;
  window.addEventListener('beforeprint', function () { if (foglio.innerHTML) document.title = 'fAIrvalue ' + (st.f.nome || '').replace(/[\\/:*?"<>|]/g, ' ') + ' ' + new Date().toISOString().slice(0, 10); });
  window.addEventListener('afterprint', function () { document.title = titolo; });
  window.addEventListener('hashchange', function () { disegna(); });
  // Bozza cambiata in un'altra scheda
  window.addEventListener('storage', function (e) { if (e.key === CHIAVE && !esempio) { st = carica() || vuota(); disegna(true); } });

  disegna();
})();
