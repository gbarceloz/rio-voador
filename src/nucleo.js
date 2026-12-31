// Ponte com as camadas em C++ (pasta nucleo/). A física anda em passos fixos de 1/120 s, seja qual for a tela.
let c = null;
export async function abrirNucleo(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`núcleo: HTTP ${r.status}`);
  c = (await WebAssembly.instantiate(await r.arrayBuffer())).instance.exports; return c;
}
const F = (p, n) => new Float32Array(c.memory.buffer, p, n);

/** Conta quantos passos de 1/120 s cabem neste quadro, sem deixar acumular depois de uma pausa. */
export class Relogio { constructor() { this.resto = 0; } passos(dt) { this.resto = Math.min(this.resto + dt, 6 / 120); const n = Math.floor(this.resto * 120 + 1e-4); this.resto -= n / 120; return n; } }

export class Gota {
  constructor() { this.n = c.gota_montar(3); this.faces = new Uint16Array(new Int32Array(c.memory.buffer, c.gota_faces(), c.gota_nfaces() * 3)); this.dados = F(c.gota_saida(), this.n * 6); }
  andar(p, x, y, vx, vy, mola, t) { c.gota_andar(p, x, y, vx, vy, mola, t); this.x = c.gota_centro(0); this.y = c.gota_centro(1); }
  cutucar(x, y, z, f) { c.gota_cutucar(x, y, z, f); } por(x, y) { c.gota_por(x, y); }
}
export class Ar {
  constructor() { this.dados = new Uint8Array(c.memory.buffer, c.ar_saida(), 160 * 96 * 4); }
  soprar(x, y, u, v, raio, tinta) { c.ar_soprar(x, y, u, v, raio, tinta); } anel(x, y, f, r) { c.ar_anel(x, y, f, r); } andar(dt, brisa, t) { c.ar_andar(dt, brisa, t); }
}
export class Enxame {
  constructor(n) { this.n = n; c.enxame_montar(n); this.alvo = F(c.enxame_alvo(), n * 3); this.dados = F(c.enxame_saida(), n * 4); }
  /** pontos: Float32Array de x, y, z; altura da tela = 2 */
  formar(pontos) { const q = Math.min(this.n, pontos.length / 3); this.alvo.set(pontos.subarray(0, q * 3)); c.enxame_formar(q); }
  andar(p, t, o) { c.enxame_andar(p, t, o.ordem, o.vento, o.subir, o.cx, o.cy, o.sopro, o.larg); }
}
export class Fitas { constructor(n, larg) { this.f = n; c.fitas_montar(n, larg); this.dados = F(c.fitas_saida(), n * 56 * 8); } andar(p, t, forca, inclina, cx, cy, sopro) { c.fitas_andar(p, t, forca, inclina, cx, cy, sopro); } }
export function raio(x0, y0, x1, y1, semente) { const n = c.raio_cair(x0, y0, x1, y1, semente); return F(c.raio_saida(), n * 6); }
export function ruido() { return new Uint8Array(c.memory.buffer, c.ruido_fazer(), 64 ** 3 * 4); }
