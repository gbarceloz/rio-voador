// O palco: escolhe a cena, move a câmera pela rolagem, leva a gota de um capítulo ao outro e cuida para nada engasgar.
import * as THREE from 'three';
import { U, mistura, limitar, degrau, momentos } from './gl/comum.js';
import { Compositor } from './gl/compositor.js';
import { Ceu } from './gl/ceu.js';
import { Oceano } from './gl/oceano.js';
import { Floresta } from './gl/floresta.js';
import { Mapa } from './gl/mapa.js';
import { Frente } from './gl/frente.js';
import { Quadros } from './quadros.js';
import { CAP, GOTA, VENTO, ALTURA, ENTRADAS } from './gl/capitulos.js';
import { formaTexto, formaMapa, formaArvore, fontePronta } from './gl/palavras.js';

const DONO = { abertura: 'ceu', oceano: 'oceano', floresta: 'floresta', rio: 'mapa', andes: 'mapa', tempestade: 'ceu', resposta: 'mapa' };
const SALTO = [0.44, 0.665]; // trecho da tempestade em que o filme do impacto toma a tela
const cor = (c) => new THREE.Color().setStyle(c, THREE.NoColorSpace); // as tintas já estão na cor da tela
const CORES = Object.fromEntries(Object.entries(CAP).map(([k, c]) => [k, { tinta: cor(c.tinta), papel: cor(c.papel), luz: cor(c.luz) }]));
const altura = (id, p) => { const l = ALTURA[id]; let i = 0; while (i < l.length - 2 && p > l[i + 1][0]) i++; const [a, x] = l[i], [b, y] = l[i + 1]; return mistura(x, y, degrau(a, b, p)); };
const novo = () => ({ mouse: null, tom: new THREE.Color(1, 1, 1), nevoa: new THREE.Color(), exposicao: 1, brilho: 0.5, molhado: 0, clarao: 0, raio: 0 });

export class Palco {
  constructor(tela, { leve = false, parado = false } = {}) {
    this.leve = leve; this.parado = parado; this.tela = tela;
    const r = this.render = new THREE.WebGLRenderer({ canvas: tela, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
    if (r.capabilities.maxTextureSize < 4096) throw new Error('placa de vídeo sem os recursos necessários');
    this.comp = new Compositor(r); this.ceu = new Ceu({ leve }); this.oceano = new Oceano({ leve }); this.floresta = new Floresta({ leve }); this.mapa = new Mapa({ leve }); this.frente = new Frente({ leve, larg: Math.max(0.6, innerWidth / innerHeight) });
    this.comp.u.uAr.value = this.frente.tAr; this.comp.u.uGotaT.value = this.frente.alvoGota.texture; this.quadros = new Quadros('./quadros/impacto.bin');
    this.t = 0; this.mouse = { x: 0, y: 0 }; this.alvoMouse = { x: 0, y: 0 }; this.A = novo(); this.B = novo(); this.A.mouse = this.B.mouse = this.mouse;
    this.dedo = { x: 9, y: 9, vx: 0, vy: 0, ativo: false, aperta: 0, segura: false }; this.sopro = 0; this.abre = 1; this.calma = { x: 0.2, y: 0.3, rx: 0.5, ry: 0.4, f: 0 }; this.altitude = 0; this.formas = {}; this.formaAtual = '';
    // Degraus de qualidade. O traço da gravura é sempre desenhado na resolução da tela; só a cena de trás diminui.
    this.dpr = Math.min(devicePixelRatio || 1, leve ? 2 : 2); this.niveis = (leve ? [0.62, 0.5, 0.4, 0.32, 0.26] : [0.86, 0.7, 0.56, 0.44, 0.34]).map((k) => Math.max(0.42, Math.min(1.5, this.dpr) * k)); this.nivel = 0; this.medidos = 0;
    if (!parado) this.ouvir(); addEventListener('resize', () => this.medir()); this.medir();
  }
  /** O cursor é vento: passar empurra o ar, segurar sopra forte. */
  ouvir() {
    const d = this.dedo; let xa = null, ya = null, ta = 0;
    addEventListener('pointermove', (e) => {
      const x = e.clientX / innerWidth, y = 1 - e.clientY / innerHeight, t = performance.now(); if (e.pointerType === 'mouse') { this.alvoMouse.x = x * 2 - 1; this.alvoMouse.y = y * 2 - 1; }
      if (xa !== null && t - ta < 120) { const k = 1000 / Math.max(6, t - ta); d.vx = (x - xa) * 160 * k; d.vy = (y - ya) * 96 * k; const f = Math.min(1, Math.hypot(d.vx, d.vy) / 90); if (f > 0.02) { const l = 110 / Math.max(110, Math.hypot(d.vx, d.vy)); this.frente.ar.soprar(x, y, d.vx * l, d.vy * l, 4.2, 0.22 * f); this.encostar(x, y, d.vx, d.vy); } }
      xa = x; ya = y; ta = t; d.x = (x * 2 - 1) * this.aspecto; d.y = y * 2 - 1; d.ativo = true;
    }, { passive: true });
    addEventListener('pointerdown', (e) => { if (e.target.closest('a,button,input,li')) return; d.segura = e.pointerType === 'mouse'; d.x = (e.clientX / innerWidth * 2 - 1) * this.aspecto; d.y = 1 - e.clientY / innerHeight * 2; d.ativo = true; this.frente.ar.anel(e.clientX / innerWidth, 1 - e.clientY / innerHeight, 34, 7); this.encostar(e.clientX / innerWidth, 1 - e.clientY / innerHeight, 0, 0, true); d.aperta = 1; }, { passive: true });
    for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { d.segura = false; }); document.addEventListener('pointerleave', () => { d.ativo = false; d.segura = false; });
  }
  encostar(x, y, vx, vy, clique) { const g = this.lugarGota; if (!g || g.r < 0.05) return; const dx = (x * 2 - 1) * this.aspecto - g.x, dy = y * 2 - 1 - g.y, l = Math.hypot(dx, dy) / g.r; if (l > 1.15) return; const z = Math.sqrt(Math.max(0.05, 1 - Math.min(1, l * l))); this.frente.gota.cutucar(dx / g.r, dy / g.r, z, clique ? 5.5 : Math.min(2.2, Math.hypot(vx, vy) * 0.016)); }
  ruido(dados, lado) { const t = new THREE.Data3DTexture(dados, lado, lado, lado); t.format = THREE.RGBAFormat; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.generateMipmaps = true; t.needsUpdate = true; U.uRuido.value = t; }
  cidade(c, pontos, resumo) { this.ceu.cidade(c); this.mapa.cidade(c, pontos, resumo); }

  /** As formas que o enxame sabe montar, na medida desta tela. */
  async moldar(vazao) {
    await fontePronta(); const n = this.frente.n, a = this.aspecto, alto = a < 0.8;
    this.formas.arvore = formaArvore(n, alto ? { alt: 1.05, cx: 0, cy: 0.36 } : { alt: 1.75, cx: a * 0.50, cy: 0.02 }); this.formas.vazao = formaTexto(vazao, n, alto ? { alt: a * 0.62, cx: 0, cy: 0.42, fundo: 0.12 } : { alt: Math.min(0.62, a * 0.30), cx: a * 0.30, cy: 0.20, fundo: 0.16 });
    this.formas.mapa = await formaMapa(n, alto ? { alt: 1.2, cx: 0, cy: -0.25 } : { alt: 1.9, cx: a * 0.40, cy: 0 }).catch(() => null); this.formaAtual = '';
  }
  formar(nome) { if (nome === this.formaAtual || !this.formas[nome]) return; this.formaAtual = nome; this.frente.enxame.formar(this.formas[nome]); }

  medir() {
    const l = this.tela.clientWidth || innerWidth, a = this.tela.clientHeight || innerHeight; this.aspecto = l / a; const fim = this.nivel > 3 ? Math.min(1, this.dpr) : this.nivel > 2 ? Math.min(1.35, this.dpr) : this.dpr; this.render.setPixelRatio(fim); this.render.setSize(l, a, false);
    const e = this.niveis[this.nivel]; this.comp.medir(l * e, a * e, this.leve || this.nivel > 1 ? 0 : 2); this.ceu.medir(l * e, a * e); this.comp.u.uAspecto.value = l / a; this.comp.u.uUnid.value = fim * limitar(a / 900, 0.8, 1.5); this.frente.medir(l / a, fim);
    for (const c of [this.ceu, this.oceano, this.floresta, this.mapa]) { c.camera.aspect = l / a; c.camera.updateProjectionMatrix(); } this.A.altura = this.B.altura = a * e;
  }
  /** Se a média passa de 18,2 ms, desce um degrau. Se não adiantou, o problema não era a tela: volta. */
  vigiar(ms) {
    if (ms > 120 || document.hidden || this.desistiu || this.parado) return; this.media = (this.media ?? 16) * 0.94 + ms * 0.06; if (++this.medidos < 55) return;
    if (this.antesMedia) { const ajudou = this.media < this.antesMedia * 0.92; this.antesMedia = 0; if (!ajudou) { this.nivel--; this.medir(); this.desistiu = true; setTimeout(() => { this.desistiu = false; this.medidos = 0; }, 45_000); return; } }
    if (this.media > 18.2 && this.nivel < this.niveis.length - 1) { this.antesMedia = this.media; this.nivel++; this.medir(); this.medidos = 0; }
  }
  /** Passa uma vez por todas as cenas atrás da tela de entrada, para nenhuma engasgar na estreia. */
  async aquecer(aviso) {
    await Promise.all([this.floresta.pronta, this.mapa.pronta]); const lista = [['oceano', 0.4], ['floresta', 0.5], ['rio', 0.5], ['tempestade', 0.3], ['resposta', 0.5], ['abertura', 0]], r = this.render, a = this.aspecto; this.aquecendo = true; r.setPixelRatio(1); r.setSize(96, 64, false); this.comp.medir(96, 64, this.leve ? 0 : 2); this.ceu.medir(96, 64); this.comp.u.uAspecto.value = a;
    for (const [i, [id, p]] of lista.entries()) { this.quadro(1 / 120, { de: id, para: null, k: 0, pDe: p, pPara: 0 }); aviso?.((i + 1) / lista.length); await new Promise((ok) => setTimeout(ok)); }
    this.aquecendo = false; this.medir();
  }
  quadro(dt, { de, para, k, pDe, pPara }, vel = 0) {
    this.t += dt; const t = this.t; U.uTempo.value = t; for (const e of ['x', 'y']) this.mouse[e] += (this.alvoMouse[e] - this.mouse[e]) * (1 - Math.exp(-dt * 3));
    const { A, B, comp, render, frente, dedo } = this, u = comp.u, a = this.aspecto, alto = a < 0.8, m = para ? k : 0, no = m > 0.5 ? para : de, pNo = m > 0.5 ? pPara : pDe;
    // ---------- vento e sopro
    dedo.aperta = Math.max(0, dedo.aperta - dt * 1.6); const quer = dedo.segura ? 1 : dedo.aperta * 0.7; this.sopro += (quer - this.sopro) * (1 - Math.exp(-dt * 7)); if (dedo.segura) frente.ar.anel(dedo.x / a * 0.5 + 0.5, dedo.y * 0.5 + 0.5, 5 * dt * 60, 5 + 3 * Math.sin(t * 9));
    const v = momentos(VENTO[no], pNo), g0 = momentos(GOTA[de], pDe), g1 = para ? momentos(GOTA[para], pPara) : g0, km = degrau(0.15, 0.85, m), engole = para === 'resposta';
    for (const c of ['ordem', 'enxame', 'fitas']) v[c] = limitar(v[c]); if (this.limpo) v.enxame = v.fitas = 0; if (de === 'abertura' && pDe > 0.5 && !para) this.formar('mapa'); else if (no === 'floresta') this.formar('arvore'); else if (no === 'rio') this.formar('vazao');
    // ---------- a gota
    const ex = alto ? 0.62 : 1, r = Math.max(0, engole ? mistura(g0.r, a + 2.2, Math.pow(m, 2.2)) : mistura(g0.r, g1.r, km)) * (alto && !engole ? 0.66 : 1), gx = (engole ? g0.x * (1 - m) : mistura(g0.x, g1.x, km)) * a * ex + this.mouse.x * 0.05, gy = (engole ? g0.y * (1 - m) : mistura(g0.y, g1.y, km)) + (alto ? 0.16 + 0.40 * (de === 'abertura' ? (1 - km) * (1 - degrau(0.3, 0.6, pDe)) : 0) : 0) + this.mouse.y * 0.03 + Math.sin(t * 0.9) * 0.014, r0 = 0.3;
    const afasta = this.sopro * 9; let fx = v.vento * 1.6, fy = limitar(vel, -6, 6) * 3.2; if (afasta > 0.1 && this.lugarGota) { const dx = this.lugarGota.x - dedo.x, dy = this.lugarGota.y - dedo.y, d = Math.hypot(dx, dy) + 0.1, q = afasta / (0.5 + d * d * 3); fx += (dx / d) * q; fy += (dy / d) * q; }
    const cx = dedo.ativo || this.sopro > 0.05 ? dedo.x : 99, saltou = de === 'tempestade' && !para && pDe > SALTO[0] - 0.02 && pDe < 0.80;
    frente.andar(this.parado ? 0 : dt, t, this.estado = { ...v, larg: a, cx, cy: dedo.y, sopro: 0.10 + this.sopro * 1.6, gx, gy, r0, fx, fy, mola: engole ? 260 : saltou ? 240 : 46, raio: 0 });
    if (saltou && pDe > 0.5) frente.gota.por(gx / r0, gy / r0); const x = engole ? gx : frente.gota.x * r0, y = engole ? gy : frente.gota.y * r0; this.lugarGota = { x, y, r }; const aGota = r > 0.02 && !this.limpo ? 1 : 0; u.uGota.value.set(x, y, Math.max(r, 0.001), 0); u.uGotaA.value = aGota; frente.c.uGota.value.copy(u.uGota.value); frente.c.uGotaA.value = aGota;
    this.altitude = para ? mistura(altura(de, pDe), altura(para, pPara), m) : altura(de, pDe);
    // ---------- o filme do impacto
    let seq = 0; if (de === 'andes' || de === 'tempestade') this.quadros.carregar(); if (de === 'tempestade' && pDe > 0.2 && pDe < SALTO[0] && this.quadros.n) this.quadros.perto(0); if (de === 'tempestade' && !para) { const q = (pDe - SALTO[0]) / (SALTO[1] - SALTO[0]); if (q > -0.12 && q < 1.15) { const ok = this.quadros.mostrar(q, u) >= 0; seq = ok && q > 0 && q < 1 ? 1 : 0; if (seq && !this.batia && q > 0.10) { this.batia = true; frente.ar.anel(0.5, 0.42, 70, 4); this.aoBater?.(); } if (q < 0.08) this.batia = false; } } u.uSeq.value = seq;
    // ---------- as cenas
    const uma = (id, p, o, destino) => { const c = this[DONO[id]]; Object.assign(o, { molhado: 0, clarao: 0, raio: 0, parado: this.parado, trovao: this.trovao, cair: (s) => frente.cair(s, (0.1 + 0.45 * Math.sin(s * 5)) * a) }); c.tomada(id, p, o, t); if (this.semNome && id === 'abertura') this.ceu.u.uOndeP.value.w = 0; if (this.limpo) { for (const x of [this.oceano.palavra, this.floresta.palavra, this.mapa.pRio, this.mapa.pAndes]) x.visible = false; this.ceu.u.uOndeP.value.w = 0; } if (!(seq && id === 'tempestade')) c.desenhar(render, destino); };
    uma(de, pDe, A, comp.a); if (para && k > 0) uma(para, pPara, B, comp.b); const f = (x) => mistura(A[x], m ? B[x] : A[x], m);
    u.uExp.value = f('exposicao'); u.uBrilho.value = f('brilho'); u.uMolhado.value = f('molhado'); u.uClarao.value = seq ? 0 : f('clarao'); u.uTom.value.copy(A.tom); if (m) u.uTom.value.lerp(B.tom, m); u.uGrao.value = 0.022; const raio = seq || engole ? 0 : Math.max(A.raio, m ? B.raio : 0); frente.uRaio.uAlfa.value = raio; frente.mRaio.visible = raio > 0.03;
    // ---------- tintas
    const ca = CAP[de], cb = CAP[para ?? de], qa = CORES[de], qb = CORES[para ?? de], q = CORES[no]; u.uTinta.value[0].copy(qa.tinta); u.uTinta.value[1].copy(qb.tinta); u.uPapel.value[0].copy(qa.papel); u.uPapel.value[1].copy(qb.papel); u.uCorLuz.value[0].copy(qa.luz); u.uCorLuz.value[1].copy(qb.luz);
    u.uTrama.value.set(seq ? 0 : ca.trama, cb.trama); u.uPasso.value.set(seq ? 5.4 : ca.passo, cb.passo); u.uNiv.value.set(...(seq ? [0.34, 1.0] : ca.niveis), ...cb.niveis); u.uTransi.value = ENTRADAS[cb.entra] ?? 0; u.uGrava.value.set(this.semGravura ? 0 : ca.grava, this.semGravura ? 0 : cb.grava); frente.c.uTinta.value.copy(q.tinta); frente.c.uPapel.value.copy(q.papel); frente.c.uCorLuz.value.copy(q.luz); frente.c.uPasso.value = CAP[no].passo; this.capitulo = no;
    const c = this.calma, al = c.alvo; if (al) { const s = 1 - Math.exp(-dt * 9); for (const e of ['x', 'y', 'rx', 'ry', 'f']) c[e] += (al[e] - c[e]) * (c.f < 0.02 && e !== 'f' ? 1 : s); } u.uCalma.value.set(c.x, c.y, c.rx, c.ry); u.uCalmaF.value = c.f; frente.c.uCalma.value.copy(u.uCalma.value); frente.c.uCalmaF.value = c.f;
    if (this.abre < 1) this.abre = Math.min(1, this.abre + dt / 1.9); u.uAbre.value = this.abre;
    if (aGota) frente.desenharGota(render); comp.desenhar(m); frente.desenhar(render);
  }
}
