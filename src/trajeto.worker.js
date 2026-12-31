// Contas pesadas fora da tela: abre o arquivo de ventos, refaz os caminhos e monta o rio.
import { Ventos, Regioes, descompactar } from './ventos.js';
import { caminhos, resumir, correntes } from './trajeto.js';
import { abrirNucleo, ruido } from './nucleo.js';

let V, R;
const pegar = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status}`); return descompactar(r); };
const responder = {
  async ruido({ url }) { await abrirNucleo(url); const d = ruido().slice(); return [d, [d.buffer]]; },
  async dados({ ventos, regioes, linhas }) {
    const reg = pegar(regioes); let erro = null;
    for (const url of ventos) { // o mais novo primeiro; se falhar, a cópia que veio com o site
      try { V = new Ventos(await pegar(url)); erro = null; break; } catch (e) { erro = e; }
    }
    if (erro) throw erro;
    R = new Regioes(await reg);
    const agora = Date.now(), h = Math.min(Math.max(V.paraHora(agora), V.horas[0] + 120), V.horas.at(-1));
    const vaz = []; for (let k = h - 120; k <= h; k += 6) vaz.push(V.vazao(k) / 1000);
    let alisio = 0, n = 0; for (let lon = -44; lon <= -34; lon += 2) for (let lat = -2; lat <= 4; lat += 2) { const [u, v] = V.vento(h, lon, lat, 925); alisio += Math.hypot(u, v); n++; }
    const c = correntes(V, h, linhas);
    return [{ ciclo: V.cab.ciclo * 1000, ref: V.paraMs(h), atraso: agora - V.paraMs(h), vazao: { media: vaz.reduce((a, b) => a + b) / vaz.length, agora: vaz.at(-1), serie: vaz }, alisio: alisio / n, correntes: c }, [c.dados.buffer]];
  },
  cidade({ cidade, ref }) {
    const h = V.paraHora(ref), cams = caminhos(V, cidade, h), r = resumir(V, R, cams, h, cidade), pontos = new Float32Array(cams.length * 121 * 3);
    cams.forEach((c, i) => { pontos.set(c.pontos, i * 363); for (let k = c.horas + 1; k <= 120; k++) pontos.set(c.pontos.subarray(c.horas * 3, c.horas * 3 + 3), (i * 121 + k) * 3); });
    // umidade ao longo do caminho do meio, de agora para trás
    const m = cams[r.meio], umidade = Array.from({ length: Math.floor(m.horas / 3) + 1 }, (_, k) => V.umidade(h - k * 3, m.pontos[k * 9], m.pontos[k * 9 + 1], m.pontos[k * 9 + 2]));
    return [{ resumo: r, pontos, vivas: Uint8Array.from(cams, (c) => c.horas), umidade, chuvaGfs: V.chuvaEm(cidade.lon, cidade.lat) }, [pontos.buffer]];
  },
  /** Onde está agora o ar que vai chover na hora `quando`. */
  chegada({ cidade, ref, quando }) {
    const h1 = V.paraHora(quando), h0 = V.paraHora(ref), d = Math.round(h1 - h0);
    if (d < 3 || h1 > V.horas.at(-1)) return [null, []];
    const cams = caminhos(V, cidade, h1, d).filter((c) => c.horas >= d); if (cams.length < 30) return [null, []];
    const conta = new Map(); // o lugar onde está a maior parte deles
    for (const c of cams) { const x = c.pontos[d * 3], y = c.pontos[d * 3 + 1], k = `${R.lugares[R.lugar(x, y)] || ''}|${R.nomes[R.natureza(x, y)] ?? ''}`, g = conta.get(k) ?? { n: 0, x: 0, y: 0 }; g.n++; g.x += x; g.y += y; conta.set(k, g); }
    const [k, g] = [...conta].sort((a, b) => b[1].n - a[1].n)[0], [lugar, natureza] = k.split('|'), lon = g.x / g.n, lat = g.y / g.n;
    const km = Math.hypot((lon - cidade.lon) * Math.cos((cidade.lat * Math.PI) / 180), lat - cidade.lat) * 111.2;
    return [{ lugar, natureza, horas: d, n: g.n, total: cams.length, lon, lat, km }, []];
  },
};
self.onmessage = async ({ data: { id, tipo, ...m } }) => {
  try { const [r, passar] = await responder[tipo](m); self.postMessage({ id, r }, passar); } catch (e) { self.postMessage({ id, erro: String(e?.message ?? e) }); }
};
