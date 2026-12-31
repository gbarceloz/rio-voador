// Busca de cidades: lista local instantânea + Open-Meteo para lugares menores.
const normal = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const paises = new Intl.DisplayNames(['pt-BR'], { type: 'region' });
let lista = [];
/** o mapa dos ventos vai do Caribe ao norte da Patagônia */
export const cabe = (lat, lon) => lat < 12.5 && lat > -39 && lon > -83 && lon < -32;

export async function carregarCidades() {
  const r = await fetch('./data/cidades.txt');
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const [cab, ...linhas] = (await r.text()).split('\n');
  const fusos = cab.split(',');
  lista = linhas.map((l) => {
    const [nome, reg, lat, lon, f, pop] = l.split('|');
    return { nome, reg, lat: +lat, lon: +lon, fuso: fusos[f], pop: +pop, busca: normal(nome) };
  });
  return lista;
}

export const regiao = (c) => c.regiao ?? (c.reg === c.reg.toUpperCase() ? c.reg : paises.of(c.reg.toUpperCase()));

export function buscarLocal(texto, max = 7) {
  const [nome, reg] = texto.split(/,|\s-\s/).map(normal);
  if (!nome) return [];
  const comeca = [], contem = [];
  for (const c of lista) {
    if (reg && !normal(regiao(c)).startsWith(reg)) continue;
    if (c.busca.startsWith(nome)) comeca.push(c);
    else if (c.busca.includes(` ${nome}`)) contem.push(c);
    if (comeca.length >= max) break;
  }
  // nome exato primeiro; a lista já vem por população
  comeca.sort((a, b) => (b.busca === nome) - (a.busca === nome));
  return [...comeca, ...contem].slice(0, max);
}

export async function buscarNaRede(texto, sinal) {
  const nome = texto.split(',')[0].trim();
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(nome)}&count=10&language=pt`, { signal: sinal });
  if (!r.ok) return [];
  return ((await r.json()).results ?? []).filter((c) => c.timezone && cabe(c.latitude, c.longitude)).map((c) => ({
    nome: c.name, regiao: [c.admin1, c.country].filter(Boolean).join(', '), lat: c.latitude, lon: c.longitude, fuso: c.timezone,
  }));
}

export function juntar(a, b, max = 8) {
  const saida = [...a];
  for (const c of b) if (!saida.some((o) => (o.nome === c.nome && regiao(o) === regiao(c)) || Math.hypot(o.lat - c.lat, o.lon - c.lon) < 0.25)) saida.push(c);
  return saida.slice(0, max);
}

const rad = Math.PI / 180;
export function distancia(a, b) {
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export function maisProxima(ponto, popMin = 0) {
  let m = null, d = Infinity;
  for (const c of lista) {
    if (c.pop < popMin || Math.abs(c.lat - ponto.lat) * 111 > d) continue;
    const k = distancia(ponto, c);
    if (k < d) { d = k; m = c; }
  }
  return m && { cidade: m, km: d };
}

/** Palpite inicial: a cidade que dá nome ao fuso do aparelho (America/Recife) ou a maior dele. */
export function peloFuso(fuso = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const nome = { 'America/Bahia': 'salvador', 'America/Araguaina': 'palmas' }[fuso] ?? normal(fuso.split('/').pop().replaceAll('_', ' '));
  const brasileira = (c) => c.reg === c.reg.toUpperCase();
  return lista.find((c) => c.busca === nome && (c.fuso === fuso || (brasileira(c) && fuso.startsWith('America/'))))
    ?? lista.find((c) => c.fuso === fuso) ?? lista.find((c) => c.nome === 'São Paulo');
}
