import './style.css';
import { carregarCidades, buscarLocal, buscarNaRede, juntar, regiao, maisProxima, peloFuso, cabe } from './cidades.js';
import { Roteiro, animar, parado as semMovimento } from './roteiro.js';
import { buscarPrevisao, doModelo, proximaChuva, porDia, calendario } from './chuva.js';
import * as H from './historia.js';
import { Som } from './som.js';
import { CAP } from './gl/capitulos.js';
import { abrirNucleo } from './nucleo.js';
import { girar, botoes, galeria, chuvaDeBarras, dica } from './enfeites.js';

const $ = (id) => document.getElementById(id), HORA = 3_600_000, DIA = 24 * HORA, raiz = document.documentElement;
const no = (tag, at = {}, ...filhos) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(at)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : v !== false && v != null && e.setAttribute(k, v === true ? '' : v); e.append(...filhos.filter((f) => f != null)); return e; };
const escrever = (id, t) => { const e = $(id); if (e.dataset.t === t) return; e.dataset.t = t; e.textContent = t; if (e.matches('.fala, h1')) animar(e); };
const embutida = window.self !== window.top; // dentro de outra página, baixar arquivo e localização são bloqueados
const leve = matchMedia('(pointer: coarse)').matches || innerWidth < 760;

let parado = semMovimento, palco = null, dados = null, cidade = null, ar = null, previsao = null, chuva = null, vez = 0;
const roteiro = new Roteiro(), som = new Som();

// ---------- o trabalhador que faz as contas
const w = new Worker(new URL('./trajeto.worker.js', import.meta.url), { type: 'module' }), espera = new Map(); let ids = 0;
w.onmessage = ({ data }) => { const [ok, erro] = espera.get(data.id); espera.delete(data.id); data.erro ? erro(new Error(data.erro)) : ok(data.r); };
w.onerror = () => { for (const [, erro] of espera.values()) erro(new Error('o cálculo não pôde começar')); espera.clear(); };
const pedir = (tipo, m = {}) => new Promise((ok, erro) => { espera.set(++ids, [ok, erro]); w.postMessage({ id: ids, tipo, ...m }); });
const url = (c) => new URL(c, document.baseURI).href;

// ---------- datas no fuso da cidade
const fmt = (t, o) => new Intl.DateTimeFormat('pt-BR', { timeZone: cidade.fuso, ...o }).format(t);
const chave = (t) => fmt(t, { year: 'numeric', month: '2-digit', day: '2-digit' });
function dia(t) { const k = chave(t); return k === chave(Date.now()) ? 'hoje' : k === chave(Date.now() + DIA) ? 'amanhã' : fmt(t, { weekday: 'long' }).replace('-feira', ''); }
const horaCurta = (t) => { const [h, m] = fmt(t, { hour: 'numeric', minute: '2-digit', hour12: false }).split(':'); return m === '00' ? `${+h}h` : `${+h}h${m}`; };
const milimetros = (v) => (v < 1 ? 'menos de 1 mm' : `${H.num(Math.round(v))} mm`);

// ---------- a cidade escolhida
async function escolher(c, { descer = false, guardar = true } = {}) {
  if (!cabe(c.lat, c.lon)) { $('aviso').textContent = `${c.nome} fica fora do mapa dos ventos, que vai do Caribe ao norte da Patagônia.`; return; }
  const minha = ++vez; cidade = c; previsao = chuva = null; fecharLista(); $('aviso').textContent = ''; $('cidade').value = inteiro(c); $('trocar').textContent = c.nome;
  if (guardar) { try { localStorage.setItem('cidade', JSON.stringify(c)); } catch { /* navegação privada */ } if (!embutida) history.replaceState(null, '', `?cidade=${encodeURIComponent(inteiro(c))}${parado && new URLSearchParams(location.search).has('parado') ? '&parado' : ''}${location.hash}`); }
  $('chuva-hora').textContent = 'calculando…'; $('chuva-detalhe').textContent = $('chuva-origem').textContent = $('chuva-fonte').textContent = ''; $('conta').hidden = $('calendario').hidden = true;
  const tempo = buscarPrevisao(c, AbortSignal.timeout(9000)).catch(() => null);
  const novo = await pedir('cidade', { cidade: { lat: c.lat, lon: c.lon }, ref: dados.ref }); if (minha !== vez) return;
  ar = novo; contarOAr(); if (palco) { palco.cidade(c, ar.pontos, ar.resumo); palco.mapa.revela = 0; } else desenharParado();
  const prev = await tempo; if (minha !== vez) return;
  previsao = prev ?? doModelo(ar.chuvaGfs); if (palco && previsao.agora) palco.ceu.cobertura = previsao.agora.nuvens / 100; contarAChuva();
  if (chuva.estado === 'marcada') { const o = await pedir('chegada', { cidade: { lat: c.lat, lon: c.lon }, ref: dados.ref, quando: chuva.ini }).catch(() => null); if (minha === vez) $('chuva-origem').textContent = H.arDaChuva(o); }
  if (descer) document.activeElement?.blur();
}
const inteiro = (c) => [c.nome, regiao(c)].filter(Boolean).join(', ');

function contarOAr() {
  const r = ar.resumo, a = H.abertura(r, cidade.nome); escrever('titulo', a.titulo); $('prova').textContent = a.prova; document.title = `${a.titulo} | Rio Voador`;
  escrever('chegou', H.chegou(r, cidade.nome)); escrever('pergunta', `Quando chove em ${cidade.nome}?`);
  const de = r.horasDoMeio < 119 ? `em ${H.tempo(r.horasDoMeio)}, até sair do mapa` : 'nos últimos 5 dias'; $('distancia').textContent = `O ar que está agora em ${cidade.nome} andou uns ${H.num(Math.round(r.km / 50) * 50)} km ${de}. O mapa mostra os ${r.total} caminhos calculados.`;
  $('dias').replaceChildren(...r.dias.map((d) => no('li', { onpointerenter: () => { teto = d.d * 24; if (palco) palco.mapa.revela = Math.min(palco.mapa.revela, Math.max(0, teto - 30)); }, onpointerleave: () => { teto = 130; } }, no('b', {}, `Há ${H.tempo(d.d * 24)}`), no('strong', {}, H.diaDoCaminho(d)), d.fora ? null : no('small', {}, `${d.lugar && d.natureza ? `${d.natureza}, a` : 'A'} ${H.alturaEmTexto(d.altura)} de altura. ${concordam(d.n, r.total)}`))));
  const partes = [...r.vapor.partes.map((p) => [p.nome, p.parte]), ...(r.vapor.antes > 0.03 ? [['Já vinha no ar antes disso', r.vapor.antes, true]] : [])];
  $('origem').replaceChildren(...(partes.length ? partes : [['Quase nada: o ar chegou seco', 0]]).map(([n, v, antes]) => no('li', { class: antes ? 'antes' : null }, no('span', {}, n), no('span', {}, `${Math.round(v * 100)}%`), no('i', { style: `--v:${v.toFixed(3)}`, 'aria-hidden': 'true' }))));
}
const concordam = (n, t) => { const f = H.fracao(n, t); return `${f[0].toUpperCase()}${f.slice(1)} caminhos ${f.startsWith('1 ') ? 'passa' : 'passam'} por aí.`.replace(/^(.*\b(?:os|dos)) caminhos/, `$1 ${t} caminhos`); };

function contarAChuva() {
  const agora = Date.now(); chuva = proximaChuva(previsao, agora); const h = $('chuva-hora'), marcada = chuva.estado === 'marcada', bloco = !previsao.certeza;
  $('chuva-rotulo').textContent = chuva.estado === 'agora' ? `Em ${cidade.nome}` : `Próxima chuva em ${cidade.nome}`;
  if (chuva.estado === 'agora') h.textContent = 'Está chovendo agora'; else if (!marcada) h.textContent = 'Sem previsão de chuva'; else h.textContent = bloco ? `${maiuscula(dia(chuva.ini))}, entre ${horaCurta(chuva.ini)} e ${horaCurta(chuva.ini + 6 * HORA)}` : `${maiuscula(dia(chuva.ini))}, ${horaCurta(chuva.ini)}`;
  const longe = marcada && chuva.ini - agora > 6 * DIA ? `${fmt(chuva.ini, { day: 'numeric', month: 'long' })}. ` : '';
  $('chuva-detalhe').textContent = chuva.estado === 'seca' ? `Nada de chuva que molhe até ${fmt(chuva.ate - HORA, { day: 'numeric', month: 'long' })}. O calendário volta quando houver uma data.` : `${longe}Devem cair ${milimetros(chuva.mm)}${chuva.fim - agora > 1.5 * HORA ? `, até ${chave(chuva.fim) === chave(chuva.ini) ? '' : `${dia(chuva.fim)}, `}${horaCurta(chuva.fim)}` : ''}${chuva.chance !== null ? `. Chance de ${chuva.chance}%` : ''}${chuva.raio ? ', com trovoada' : ''}.`;
  $('chuva-fonte').textContent = bloco ? 'O Open-Meteo não respondeu, então esta previsão veio direto do modelo da NOAA, em blocos de 6 horas.' : 'Previsão do Open-Meteo, consultada agora. Ela muda de um dia para o outro: quanto mais longe, menos certa.';
  $('calendario').hidden = !marcada || embutida; $('conta').hidden = !marcada; contagem();
  const d = porDia(previsao, agora, cidade.fuso), max = Math.max(5, ...d.map((x) => x.mm)), com = d.filter((x) => x.mm >= 1), pico = d.reduce((a, b) => (b.mm > a.mm ? b : a), d[0]);
  $('t-dez').textContent = d.length > 9 ? 'Os próximos 10 dias' : `Os próximos ${d.length} dias`; $('dez-resumo').textContent = com.length ? `Chove em ${com.length} ${com.length === 1 ? 'dia' : 'dias'}, ${H.num(Math.round(d.reduce((a, b) => a + b.mm, 0)))} mm ao todo. O dia mais molhado é ${dia(pico.t)}.` : 'Nenhum dia com 1 mm ou mais.';
  $('dez').replaceChildren(...d.map((x) => no('li', { class: x.mm < 0.5 ? 'seco' : null, title: `${fmt(x.t, { weekday: 'long', day: 'numeric', month: 'long' })}: ${x.mm < 0.5 ? 'sem chuva' : milimetros(x.mm)}${x.chance !== null ? `, chance de ${x.chance}%` : ''}` }, no('span', { class: 'mm' }, x.mm < 0.5 ? '0' : H.num(Math.round(x.mm))), no('span', { class: 'haste', style: `--v:${(x.mm / max).toFixed(3)}`, 'aria-hidden': 'true' }), no('span', { class: 'dia' }, fmt(x.t, { weekday: 'short' }).replace('.', ''), no('small', {}, fmt(x.t, { day: 'numeric' }))))));
}
const maiuscula = (s) => s[0].toUpperCase() + s.slice(1);

function contagem() {
  if (chuva?.estado !== 'marcada') return; const f = Math.max(0, chuva.ini - Date.now()); if (!f) { contarAChuva(); return; }
  const s = Math.floor(f / 1000), v = [[Math.floor(s / 86400), 'dia', 'dias'], [Math.floor(s / 3600) % 24, 'hora', 'horas'], [Math.floor(s / 60) % 60, 'minuto', 'minutos'], [s % 60, 'segundo', 'segundos']].slice(s < 86400 ? 1 : 0), c = $('conta');
  if (c.children.length !== v.length) c.replaceChildren(...v.map(() => no('div', { 'aria-hidden': 'true' }, no('b'), no('small'))));
  v.forEach(([n, um, mais], i) => { const [b, m] = c.children[i].children; girar(b, String(n), parado); const t = n === 1 ? um : mais; if (m.textContent !== t) m.textContent = t; });
  const r = `Faltam ${v.slice(0, -1).filter(([n]) => n).map(([n, u, p]) => `${n} ${n === 1 ? u : p}`).join(' e ') || 'segundos'}`; if (c.getAttribute('aria-label') !== r) c.setAttribute('aria-label', r);
}
setInterval(contagem, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && previsao && Date.now() - (escolher.quando ??= Date.now()) > HORA) location.reload(); });
$('calendario').addEventListener('click', () => { const a = no('a', { href: URL.createObjectURL(new Blob([calendario(chuva, cidade.nome, Date.now())], { type: 'text/calendar' })), download: 'proxima-chuva.ics' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000); });

// ---------- busca
let opcoes = [], marcada = -1, pedido = null, atraso = 0; const campo = $('cidade'), sug = $('sugestoes');
function fecharLista() { sug.hidden = true; campo.setAttribute('aria-expanded', 'false'); campo.removeAttribute('aria-activedescendant'); marcada = -1; }
function abrirLista(l) { opcoes = l; marcada = -1; sug.replaceChildren(...l.map((c, i) => no('li', { id: `s${i}`, role: 'option', 'aria-selected': 'false', onpointerdown: (e) => e.preventDefault(), onclick: () => escolher(c, { descer: true }) }, no('b', {}, c.nome), ` ${regiao(c)}`))); sug.hidden = !l.length; campo.setAttribute('aria-expanded', String(!!l.length)); campo.removeAttribute('aria-activedescendant'); }
function marcar(i) { marcada = (i + opcoes.length) % opcoes.length; [...sug.children].forEach((e, k) => e.setAttribute('aria-selected', String(k === marcada))); campo.setAttribute('aria-activedescendant', `s${marcada}`); sug.children[marcada].scrollIntoView({ block: 'nearest' }); }
async function naRede(t) { pedido?.abort(); pedido = new AbortController(); try { return await buscarNaRede(t, pedido.signal); } catch { return []; } }
campo.addEventListener('input', () => { clearTimeout(atraso); const t = campo.value.trim(); $('aviso').textContent = ''; if (t.length < 2) { fecharLista(); return; } const local = buscarLocal(t); abrirLista(local); if (t.length > 2) atraso = setTimeout(async () => { const mais = await naRede(t); if (campo.value.trim() === t && mais.length && marcada < 0 && document.activeElement === campo) abrirLista(juntar(local, mais)); }, 350); });
campo.addEventListener('keydown', (e) => { if (sug.hidden) return; if (e.key === 'ArrowDown') { e.preventDefault(); marcar(marcada + 1); } if (e.key === 'ArrowUp') { e.preventDefault(); marcar(marcada < 0 ? opcoes.length - 1 : marcada - 1); } if (e.key === 'Escape') fecharLista(); });
campo.addEventListener('focus', () => campo.select()); campo.addEventListener('blur', () => setTimeout(fecharLista, 120));
$('busca').addEventListener('submit', async (e) => {
  e.preventDefault(); clearTimeout(atraso); const t = campo.value.trim(); if (!t) { campo.focus(); return; } if (!dados) return;
  if (cidade && t === inteiro(cidade)) { fecharLista(); irPara('oceano'); return; }
  const c = opcoes[marcada] ?? buscarLocal(t)[0] ?? (await naRede(t))[0]; if (c) escolher(c, { descer: true }); else $('aviso').textContent = `Não achei “${t}” no mapa, que vai do Caribe ao norte da Patagônia. Tente a cidade maior mais perto.`;
});
$('local').addEventListener('click', () => { $('aviso').textContent = 'Procurando você…'; navigator.geolocation.getCurrentPosition(({ coords }) => { const p = { lat: coords.latitude, lon: coords.longitude }, m = maisProxima(p); escolher({ ...p, nome: m && m.km < 40 ? m.cidade.nome : 'sua posição', regiao: m ? regiao(m.cidade) : '', fuso: Intl.DateTimeFormat().resolvedOptions().timeZone }); }, () => { $('aviso').textContent = 'O navegador não liberou a localização. Digite a cidade.'; }, { timeout: 10_000, maximumAge: 600_000 }); });
if (embutida || !navigator.geolocation) $('local').hidden = true;
const irPara = (id) => $(id).scrollIntoView({ behavior: 'auto' });
$('trocar').addEventListener('click', () => { irPara('abertura'); campo.focus({ preventScroll: true }); });
$('som').addEventListener('click', async () => { const on = await som.alternar(); $('som').setAttribute('aria-pressed', String(on)); $('som').textContent = on ? 'Desligar o som' : 'Ligar o som'; });
$('parado').addEventListener('click', () => { const q = new URLSearchParams(location.search); parado ? q.delete('parado') : q.set('parado', ''); location.href = `${location.pathname}?${q.toString().replace('parado=', 'parado')}`; });

// ---------- régua e cabeçalho
const NOMES = { abertura: 'Seu céu', oceano: 'Oceano', floresta: 'Floresta', rio: 'O rio', andes: 'Andes', tempestade: 'Tempestade', resposta: 'Sua resposta' }, marcas = Object.entries(NOMES).map(([id, n]) => { const a = no('a', { href: `#${id}` }, no('span', {}, n)); $('regua').append(a); return a; });
let yAntes = scrollY; addEventListener('scroll', () => { const d = scrollY - yAntes; if (Math.abs(d) > 8) { $('topo').classList.toggle('recolhe', d > 0 && scrollY > innerHeight * 0.6); yAntes = scrollY; } }, { passive: true }); $('topo').addEventListener('focusin', () => $('topo').classList.remove('recolhe'));
const origem = document.querySelector('.origem'); if ('IntersectionObserver' in window && !parado) { origem.classList.add('longe'); new IntersectionObserver(([e], o) => { if (e.isIntersecting) { origem.classList.remove('longe'); o.disconnect(); } }, { threshold: 0.4 }).observe(origem); }

// ---------- imagens paradas
const IMAGENS = { abertura: ['ceu', 'ceu2'], oceano: ['oceano', 'oceano2', 'oceano2'], floresta: ['floresta', 'floresta2', 'floresta3', 'floresta4'], rio: ['rio', 'rio2', 'rio3'], andes: ['andes', 'andes2', 'andes3'], tempestade: ['tempestade', 'gota', 'vidro'] };
function modoParado() {
  parado = true; raiz.classList.add('parada', 'aberta'); $('som').hidden = true; $('parado').textContent = semMovimento ? 'Ver a história em movimento' : 'Seu aparelho não abriu o 3D, por isso as imagens são paradas'; if (!new URLSearchParams(location.search).has('parado')) $('parado').hidden = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const v = new IntersectionObserver((l, o) => { for (const e of l) if (e.isIntersecting) { e.target.style.setProperty('--imagem', `url("${url(`./imagens/${e.target.dataset.img}.webp`)}")`); o.unobserve(e.target); } }, { rootMargin: '100% 0px' });
  for (const id of Object.keys(IMAGENS)) for (const k of ['tinta', 'papel', 'luz']) $(id).style.setProperty(`--${k}`, CAP[id][k]);
  for (const [id, l] of Object.entries(IMAGENS)) $(id).querySelectorAll('.passo').forEach((p, i) => { p.dataset.img = l[i]; v.observe(p); }); addEventListener('resize', desenharParado);
}
async function desenharParado() { if (!parado || !ar) return; const { mapaParado } = await import('./mapa2d.js'); mapaParado($('mapa-parado'), { cidade, pontos: ar.pontos, vivas: ar.vivas, meio: ar.resumo.meio }); }

// ---------- rótulos do mapa e quadro a quadro
const rot = $('rotulos'), etiquetas = [0, 24, 48, 72, 96, 120].map((h) => { const s = no('span', { class: h ? null : 'casa' }); rot.append(s); return { h, s }; });
function rotular(on) {
  rot.style.opacity = on ? 1 : 0; if (!on || !ar) return; const l = innerWidth, a = innerHeight, postos = [];
  for (const { h, s } of etiquetas) { const p = palco.mapa.naTela(h), t = h ? H.tempo(h) : cidade.nome; if (s.textContent !== t) s.textContent = t; let ver = p && !p.some && palco.mapa.revela > h && p.x < 0.94; if (ver && h && postos.some(([x, y]) => Math.abs(x - p.x) * l < 70 && Math.abs(y - p.y) * a < 20)) ver = false; if (ver) { postos.push([p.x, p.y]); s.style.transform = `translate(${(p.x * l).toFixed(1)}px,${(p.y * a).toFixed(1)}px) translateY(-.75em)`; } s.style.opacity = ver ? 1 : 0; }
}
let antes = 0, capitulo = -1, teto = 130, tema = '', alturaDita = '';
const metros = (m) => (m < 995 ? Math.round(m / 5) * 5 : Math.round(m / 50) * 50);
function vestir(id) { if (id === tema) return; tema = id; const c = CAP[id]; raiz.dataset.capitulo = id; for (const k of ['tinta', 'papel', 'luz']) raiz.style.setProperty(`--${k}`, c[k]); document.querySelector('meta[name=theme-color]').content = c.tinta; }
function quadro(t) {
  requestAnimationFrame(quadro); const ms = t - antes, dt = Math.min(0.05, ms / 1000); antes = t; if (document.hidden || !palco) return;
  const o = roteiro.avancar(dt); if (roteiro.atual !== capitulo) { marcas[capitulo]?.removeAttribute('aria-current'); capitulo = roteiro.atual; marcas[capitulo]?.setAttribute('aria-current', 'true'); }
  const c = roteiro.cena('resposta'), passou = scrollY > c.topo + c.alt; som.seguir(o.para && o.k > 0.5 ? o.para : o.de, o.para && o.k > 0.5 ? o.pPara : o.pDe, roteiro.vel); if (passou) { vestir('resposta'); return; } // o rodapé cobre tudo: não gasta bateria
  const noMapa = o.de === 'resposta' || (o.para === 'resposta' && o.k > 0.6); if (noMapa && ar) palco.mapa.revela = Math.min(teto, palco.mapa.revela + dt * 38); else if (o.de !== 'resposta' && o.para !== 'resposta') palco.mapa.revela = 0;
  palco.calma.alvo = roteiro.calma(); palco.quadro(dt, o, roteiro.vel); vestir(palco.capitulo); const m = H.num(metros(palco.altitude)); if (m !== alturaDita) { alturaDita = m; $('altura').textContent = `${m} m`; } $('regua').style.setProperty('--p', roteiro.total.toFixed(4)); rotular(noMapa && o.de === 'resposta'); palco.vigiar(ms);
}

// ---------- começo
const nucleo = url('./nucleo/nucleo.wasm');
const carga = (v) => { $('entrada').style.setProperty('--carga', v); $('carga').textContent = `${Math.round(v * 100)}%`; };
async function iniciar() {
  const remoto = import.meta.env.VITE_DADOS_URL, ventos = [...(remoto ? [remoto] : []), url('./data/ventos.bin')];
  const lista = carregarCidades().catch(() => []), contas = pedir('dados', { ventos, regioes: url('./data/regioes.bin'), linhas: leve ? 1200 : 2600 });
  contas.catch(() => {});
  if (parado) modoParado(); else {
    try { const { Palco } = await import('./palco.js'); await abrirNucleo(nucleo); palco = new Palco($('tela'), { leve }); palco.abre = 0; palco.trovao = (s) => som.trovao(s); palco.aoBater = () => som.pingo(); $('tela').addEventListener('webglcontextlost', (e) => { e.preventDefault(); palco = null; modoParado(); desenharParado(); }); } catch (e) { console.warn('sem 3D:', e.message); palco = null; modoParado(); }
  }
  carga(0.2); const ruido = palco && pedir('ruido', { url: nucleo });
  await lista;
  try { dados = await contas; } catch (e) { $('prova').textContent = 'Os ventos não carregaram. Confira a conexão e recarregue a página.'; console.warn(e.message); if (palco) { palco = null; modoParado(); } raiz.classList.add('aberta'); return; }
  carga(0.45); contarORio();
  if (palco) { palco.ruido(await ruido, 64); palco.mapa.correntes(dados.correntes); }
  let salva = null; try { salva = JSON.parse(localStorage.getItem('cidade')); } catch { /* nada guardado */ }
  const q = new URLSearchParams(location.search).get('cidade'), pedida = q && (buscarLocal(q)[0] ?? (salva && inteiro(salva) === q ? salva : (await naRede(q))[0]));
  const primeira = escolher(pedida || (salva?.nome && cabe(salva.lat, salva.lon) ? salva : peloFuso()), { guardar: false }).catch((e) => console.warn(e.message));
  if (palco) { try { await palco.aquecer((v) => carga(0.5 + v * 0.5)); } catch (e) { console.warn('sem 3D:', e.message); palco = null; modoParado(); await primeira; desenharParado(); } }
  roteiro.medir(); carga(1); raiz.classList.add('aberta'); if (palco) requestAnimationFrame((t) => { antes = t; quadro(t); });
}
function contarORio() {
  const v = H.rio(dados.vazao.media, dados.vazao.agora); palco?.moldar(`${v.valor} mil`); addEventListener('resize', () => { clearTimeout(contarORio.t); contarORio.t = setTimeout(() => palco?.moldar(`${v.valor} mil`), 400); }); escrever('vazao', `Nos últimos 5 dias ele levou ${v.valor} mil toneladas de água por segundo para o sul: ${v.cmp}. ${v.hoje}`);
  escrever('vento', `O vento empurra esse vapor para dentro do Brasil. Hoje ele sopra a ${H.num(dados.alisio * 3.6)} km/h na costa do Norte.`);
  const h = Math.round(dados.atraso / HORA), rodada = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(dados.ciclo); $('frescor').textContent = h > 6 ? `Atenção: os ventos carregados são de ${rodada} e estão atrasados. O caminho mostrado termina há ${H.tempo(h)}.` : `Os ventos desta página são da rodada de ${rodada} do modelo.`;
}
botoes(); chuvaDeBarras($('dez'), parado); dica($('dica'), parado, embutida);
const OUTRAS = ['Manaus', 'Belém', 'Recife', 'Brasília', 'Cuiabá', 'Rio de Janeiro', 'São Paulo', 'Porto Alegre'];
$('outras').append(...OUTRAS.map((n) => no('button', { type: 'button', onclick: async () => { const c = buscarLocal(n)[0]; if (!c) return; irPara('abertura'); if (palco) palco.abre = 0; await escolher(c); } }, n)));
galeria($('volta'), parado);
iniciar();
window.rioVoador = { get palco() { return palco; }, get ar() { return ar; }, get dados() { return dados; }, roteiro };
