// De onde veio este ar? Anda para trás no tempo, seguindo o vento em três dimensões.
const RAD = Math.PI / 180, GRAU = 111_194.93; // metros por grau
export const HORAS = 120, PONTOS = 60;
const ALTURAS = [300, 800, 1400, 2100, 3000]; // metros acima do chão
const AMAZONIA = 'Amazônia';

/** pressão (hPa) → altura (m), atmosfera padrão */
export const altura = (p) => 44_331 * (1 - (p / 1013.25) ** 0.1903);

/** Um passo de Runge-Kutta. x = [lon, lat, p]; d em horas, negativo para o passado. */
function passo(V, t, x, d) {
  const f = (h, lon, lat, p) => { const v = V.vento(h, lon, lat, p); return [(v[0] * 3600) / (GRAU * Math.cos(lat * RAD)), (v[1] * 3600) / GRAU, v[2] * 36]; };
  const [a, b, c] = x, k1 = f(t, a, b, c), m = d / 2;
  const k2 = f(t + m, a + k1[0] * m, b + k1[1] * m, c + k1[2] * m), k3 = f(t + m, a + k2[0] * m, b + k2[1] * m, c + k2[2] * m);
  const k4 = f(t + d, a + k3[0] * d, b + k3[1] * d, c + k3[2] * d);
  for (let i = 0; i < 3; i++) x[i] += ((k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) * d) / 6;
  x[2] = Math.min(V.chao(x[0], x[1]) - 5, Math.max(300, x[2])); // não entra no chão
}

/** Segue um ponto por `horas` (negativo = passado) e guarda a posição de hora em hora. Para na borda do mapa. */
export function seguir(V, lon, lat, p, t0, horas, porHora = 3) {
  const s = Math.sign(horas), n = Math.abs(horas), sai = new Float32Array((n + 1) * 3), x = [lon, lat, Math.min(p, V.chao(lon, lat) - 5)];
  sai.set(x, 0); let k = 0;
  for (let h = 1; h <= n; h++) {
    for (let i = 0; i < porHora; i++) passo(V, t0 + s * (h - 1 + i / porHora), x, s / porHora);
    if (!V.dentro(x[0], x[1])) break;
    sai.set(x, h * 3); k = h;
  }
  return { pontos: sai, horas: k };
}

/** Os 60 caminhos: 12 pontos num raio de 40 km, em 5 alturas. */
export function caminhos(V, { lat, lon }, t0, horas = HORAS) {
  const saida = [];
  for (let i = 0; i < PONTOS / ALTURAS.length; i++) {
    const r = (40 / 111.2) * Math.sqrt(i / 11), a = i * 2.39996, x = lon + (r * Math.cos(a)) / Math.cos(lat * RAD), y = lat + r * Math.sin(a), ps = V.chao(x, y);
    for (const z of ALTURAS) saida.push(seguir(V, x, y, ps * Math.exp(-z / 8400), t0, -horas));
  }
  return saida;
}

/**
 * Onde o vapor entrou no ar (método de Sodemann e colegas, 2008).
 * Do ponto mais antigo ao mais novo: se a umidade sobe, a região embaixo ganha crédito; se chove no caminho, todos perdem na mesma proporção.
 */
export function origemDoVapor(V, R, cams, t0) {
  const nomes = R.nomes, soma = new Float64Array(nomes.length); let antes = 0, total = 0;
  for (const c of cams) {
    const n = Math.floor(c.horas / 6); if (n < 2) continue;
    const q = (k) => V.umidade(t0 - k * 6, c.pontos[k * 18], c.pontos[k * 18 + 1], c.pontos[k * 18 + 2]);
    const f = new Float64Array(nomes.length); let ini = q(n), atual = ini;
    for (let k = n - 1; k >= 0; k--) {
      const novo = q(k), d = novo - atual;
      if (d > 0.3) { const j = (k * 6 + 3) * 3, g = R.natureza(c.pontos[j], c.pontos[j + 1]); if (g < nomes.length) f[g] += d; else ini += d; } else if (d < 0) { const r = novo / Math.max(atual, 0.01); for (let i = 0; i < f.length; i++) f[i] *= r; ini *= r; } else ini += d;
      atual = novo;
    }
    for (let i = 0; i < f.length; i++) soma[i] += f[i];
    antes += ini; total += atual;
  }
  if (!total) return { partes: [], antes: 1 };
  const partes = [...soma].map((v, i) => ({ nome: nomes[i], parte: v / total })).filter((p) => p.parte > 0.03).sort((a, b) => b.parte - a.parte);
  return { partes, antes: antes / total };
}

function moda(lista) {
  const m = new Map(); let melhor = null, n = 0;
  for (const v of lista) { const k = (m.get(v) ?? 0) + 1; m.set(v, k); if (k > n) { n = k; melhor = v; } }
  return { valor: melhor, n };
}
const mediana = (l) => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1]; };

/** Resume os caminhos em fatos. Nenhum texto sai daqui: só números, para poderem ser conferidos. */
export function resumir(V, R, cams, t0, cidade) {
  const nomes = R.nomes, am = nomes.indexOf(AMAZONIA), N = cams.length;
  const reg = cams.map((c) => Array.from({ length: c.horas + 1 }, (_, h) => R.natureza(c.pontos[h * 3], c.pontos[h * 3 + 1])));
  const em = (h) => reg.filter((r) => r.length > h).map((r) => r[h]);
  const casa = R.emTerra(cidade.lon, cidade.lat);
  // passou = ficou pelo menos 3 horas em cima
  const passou = nomes.map((_, g) => reg.filter((r) => { let k = 0; for (const x of r) if (x === g && ++k >= 3) return true; return false; }).length);
  const quandoAm = reg.map((r) => { let k = 0; for (let h = 0; h < r.length; h++) if (r[h] === am && ++k >= 3) return h - 2; return -1; }).filter((h) => h >= 0);

  let destaque = null;
  if (casa !== am && passou[am] >= N / 2) {
    // "estava lá há X" só vale se a maioria estava lá na mesma hora; senão, cada caminho cruzou a floresta num momento, e o verbo é "passou"
    const juntos = Array.from({ length: 19 }, (_, i) => ({ h: 12 + i * 6, n: em(12 + i * 6).filter((x) => x === am).length })), pico = Math.max(...juntos.map((x) => x.n)), m = juntos.filter((x) => x.n >= Math.max(N * 0.6, pico * 0.85)).at(-1);
    destaque = m ? { nome: AMAZONIA, horas: m.h, n: m.n } : { nome: AMAZONIA, horas: mediana(quandoAm), n: passou[am], passou: true };
  }
  if (!destaque) { // a região, fora a da cidade, onde o ar passou mais tempo; e o dia mais distante em que quase todos estavam nela
    const tempo = nomes.map((_, g) => (g === casa ? 0 : reg.reduce((k, r) => k + r.filter((x) => x === g).length, 0))), g = tempo.indexOf(Math.max(...tempo));
    const parte = [12, 24, 48, 72, 96, 120].map((h) => ({ h, n: em(h).filter((x) => x === g).length })), pico = Math.max(...parte.map((x) => x.n));
    if (pico >= N / 2) { const m = parte.filter((x) => x.n >= pico * 0.85).at(-1); destaque = { nome: nomes[g], horas: m.h, n: m.n }; }
  }
  if (!destaque && casa >= 0) { // não veio de fora: há quanto tempo a maioria está na mesma região da cidade
    const h = [24, 48, 72, 96, 120].filter((x) => em(x).filter((g) => g === casa).length >= N * 0.6).at(-1);
    if (h) destaque = { nome: nomes[casa], horas: h, n: em(h).filter((g) => g === casa).length, parado: true };
  }
  const dias = [1, 2, 3, 4, 5].map((d) => {
    const h = d * 24, vivos = cams.filter((c) => c.horas >= h);
    if (vivos.length < N / 4) return { d, n: vivos.length, fora: true };
    const nat = moda(vivos.map((c) => R.natureza(c.pontos[h * 3], c.pontos[h * 3 + 1])));
    const la = vivos.filter((c) => R.natureza(c.pontos[h * 3], c.pontos[h * 3 + 1]) === nat.valor);
    const lug = moda(la.map((c) => R.lugar(c.pontos[h * 3], c.pontos[h * 3 + 1])));
    return { d, natureza: nomes[nat.valor], n: nat.n, lugar: R.lugares[lug.valor] || '', altura: mediana(vivos.map((c) => altura(c.pontos[h * 3 + 2]))) };
  });
  // o caminho do meio: o mais perto de todos os outros, para a câmera seguir e para medir a distância
  let meio = 0, menor = Infinity;
  for (let i = 0; i < N; i++) {
    let s = 0;
    for (let j = 0; j < N; j++) for (let h = 12; h <= HORAS; h += 12) { const a = Math.min(h, cams[i].horas) * 3, b = Math.min(h, cams[j].horas) * 3; s += Math.hypot(cams[i].pontos[a] - cams[j].pontos[b], cams[i].pontos[a + 1] - cams[j].pontos[b + 1]); }
    if (s < menor) { menor = s; meio = i; }
  }
  let km = 0; { const { pontos: p, horas } = cams[meio]; for (let h = 1; h <= horas; h++) km += Math.hypot((p[h * 3] - p[h * 3 - 3]) * Math.cos(p[h * 3 + 1] * RAD), p[h * 3 + 1] - p[h * 3 - 2]) * 111.2; }
  return { total: N, casa: nomes[casa] ?? '', destaque, amazonia: passou[am], dias, meio, km, horasDoMeio: cams[meio].horas, vapor: origemDoVapor(V, R, cams, t0) };
}

/** Linhas de corrente do ar úmido nas últimas `horas`: viram o rio na tela. Mais linhas onde passa mais vapor. */
export function correntes(V, t0, n = 2600, horas = 48, passos = 32, semente = 7) {
  const acaso = () => (semente = (semente * 16807) % 2147483647) / 2147483647, dados = new Float32Array(n * passos * 4), meio = horas / 2;
  let k = 0, tentativas = 0;
  while (k < n && tentativas++ < n * 60) {
    const lon = -84 + acaso() * 54, lat = 13 - acaso() * 51, p = 930 - acaso() ** 1.3 * 230, ps = V.chao(lon, lat);
    if (p > ps - 12) continue;
    const [u, v] = V.vento(t0 - meio, lon, lat, p), q = V.umidade(t0 - meio, lon, lat, p);
    if (acaso() > ((Math.hypot(u, v) * q) / 210) ** 1.8) continue;
    // metade do caminho para trás, metade para a frente, sempre com o vento de cada hora
    const tras = seguir(V, lon, lat, p, t0 - meio, -meio, 1), frente = seguir(V, lon, lat, p, t0 - meio, meio, 1);
    for (let s = 0; s < passos; s++) {
      const h = (s / (passos - 1)) * horas - meio, c = h < 0 ? tras : frente, a = Math.min(Math.abs(h), c.horas), i = Math.floor(a), f = a - i, j = Math.min(i + 1, c.horas), z = c.pontos;
      const x = z[i * 3] * (1 - f) + z[j * 3] * f, y = z[i * 3 + 1] * (1 - f) + z[j * 3 + 1] * f, w = z[i * 3 + 2] * (1 - f) + z[j * 3 + 2] * f;
      dados.set([x, y, altura(w), Math.abs(h) > c.horas + 1 ? 0 : V.umidade(t0 - meio + h, x, y, w)], (k * passos + s) * 4);
    }
    k++;
  }
  return { dados: dados.subarray(0, k * passos * 4), n: k, passos };
}
