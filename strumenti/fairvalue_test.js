// Prove dei calcoli di finanza/fairvalue. Uso: node --test strumenti/fairvalue_test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../finanza/fairvalue-calcoli.js');

const vicino = (a, b, tol = 0.51) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);
const v = (s, t) => C.leggi(s, t).v;

test('numeri: formati italiani, svizzeri, inglesi', () => {
  for (const s of ['1.200.000', "1'200'000", '1’200’000', '1,200,000', '1 200 000', '1,2 mln', '1.2 mln', '1,2 milioni', '1.2m', '1.2 Mio.',
    '1200000', '€ 1.200.000', '1.200.000 €', 'CHF 1’200’000.–', "Fr. 1'200'000.-", '1.200.000,00', '1,200,000.00', '1200 mila', '1.200 mila', '1200k', '1.200 migliaia'])
    assert.equal(v(s), 1200000, s);
  assert.equal(v('1.200'), 1200);
  assert.equal(v('1,2'), 1.2);
  assert.equal(v('0,850 mln'), 850000);
  assert.equal(v('1.250 mln'), 1250000);
  assert.equal(v('1200,50'), 1200.5);
  assert.equal(v("1'200.50"), 1200.5);
});
test('numeri: negativi, zero, vuoti, illeggibili', () => {
  for (const s of ['-80.000', '−80.000', '(80.000)', '80.000-', '- 80 000 €', '–80k']) assert.equal(v(s), -80000, s);
  assert.equal(v('0'), 0); assert.ok(!Object.is(v('-0'), -0));
  assert.ok(C.leggi('').vuoto && C.leggi('  ').vuoto && C.leggi(null).vuoto);
  for (const s of ['abc', '1.20.000', '12.34.56', '1,2,3', '--5', 'circa 5', '.']) assert.equal(C.leggi(s).ok, false, s);
});
test('numeri: percentuali e multipli non hanno migliaia', () => {
  assert.equal(v('5,5', 'decimale'), 5.5); assert.equal(v('5.5x', 'decimale'), 5.5);
  assert.equal(v('10 %', 'decimale'), 10); assert.equal(v('1.500', 'decimale'), 1.5); assert.equal(v('6 volte', 'decimale'), 6);
});
test('numeri: proposta di migliaia o milioni', () => {
  assert.deepEqual(C.proposte(C.leggi('1,2'), 1e4), [1200000]);
  assert.deepEqual(C.proposte(C.leggi('850'), 1e4), [850000]);
  assert.deepEqual(C.proposte(C.leggi('1.200'), 1e4), [1200000]);
  assert.deepEqual(C.proposte(C.leggi('3'), 1e4), [3000, 3000000]);
  assert.deepEqual(C.proposte(C.leggi('0'), 1e4), []);
  assert.deepEqual(C.proposte(C.leggi('900.000'), 1e4), []);
});
test('numeri: francese, tedesco, spagnolo', () => {
  for (const s of ['1,2 millions', '1,2 million', '1 200 000 €', '1\u202f200\u202f000', '1200 mille', '1,2 Millionen', '1,2 Mio.', '1.200 Tsd.', '1200 Tausend',
    '1,2 millones', '1.200 mil', '1200 miles', 'TCHF 1200', '1200 kCHF', '1200 k€', '1,2 M€', '1,2 MCHF', '1\'200\'000 Franken', '1.200.000 francos', '1200000 euros'])
    assert.equal(v(s), 1200000, s);
  assert.equal(v('1 millón'), 1e6); assert.equal(v('1 Million'), 1e6); assert.equal(v('1 million'), 1e6);
  assert.equal(v('850 mille'), 850000); assert.equal(v('850 mil'), 850000); assert.equal(v('850T'), 850000);
  for (const s of ['5 fois', '5 mal', '5 veces', '5,0 x']) assert.equal(v(s, 'decimale'), 5, s);
  assert.equal(C.importo(1200000, 'fr', 'EUR'), '1\u202f200\u202f000\u00a0€');
  assert.equal(C.importo(-80000, 'de', 'EUR'), '\u221280.000\u00a0€');
  assert.equal(C.importo(1200000, 'de', 'CHF'), 'CHF\u00a01’200’000');
  assert.equal(C.breve(5.5, 'de'), '5,5'); assert.equal(C.breve(5.5, 'es'), '5,5');
  // ciò che lo strumento scrive, lo strumento lo rilegge
  for (const l of ['it', 'en', 'fr', 'de', 'es']) for (const c of ['EUR', 'CHF']) for (const n of [1200000, -80000, 950]) assert.equal(v(C.importo(n, l, c)), n, l + c + n);
});
test('scrittura dei numeri', () => {
  assert.equal(C.importo(1200000, 'it', 'EUR'), '1.200.000\u00a0€');
  assert.equal(C.importo(-80000, 'en', 'EUR'), '\u2212€80,000');
  assert.equal(C.importo(1200000, 'it', 'CHF'), 'CHF\u00a01’200’000');
  assert.equal(C.importo(-0.001, 'it', 'EUR'), '0\u00a0€');
  assert.equal(C.importo(1.2, 'it', 'EUR'), '1,20\u00a0€');
  assert.equal(C.breve(5.5, 'it'), '5,5'); assert.equal(C.breve(-10, 'en'), '\u221210');
  assert.equal(C.tondo(4803591), 4800000); assert.equal(C.tondo(7126056), 7130000); assert.equal(C.tondo(-0.2), 0);
});

test('DCF a mano: 100 per un anno, tasso 10%, crescita 0', () => {
  const d = C.dcf([100], 10, 0);       // 100/1,1 + (100/0,1)/1,1 = 90,909 + 909,09 = 1000
  vicino(d.valore, 1000, 1e-9); vicino(d.terminale, 1000, 1e-9);
  assert.equal(C.dcf([100], 5, 5), null); assert.equal(C.dcf([], 10, 0), null);
});
test('piano da ipotesi a mano', () => {
  const p = C.pianoDaIpotesi({ ebitda: 1000, ebitdaBilancio: 1000, crescita: 10, anni: 2, aliquota: 25, imposteImporto: null, ammortamenti: 100, investimenti: 100, circolante: 200 });
  // anno 1: 1100 - 25%*(1000) - 100 - 20 = 730. anno 2: 1210 - 277,5 - 100 - 22 = 810,5
  vicino(p[0].flusso, 730, 1e-6); vicino(p[1].flusso, 810.5, 1e-6);
  const q = C.pianoDaIpotesi({ ebitda: 1000, ebitdaBilancio: 800, crescita: 0, anni: 1, imposteImporto: 160, investimenti: 0 });
  vicino(q[0].imposte, 200, 1e-9);
});

// I numeri delle schermate dell'app (app/FairValue/img)
const app = () => ({
  ebitda: 900000, rettifiche: [{ id: 'a', v: 150000 }, { id: 'b', v: 30000 }, { id: 'c', v: -80000 }],
  multipli: C.multipli(5, 7, null), dcf: C.dcfCasi([550000, 625000, 700000], 10, 2), dcfConta: true, pesoMultipli: 60,
  sconti: [{ id: 'clienti', p: 5 }], debitiNoti: true, debiti: 900000, liquidita: 200000, altriDebiti: [], circolante: 0, beni: 2500000
});
test('stesso risultato dell\'app, all\'euro', () => {
  const i = app(), o = C.valuta(i);
  assert.equal(o.ebitda, 1000000);
  vicino(i.dcf.base.terminale, 8925000); vicino(i.dcf.b, 8247934); vicino(i.dcf.base.quotaTerminale, 0.813, 0.0005);
  vicino(o.intervallo.lo, 4803591); vicino(o.intervallo.b, 5854215); vicino(o.intervallo.hi, 7126056);
  const g = C.sensibilita([550000, 625000, 700000], 10, 2), M = x => (x / 1e6).toFixed(1);
  assert.deepEqual(g.celle.map(r => r.slice(0, 4).map(M)), [['9.6', '10.3', '11.0', '12.0'], ['8.4', '8.9', '9.4', '10.1'],
    ['7.4', '7.8', '8.2', '8.7'], ['6.7', '7.0', '7.3', '7.7'], ['6.1', '6.3', '6.6', '6.9']]);
});
test('i fattori sono in ordine di peso', () => {
  const f = C.valuta(app()).pesano;
  for (let k = 1; k < f.length; k++) assert.ok(Math.abs(f[k - 1].v) >= Math.abs(f[k].v));
  vicino(f.find(x => x.id === 'sconto').v, -344958.68);
  vicino(f.find(x => x.rif === 'a').v, 150000 * 6 * 0.6 * 0.95);
});

const base = x => Object.assign({ ebitda: 500000, rettifiche: [], multipli: C.multipli(4, 6), debitiNoti: true, debiti: 0, liquidita: 0 }, x);
test('casi limite', () => {
  let o = C.valuta(base({})); assert.deepEqual([o.intervallo.lo, o.intervallo.b, o.intervallo.hi, o.netti], [2e6, 2.5e6, 3e6, 0]);
  o = C.valuta(base({ debitiNoti: false })); assert.equal(o.tipo, 'impresa'); assert.equal(o.b.capitale, null);
  o = C.valuta(base({ liquidita: 100000 })); assert.equal(o.netti, -100000); assert.equal(o.intervallo.b, 2.6e6);
  assert.equal(C.valuta(base({ ebitda: -50000 })).stato, 'ebitdaNegativo');
  assert.equal(C.valuta(base({ ebitda: 0 })).stato, 'ebitdaNegativo');
  o = C.valuta(base({ ebitda: -50000, rettifiche: [{ id: 'x', v: 150000 }] })); assert.equal(o.stato, 'ok'); assert.equal(o.intervallo.b, 500000);
  assert.equal(C.valuta(base({ debiti: 4e6 })).stato, 'debitiOltre');
  o = C.valuta(base({ debiti: 2.2e6 })); assert.equal(o.stato, 'ok'); assert.ok(o.intervallo.lo < 0 && o.intervallo.hi > 0);
  assert.equal(C.valuta(base({ multipli: null })).stato, 'senzaMultiplo');
  assert.equal(C.valuta({ ebitda: null }).stato, 'vuoto');
  assert.equal(C.valuta(base({ sconti: [{ p: 60 }, { p: 60 }] })).sconto, 100);
  o = C.valuta(base({ circolante: -100000 })); assert.equal(o.intervallo.b, 2.4e6);
});
test('EBITDA negativo ma piano credibile: conta solo il DCF', () => {
  const o = C.valuta(base({ ebitda: -100, dcf: C.dcfCasi([100, 200, 300], 12, 1), dcfConta: true }));
  assert.equal(o.stato, 'ok'); assert.equal(o.pesoMultipli, 0);
});
test('tasso di esempio: il DCF non entra finché non lo decidi', () => {
  const d = C.dcfCasi([300000, 300000, 300000], 10, 0);
  assert.equal(C.valuta(base({ dcf: d, dcfConta: false })).pesoMultipli, 100);
  assert.equal(C.valuta(base({ dcf: d, dcfConta: true })).pesoMultipli, 50);
  assert.equal(C.valuta(base({ dcf: d, dcfConta: false, pesoMultipli: 70 })).pesoMultipli, 70);
});
test('DCF: tasso troppo vicino alla crescita, flussi negativi', () => {
  assert.equal(C.dcfCasi([100], 4, 3).stato, 'tassoVicino');
  assert.equal(C.dcfCasi([100, -50], 10, 1).stato, 'negativo');
});
test('multipli: uno solo, invertiti, base fuori', () => {
  assert.deepEqual(C.multipli(6, null), { lo: 5, base: 6, hi: 7, unico: true, baseFuori: false });
  assert.equal(C.multipli(7, 5).lo, 5); assert.equal(C.multipli(5, 7, 9).base, 6); assert.ok(C.multipli(5, 7, 9).baseFuori);
  assert.equal(C.multipli(null, null), null);
});
