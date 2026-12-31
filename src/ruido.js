// Volume de ruído que se repete sem emenda, base das nuvens e da névoa. Feito aqui para não baixar nada.
// R: bolhas (Perlin com Worley) · G e B: Worley de detalhe · A: Perlin suave
export function volumeDeRuido(L = 64) {
  const embaralhar = (x) => { x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d); x = Math.imul(x ^ (x >>> 12), 0x297a2d39); return (x ^ (x >>> 15)) >>> 0; };
  const aleat = (x, y, z, s) => embaralhar(x + y * 157 + z * 24_593 + s * 7_919) / 4294967296;
  const grades = new Map();
  const perlin = (x, y, z, n) => {
    let g = grades.get(n);
    if (!g) { g = new Float32Array(n * n * n * 3); for (let i = 0; i < n * n * n; i++) { const a = aleat(i, 1, 0, n) * 6.2832, c = aleat(i, 2, 0, n) * 2 - 1, r = Math.sqrt(1 - c * c); g.set([r * Math.cos(a), r * Math.sin(a), c], i * 3); } grades.set(n, g); }
    x *= n; y *= n; z *= n; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = x - X, b = y - Y, c = z - Z, s = (t) => t * t * t * (t * (t * 6 - 15) + 10), u = s(a), v = s(b), w = s(c);
    const p = (i, j, k) => { const q = ((((Z + k) % n) * n + ((Y + j) % n)) * n + ((X + i) % n)) * 3; return g[q] * (a - i) + g[q + 1] * (b - j) + g[q + 2] * (c - k); }, m = (p, q, t) => p + (q - p) * t;
    return m(m(m(p(0, 0, 0), p(1, 0, 0), u), m(p(0, 1, 0), p(1, 1, 0), u), v), m(m(p(0, 0, 1), p(1, 0, 1), u), m(p(0, 1, 1), p(1, 1, 1), u), v), w);
  };
  const pontos = new Map();
  const worley = (x, y, z, n) => {
    let g = pontos.get(n);
    if (!g) { g = new Float32Array(n * n * n * 3); for (let i = 0; i < g.length; i++) g[i] = aleat(i, 5, 3, n); pontos.set(n, g); }
    x *= n; y *= n; z *= n; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let d = 9;
    for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const q = ((((Z + k + n) % n) * n + ((Y + j + n) % n)) * n + ((X + i + n) % n)) * 3, a = X + i + g[q] - x, b = Y + j + g[q + 1] - y, c = Z + k + g[q + 2] - z, e = a * a + b * b + c * c; if (e < d) d = e;
    }
    return 1 - Math.min(1, Math.sqrt(d));
  };
  const s = new Uint8Array(L * L * L * 4), cab = (v) => Math.max(0, Math.min(255, v * 255));
  for (let k = 0, i = 0; k < L; k++) for (let j = 0; j < L; j++) for (let n = 0; n < L; n++, i += 4) {
    const x = n / L, y = j / L, z = k / L, p = perlin(x, y, z, 4) + perlin(x, y, z, 8) * 0.5 + perlin(x, y, z, 16) * 0.25, w4 = worley(x, y, z, 4), w8 = worley(x, y, z, 8), w16 = worley(x, y, z, 16);
    const w = w4 * 0.625 + w8 * 0.25 + w16 * 0.125, pn = p * 0.62 + 0.5;
    s[i] = cab((pn - (w - 1) * 0.0 - (1 - w) * 0.55) / 0.62 * 0.9); s[i + 1] = cab(w8 * 0.625 + w16 * 0.375); s[i + 2] = cab(w16); s[i + 3] = cab(pn);
  }
  return s;
}
