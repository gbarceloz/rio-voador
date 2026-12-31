// Bancada: desenha uma cena parada para conferir a imagem. Só existe no ambiente de desenvolvimento.
import { Palco } from '../src/palco.js';
import '@fontsource-variable/truculenta/standard.css';
import { abrirNucleo } from '../src/nucleo.js';
const nucleo = new URL('/nucleo/nucleo.wasm', location).href; await abrirNucleo(nucleo);
const q = new URLSearchParams(location.search), leve = q.has('leve'), palco = window.palco = new Palco(document.getElementById('c'), { leve });
const w = new Worker(new URL('../src/trajeto.worker.js', import.meta.url), { type: 'module' }); let id = 0; const espera = new Map(); w.onmessage = ({ data }) => { const [ok, erro] = espera.get(data.id); data.erro ? erro(new Error(data.erro)) : ok(data.r); }; const pedir = (tipo, m) => new Promise((ok, erro) => { espera.set(++id, [ok, erro]); w.postMessage({ id, tipo, ...m }); });
palco.ruido(await pedir('ruido', { url: nucleo }), 64); const d = await pedir('dados', { ventos: [new URL('/data/ventos.bin', location).href], regioes: new URL('/data/regioes.bin', location).href, linhas: leve ? 1200 : 2600 }); palco.mapa.correntes(d.correntes);
const cidade = JSON.parse(q.get('cidade') ?? '{"nome":"Campo Grande","lat":-20.44,"lon":-54.65}'), c = await pedir('cidade', { cidade, ref: d.ref }); palco.cidade(cidade, c.pontos, c.resumo); palco.mapa.revela = 130; await Promise.all([palco.floresta.pronta, palco.mapa.pronta]);
await palco.moldar('320 mil'); await palco.quadros.carregar(); palco.semGravura = q.has('real'); palco.limpo = q.has('limpo'); palco.semNome = q.has('semnome'); // as fotos do modo parado servem para qualquer cidade

window.foto = (de, pDe, t = 20, para = null, k = 0, pPara = 0) => { palco.t = t; const a = performance.now(); const o = { de, para, k, pDe, pPara }; palco.quadro(0.001, o); for (let i = 0; i < 220; i++) palco.frente.andar(1 / 60, t + i / 60, palco.estado); palco.t = t; palco.quadro(0.001, o); palco.render.getContext().finish(); return performance.now() - a; }; window.pronto = true;
