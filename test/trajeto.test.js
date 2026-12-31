import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Ventos, Regioes } from '../src/ventos.js';
import { seguir, caminhos, resumir, correntes } from '../src/trajeto.js';

const abrir = (f) => { const b = gunzipSync(readFileSync(new URL(f, import.meta.url))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const V = new Ventos(abrir('./ventos-teste.bin')), R = new Regioes(abrir('../public/data/regioes.bin'));
const ref = JSON.parse(readFileSync(new URL('./referencia-trajetos.json', import.meta.url)));
const km = (a, b) => { const r = Math.PI / 180, h = Math.sin(((b[1] - a[1]) * r) / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(((b[0] - a[0]) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const mediana = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];

test('o trajeto bate com o cálculo independente nos dados originais', (t) => {
  const erros = [1, 2, 3, 4, 5].map(() => []), longe = [];
  for (const p of ref.pontos) {
    const c = seguir(V, p.lon, p.lat, p.p0, ref.t0, -120);
    for (let d = 1; d <= 5; d++) if (c.horas >= d * 24) erros[d - 1].push(km([c.pontos[d * 72], c.pontos[d * 72 + 1]], p.trajeto[d]));
    longe.push(km([p.lon, p.lat], p.trajeto[3]));
  }
  t.diagnostic(`${ref.pontos.length} trajetos, rodada ${ref.rodada}; em 3 dias o ar andou ${Math.round(mediana(longe))} km (mediana)`);
  erros.forEach((e, i) => t.diagnostic(`${i + 1} dia(s): diferença mediana de ${Math.round(mediana(e))} km`));
  assert.ok(mediana(erros[0]) < 20); assert.ok(mediana(erros[2]) < 80); assert.ok(mediana(erros[4]) < 200);
});

test('ir e voltar no tempo devolve ao mesmo lugar', () => {
  const e = [];
  for (const [lon, lat] of [[-46.6, -23.5], [-56.1, -15.6], [-49.3, -16.7], [-60, -3.1]]) {
    const ida = seguir(V, lon, lat, 850, 0, -48), n = ida.horas * 3, volta = seguir(V, ida.pontos[n], ida.pontos[n + 1], ida.pontos[n + 2], -ida.horas, ida.horas);
    e.push(km([lon, lat], [volta.pontos[n], volta.pontos[n + 1]]));
  }
  assert.ok(mediana(e) < 30, `erros: ${e.map(Math.round)}`);
});

test('regiões conhecidas caem no lugar certo', () => {
  const nat = (lon, lat) => R.nomes[R.emTerra(lon, lat)];
  assert.equal(nat(-60, -3.1), 'Amazônia'); assert.equal(nat(-47.9, -15.8), 'Cerrado'); assert.equal(nat(-46.6, -23.5), 'Mata Atlântica');
  assert.equal(nat(-43.2, -22.9), 'Mata Atlântica'); assert.equal(nat(-39.3, -7.2), 'Caatinga'); assert.equal(nat(-57, -18), 'Pantanal');
  assert.equal(R.nomes[R.natureza(-25, -5)], 'Atlântico tropical'); assert.equal(R.nomes[R.natureza(-80, -20)], 'Pacífico'); assert.equal(R.nomes[R.natureza(-68, -20)], 'Andes');
  assert.equal(R.lugares[R.lugar(-56, -13)], 'Mato Grosso'); assert.equal(R.lugares[R.lugar(-64, -17)], 'Bolívia');
});

test('o resumo é coerente em todas as capitais', () => {
  for (const [lat, lon] of [[-23.55, -46.63], [-15.8, -47.9], [-30, -51.2], [-20.4, -54.6], [-8.05, -34.9], [-3.1, -60], [-16.5, -68.1], [-34.6, -58.4], [4.6, -74.1], [-9.97, -67.8]]) {
    const c = caminhos(V, { lat, lon }, 6), r = resumir(V, R, c, 6, { lat, lon });
    assert.equal(c.length, 60); assert.equal(r.dias.length, 5);
    for (const { pontos, horas } of c) for (let h = 0; h <= horas; h++) assert.ok(Number.isFinite(pontos[h * 3]) && pontos[h * 3 + 2] >= 299 && pontos[h * 3 + 2] < 1050);
    if (r.destaque) { assert.ok(r.destaque.n >= 30 && r.destaque.n <= 60); ((r.destaque.parado) ? assert.equal : assert.notEqual)(r.destaque.nome, r.casa); assert.ok(r.destaque.horas > 0 && r.destaque.horas <= 120); }
    const soma = r.vapor.partes.reduce((a, p) => a + p.parte, r.vapor.antes);
    assert.ok(soma > 0.85 && soma < 1.001, `vapor soma ${soma}`);
  }
});

test('o rio na tela só tem pontos válidos', () => {
  const k = correntes(V, 6, 300);
  assert.equal(k.n, 300); assert.ok(k.dados.every(Number.isFinite));
});

test('a vazão tem a ordem de grandeza publicada (0 a 5 vezes o Amazonas)', () => {
  const m = Array.from({ length: 21 }, (_, i) => V.vazao(-120 + i * 6)).reduce((a, b) => a + b) / 21;
  assert.ok(m > -2e5 && m < 1e6, `média ${m} t/s`);
});
