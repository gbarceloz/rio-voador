import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { instance: { exports: c } } = await WebAssembly.instantiate(readFileSync(new URL('../public/nucleo/nucleo.wasm', import.meta.url))), F = (p, n) => new Float32Array(c.memory.buffer, p, n);

test('a gota aguenta cutucão forte, volta a ser redonda e chega ao alvo', () => {
  const n = c.gota_montar(3), g = F(c.gota_saida(), n * 6), raios = () => Array.from({ length: n }, (_, i) => Math.hypot(g[i * 6], g[i * 6 + 1], g[i * 6 + 2])); assert.equal(n, 642);
  for (let i = 0; i < 40; i++) { c.gota_cutucar(Math.sin(i), Math.cos(i), 0.3, 6); c.gota_andar(6, 2, -1, 40, 40, 46, i / 20); } assert.ok(raios().every((r) => Number.isFinite(r) && r < 4), 'não explode');
  for (let i = 0; i < 400; i++) c.gota_andar(2, 1.5, 0.5, 0, 0, 46, i / 60); const r = raios(); assert.ok(Math.min(...r) > 0.85 && Math.max(...r) < 1.15, `raio de ${Math.min(...r)} a ${Math.max(...r)}`); assert.ok(Math.abs(c.gota_centro(0) - 1.5) < 0.02 && Math.abs(c.gota_centro(1) - 0.5) < 0.02);
});
test('o enxame monta a forma pedida e depois se solta', () => {
  c.enxame_montar(2000); const a = F(c.enxame_alvo(), 6000), s = F(c.enxame_saida(), 8000); for (let i = 0; i < 2000; i++) a.set([0.5, -0.25, 0], i * 3); c.enxame_formar(2000); const longe = () => { let d = 0; for (let i = 0; i < 2000; i++) d += Math.hypot(s[i * 4] - 0.5, s[i * 4 + 1] + 0.25); return d / 2000; };
  for (let i = 0; i < 300; i++) c.enxame_andar(2, i / 60, 1, 0, 0, 99, 99, 0, 1.7); assert.ok(longe() < 0.05, `sobrou ${longe()}`); for (let i = 0; i < 400; i++) c.enxame_andar(2, i / 60, 0, 0.5, 0, 0, 0, 2, 1.7); assert.ok(longe() > 0.4); assert.ok(s.every(Number.isFinite));
});
test('ar e fitas seguem finitos com vento de vendaval, e o raio chega ao chão', () => {
  const d = new Uint8Array(c.memory.buffer, c.ar_saida(), 160 * 96 * 4); for (let i = 0; i < 300; i++) { c.ar_soprar(Math.random(), Math.random(), 200, -200, 6, 1); c.ar_anel(0.5, 0.5, 60, 5); c.ar_andar(1 / 60, 9, i / 60); } for (let i = 0; i < 900; i++) c.ar_andar(1 / 60, 0, i / 60); assert.ok(d.every((v, i) => i % 4 > 1 || Math.abs(v - 127) < 60), 'o ar se acalma');
  c.fitas_montar(8, 1.78); for (let i = 0; i < 1200; i++) c.fitas_andar(2, i / 60, 3, 0.5, 0, 0, 2); assert.ok(F(c.fitas_saida(), 8 * 56 * 8).every((v) => Number.isFinite(v) && Math.abs(v) < 30));
  const n = c.raio_cair(0, 1.1, 0.2, -0.4, 77), r = F(c.raio_saida(), n * 6); assert.ok(n > 100 && n <= 1400); assert.ok(Math.min(...Array.from({ length: n }, (_, i) => r[i * 6 + 3])) < -0.39);
});
