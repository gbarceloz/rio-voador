// O palco: escolhe a cena, move a câmera pela rolagem e cuida para nada engasgar.
import * as THREE from 'three';
import { U, mistura } from './gl/comum.js';
import { Compositor } from './gl/compositor.js';
import { Ceu } from './gl/ceu.js';
import { Oceano } from './gl/oceano.js';
import { Floresta } from './gl/floresta.js';
import { Mapa } from './gl/mapa.js';

const DONO = { abertura: 'ceu', oceano: 'oceano', floresta: 'floresta', rio: 'mapa', andes: 'mapa', tempestade: 'ceu', resposta: 'mapa' };
const novo = () => ({ mouse: null, tom: new THREE.Color(1, 1, 1), nevoa: new THREE.Color(), exposicao: 1, brilho: 0.5, molhado: 0, primeira: 0, clarao: 0 });

export class Palco {
  constructor(tela, { leve = false, parado = false } = {}) {
    this.leve = leve; this.parado = parado; this.tela = tela;
    const r = this.render = new THREE.WebGLRenderer({ canvas: tela, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
    if (r.capabilities.maxTextureSize < 4096) throw new Error('placa de vídeo sem os recursos necessários');
    this.comp = new Compositor(r); this.ceu = new Ceu({ leve }); this.oceano = new Oceano({ leve }); this.floresta = new Floresta({ leve }); this.mapa = new Mapa({ leve });
    this.t = 0; this.mouse = { x: 0, y: 0 }; this.alvoMouse = { x: 0, y: 0 }; this.A = novo(); this.B = novo(); this.A.mouse = this.B.mouse = this.mouse;
    // degraus de qualidade: do mais nítido ao mais leve
    const dpr = Math.min(devicePixelRatio || 1, leve ? 1.6 : 2); this.niveis = [1, 0.8, 0.64, 0.5, 0.4].map((k) => Math.max(0.55, dpr * k)); this.nivel = dpr > 1.5 ? 1 : 0; this.medidos = 0;
    if (!leve && !parado) addEventListener('pointermove', (e) => { this.alvoMouse.x = (e.clientX / innerWidth) * 2 - 1; this.alvoMouse.y = 1 - (e.clientY / innerHeight) * 2; }, { passive: true });
    addEventListener('resize', () => this.medir()); this.medir();
  }
  ruido(dados, lado) { const t = new THREE.Data3DTexture(dados, lado, lado, lado); t.format = THREE.RGBAFormat; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.generateMipmaps = true; t.needsUpdate = true; U.uRuido.value = t; }
  cidade(c, pontos, resumo) { this.ceu.cidade(c); this.mapa.cidade(c, pontos, resumo); }

  medir() {
    const l = this.tela.clientWidth || innerWidth, a = this.tela.clientHeight || innerHeight; this.render.setPixelRatio(this.niveis[this.nivel]); this.render.setSize(l, a, false);
    const b = this.render.getDrawingBufferSize(new THREE.Vector2()); this.comp.medir(b.x, b.y, this.leve || this.nivel > 2 ? 2 : 4); this.ceu.medir(b.x, b.y);
    for (const c of [this.ceu, this.oceano, this.floresta, this.mapa]) { c.camera.aspect = l / a; c.camera.updateProjectionMatrix(); } this.A.altura = this.B.altura = b.y;
  }
  /** Se a média passa de 19,5 ms, desce um degrau. Se não adiantou, o problema não era a tela: volta. */
  vigiar(ms) {
    if (ms > 120 || document.hidden || this.desistiu || this.parado) return; this.media = (this.media ?? 16) * 0.94 + ms * 0.06; if (++this.medidos < 70) return;
    if (this.antesMedia) { const ajudou = this.media < this.antesMedia * 0.9; this.antesMedia = 0; if (!ajudou) { this.nivel--; this.medir(); this.desistiu = true; setTimeout(() => { this.desistiu = false; this.medidos = 0; }, 45_000); return; } }
    if (this.media > 19.5 && this.nivel < this.niveis.length - 1) { this.antesMedia = this.media; this.nivel++; this.medir(); this.medidos = 0; }
  }
  /** Passa uma vez por todas as cenas atrás da tela de entrada, para nenhuma engasgar na estreia. */
  async aquecer(aviso) {
    await Promise.all([this.floresta.pronta, this.mapa.pronta]); const lista = [['oceano', 0.4], ['floresta', 0.5], ['rio', 0.5], ['tempestade', 0.6], ['resposta', 0.5]], r = this.render; this.aquecendo = true; r.setPixelRatio(1); r.setSize(96, 64, false); this.comp.medir(96, 64, this.leve ? 2 : 4); this.ceu.medir(96, 64);
    for (const [i, [id, p]] of lista.entries()) { this.quadro(0, { de: id, para: null, k: 0, pDe: p, pPara: 0 }); aviso?.((i + 1) / lista.length); await new Promise((ok) => setTimeout(ok)); }
    this.aquecendo = false; this.medir();
  }
  quadro(dt, { de, para, k, pDe, pPara }) {
    this.t += dt; U.uTempo.value = this.t; for (const e of ['x', 'y']) this.mouse[e] += (this.alvoMouse[e] - this.mouse[e]) * (1 - Math.exp(-dt * 3));
    const { A, B, comp, render } = this, uma = (id, p, o, destino) => { const c = this[DONO[id]]; Object.assign(o, { molhado: 0, primeira: 0, clarao: 0, parado: this.parado, trovao: this.trovao }); c.tomada(id, p, o, this.t); c.desenhar(render, destino); };
    uma(de, pDe, A, comp.a); if (para && k > 0) uma(para, pPara, B, comp.b); const m = para ? k : 0, u = comp.u, f = (x) => mistura(A[x], m ? B[x] : A[x], m);
    u.uExp.value = f('exposicao'); u.uBrilho.value = f('brilho'); u.uMolhado.value = f('molhado'); u.uClarao.value = f('clarao'); u.uPrimeira.value = de === 'tempestade' ? A.primeira : 0; u.uTom.value.copy(A.tom); u.uNevoa.value.copy(A.nevoa); if (m) { u.uTom.value.lerp(B.tom, m); u.uNevoa.value.lerp(B.nevoa, m); }
    u.uVinheta.value = 0.75; u.uGrao.value = 0.022; comp.desenhar(m);
  }
}
