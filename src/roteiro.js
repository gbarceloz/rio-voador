// O roteiro: transforma a rolagem em progresso de cada capítulo e anima os textos.
// A rolagem é a nativa do navegador; só o que é desenhado segue com uma pequena inércia.
/** Quem prefere menos movimento (ou não tem placa de vídeo) recebe a história em imagens paradas. */
export const parado = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('parado');
const limitar = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const suave = (t) => t * t * (3 - 2 * t);

/** Parte o texto em palavras que entram uma depois da outra. */
export function emPalavras(el) {
  const palavras = el.textContent.trim().split(/[ \n]+/); // o espaço rígido segura palavras juntas
  el.replaceChildren(...palavras.flatMap((p, i) => { const s = document.createElement('span'); s.className = 'pl'; s.style.setProperty('--i', i); s.textContent = p; return i ? [' ', s] : [s]; }));
  el.style.setProperty('--n', palavras.length);
}
/** Parte um título em letras. O leitor de tela continua lendo a frase inteira. */
export function emLetras(el) {
  const frase = el.textContent.trim(), palavras = frase.split(/[ \n]+/); let i = 0;
  el.setAttribute('aria-label', frase); el.replaceChildren(...palavras.flatMap((p, k) => { const w = document.createElement('span'); w.className = 'pal'; w.setAttribute('aria-hidden', 'true'); w.append(...[...p].map((c) => { const s = document.createElement('span'); s.className = 'lt'; s.style.setProperty('--i', i); s.style.setProperty('--r', ((Math.sin(i * 12.9898) * 43758.5453) % 1).toFixed(2)); i++; s.textContent = c; return s; })); return k ? [' ', w] : [w]; }));
  el.style.setProperty('--n', i);
}
export const animar = (el) => (el.dataset.anima ? emLetras : emPalavras)(el);
export class Roteiro {
  constructor() {
    document.querySelectorAll('.texto h1, .texto h2, .texto .fala').forEach(animar);
    this.cenas = [...document.querySelectorAll('[data-cena]')].map((el) => ({
      el, id: el.dataset.cena, p: 0, entra: 0,
      passos: [...el.querySelectorAll('.passo')].map((e) => ({ e, de: +e.dataset.de, ate: +e.dataset.ate, k: -1, s: -1 })),
    }));
    this.y = scrollY; this.vel = 0; this.ultima = { x: 0.3, y: 0.3, rx: 0.4, ry: 0.3 }; this.onde = { de: 'abertura', para: null, k: 0, pDe: 0, pPara: 0 };
    this.medir();
    new ResizeObserver(() => this.medir()).observe(document.body);
    addEventListener('resize', () => this.medir());
  }

  medir() {
    this.vh = innerHeight;
    const y = scrollY;
    for (const c of this.cenas) { const b = c.el.getBoundingClientRect(); c.topo = b.top + y; c.alt = b.height; }
  }

  cena(id) { return this.cenas.find((c) => c.id === id); }

  avancar(dt) {
    const alvo = scrollY, antes = this.y;
    if (parado || Math.abs(alvo - this.y) > this.vh * 6) this.y = alvo;
    else this.y += (alvo - this.y) * (1 - Math.exp(-dt * 8.5));
    if (Math.abs(alvo - this.y) < 0.3) this.y = alvo;
    this.vel += ((this.y - antes) / Math.max(dt, 0.001) / this.vh - this.vel) * (1 - Math.exp(-dt * 8));
    let atual = 0;
    this.cenas.forEach((c, i) => {
      const curso = c.alt - this.vh;
      c.p = curso > 1 ? limitar((this.y - c.topo) / curso) : this.y >= c.topo ? 1 : 0;
      c.entra = limitar((this.y + this.vh - c.topo) / this.vh);
      c.sai = limitar((this.y - c.topo - c.alt + this.vh) / this.vh);
      if (c.entra > 0) atual = i;
      c.perto = c.entra > 0 && this.y < c.topo + c.alt;
      if (c.perto || c.antesPerto) for (const p of c.passos) this.passo(c, p);
      c.antesPerto = c.perto;
    });
    const fim = this.cenas.at(-1); this.total = limitar(this.y / Math.max(1, fim.topo));
    const c = this.cenas[atual], o = this.onde;
    if (c.entra >= 1 || !atual) Object.assign(o, { de: c.id, para: null, k: 0, pDe: c.p, pPara: 0 });
    else { const a = this.cenas[atual - 1]; Object.assign(o, { de: a.id, para: c.id, k: suave(c.entra), pDe: a.p, pPara: c.p }); }
    this.atual = atual;
    return o;
  }

  /** O texto que está na tela agora, em frações da janela: a gravura clareia o traço atrás dele. */
  calma() {
    let m = null, f = 0; for (const c of this.cenas) if (c.perto) for (const p of c.passos) { const v = p.on ? Math.min(1, p.k * 1.6) * (1 - p.s) : 0; if (v > f) { f = v; m = p; } }
    if (!m) return { ...this.ultima, f: 0 }; const b = m.e.getBoundingClientRect(), l = innerWidth, a = innerHeight; if (b.bottom < 0 || b.top > a) return { ...this.ultima, f: 0 };
    return (this.ultima = { x: (b.left + b.width / 2) / l, y: 1 - (b.top + b.height / 2) / a, rx: b.width / 2 / l + 0.035, ry: b.height / 2 / a + 0.05, f: f * 0.96 });
  }

  passo(c, p) {
    if (parado) return;
    // antes de prender, o progresso é negativo: textos do começo entram enquanto a cena chega
    const q = c.p > 0 ? c.p : (c.entra - 1) * 0.6, ini = p.de <= 0.03 ? p.de - 0.22 : p.de;
    const k = limitar((q - ini) / (p.de <= 0.03 ? 0.22 : 0.07));
    const s = p.ate > 1 ? 0 : limitar((q - p.ate) / 0.05);
    if (k === p.k && s === p.s) return;
    p.k = k; p.s = s;
    const on = k > 0 && s < 1;
    p.e.style.setProperty('--k', k.toFixed(3)); p.e.style.setProperty('--s', s.toFixed(3));
    if (on !== p.on) { p.on = on; p.e.classList.toggle('on', on); }
  }
}
