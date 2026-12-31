import test from 'node:test';
import assert from 'node:assert/strict';
import { lerPrevisao, proximaChuva, porDia, calendario, doModelo } from '../src/chuva.js';
const H = 3_600_000, t0 = Date.UTC(2026, 11, 31, 12), agora = t0 + 20 * 60_000;
const api = (mm, chance, chove = 0) => lerPrevisao({ current: { temperature_2m: 22, cloud_cover: 60, precipitation: chove, is_day: 1 }, hourly: { time: mm.map((_, i) => t0 / 1000 + i * 3600), precipitation: mm, precipitation_probability: chance, weather_code: mm.map((v) => (v > 5 ? 95 : 3)) } });
test('acha a primeira hora que molha de verdade, e não a garoa improvável', () => {
  const c = proximaChuva(api([0, 0, 0.1, 0.6, 0, 6, 2, 0, 0, 0], [0, 5, 80, 20, 30, 70, 60, 10, 0, 0]), agora);
  assert.equal(c.estado, 'marcada'); assert.equal(c.ini, t0 + 4 * H); assert.equal(c.fim, t0 + 6 * H); assert.equal(c.mm, 8); assert.equal(c.chance, 70); assert.equal(c.raio, true);
});
test('uma hora seca no meio não divide a chuva; duas dividem', () => {
  assert.equal(proximaChuva(api([0, 0, 1, 0, 1, 0, 0, 3], Array(8).fill(90)), agora).fim, t0 + 4 * H);
});
test('chovendo agora, e sem chuva nos próximos dias', () => {
  assert.equal(proximaChuva(api([0, 1, 1, 0, 0, 0], Array(6).fill(90), 0.4), agora).estado, 'agora');
  assert.equal(proximaChuva(api([0, 0, 0, 0], [0, 0, 0, 0]), agora).estado, 'seca');
});
test('a hora em curso promete chuva que ainda não caiu: nunca marca no passado', () => {
  const c = proximaChuva(api([0, 1, 1, 0, 0], Array(5).fill(90), 0), agora); assert.equal(c.estado, 'marcada'); assert.ok(c.ini >= agora);
});
test('os dias seguem o fuso da cidade', () => {
  const d = porDia(api(Array(30).fill(1), Array(30).fill(50)), agora, 'America/Sao_Paulo'); assert.equal(d[0].chave, '2026-12-31'); assert.equal(d[1].chave, '2027-01-01'); assert.equal(d[0].mm, 16);
});
test('reserva do GFS e calendário válido', () => {
  const c = proximaChuva(doModelo([{ ini: t0, fim: t0 + 6 * H, mm: 0.2 }, { ini: t0 + 6 * H, fim: t0 + 12 * H, mm: 4 }]), agora); assert.equal(c.ini, t0 + 6 * H); assert.equal(c.chance, null);
  const ics = calendario(c, 'Mogi, SP', agora); assert.match(ics, /DTSTART:20261231T180000Z\r\n/); assert.match(ics, /SUMMARY:Chuva em Mogi\\, SP/);
});
