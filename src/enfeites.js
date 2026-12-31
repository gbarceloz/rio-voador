// Movimentos da página fora da cena 3D: números que giram, botões que enchem de água, a galeria do fim.
const suave = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Troca um número fazendo o antigo sair por cima e o novo subir. */
export function girar(b, novo, parado) {
  if (b.dataset.v === novo) return; const antes = b.dataset.v; b.dataset.v = novo; b.textContent = novo; if (parado || suave || antes === undefined) return;
  b.animate([{ transform: 'translateY(.55em) scaleY(.6)', opacity: 0 }, { transform: 'translateY(-.06em) scaleY(1.06)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' });
}

/** O botão se enche de água a partir de onde o cursor entrou, e se inclina um pouco na direção dele. */
export function botoes() {
  document.addEventListener('pointerover', (e) => { const b = e.target.closest?.('button:not(.link)'); if (!b || b.contains(e.relatedTarget)) return; const r = b.getBoundingClientRect(); b.style.setProperty('--mx', `${e.clientX - r.left}px`); b.style.setProperty('--my', `${e.clientY - r.top}px`); });
  if (suave || !matchMedia('(pointer: fine)').matches) return;
  document.addEventListener('pointermove', (e) => { const b = e.target.closest?.('.forte, .cidades button, #topo button'); if (!b) return; const r = b.getBoundingClientRect(); b.style.translate = `${((e.clientX - r.left) / r.width - 0.5) * 8}px ${((e.clientY - r.top) / r.height - 0.5) * 6}px`; }, { passive: true });
  document.addEventListener('pointerout', (e) => { const b = e.target.closest?.('button'); if (b && !b.contains(e.relatedTarget)) b.style.translate = ''; });
}

/** As colunas dos 10 dias sobem quando aparecem. */
export function chuvaDeBarras(el, parado) { if (parado || !('IntersectionObserver' in window)) return; el.classList.add('vazia'); new IntersectionObserver(([e], o) => { if (e.isIntersecting) { el.classList.remove('vazia'); o.disconnect(); } }, { threshold: 0.35 }).observe(el); }

/** O convite para soprar some depois do primeiro uso. */
export function dica(el, parado) {
  if (parado) return; el.textContent = matchMedia('(pointer: fine)').matches ? 'Clique e segure para soprar' : 'Toque para soprar'; el.hidden = false;
  const fora = (e) => { if (e.target.closest?.('a,button,input,li')) return; el.classList.add('foi'); removeEventListener('pointerdown', fora); }; addEventListener('pointerdown', fora);
}

/** A galeria anda de lado com a rolagem. Cada foto é uma gravura; o cursor abre um buraco e mostra a cor real. */
export function galeria(sec, parado) {
  const cartas = [...sec.querySelectorAll('.carta')], trilho = sec.querySelector('.trilho'), caminho = sec.querySelector('.fio path');
  const v = new IntersectionObserver(([e], o) => { if (!e.isIntersecting) return; o.disconnect(); for (const c of cartas) { const f = c.querySelector('.foto'), n = c.dataset.foto, u = (x) => `url("${new URL(`./imagens/volta-${n}${x}.webp`, document.baseURI).href}")`; f.style.setProperty('--gravura', u('')); f.style.setProperty('--cor', u('-cor')); } }, { rootMargin: '120% 0px' }); v.observe(sec);
  if (parado || suave) { sec.classList.add('quieta'); return; }
  for (const c of cartas) { const f = c.querySelector('.foto'); f.addEventListener('pointermove', (e) => { const r = f.getBoundingClientRect(); f.style.setProperty('--x', `${((e.clientX - r.left) / r.width) * 100}%`); f.style.setProperty('--y', `${((e.clientY - r.top) / r.height) * 100}%`); f.classList.add('aberta'); }, { passive: true }); f.addEventListener('pointerleave', () => f.classList.remove('aberta')); }
  let perto = false, y = -1, x = 0, larg = 0, id = 0; const medir = () => { larg = trilho.scrollWidth - innerWidth; }; addEventListener('resize', medir); new ResizeObserver(medir).observe(trilho);
  const andar = () => {
    id = perto ? requestAnimationFrame(andar) : 0; const b = sec.getBoundingClientRect(), p = Math.min(1, Math.max(0, -b.top / Math.max(1, b.height - innerHeight))); y = y < 0 ? p : y + (p - y) * 0.14; if (Math.abs(p - y) < 1e-4) y = p; const novo = -y * Math.max(0, larg); if (novo === x) return; const vel = Math.max(-5, Math.min(5, (novo - x) * 0.12)); x = novo;
    trilho.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`; caminho.style.strokeDashoffset = (1 - Math.min(1, y * 1.12 + 0.08)).toFixed(4);
    cartas.forEach((c, i) => { const m = c.offsetLeft + x + c.offsetWidth / 2, k = m / innerWidth - 0.5; c.style.transform = `translate3d(0,${(Math.sin(i * 2.1 + k * 2.4) * 2.2).toFixed(2)}vh,0) skewX(${(vel * -0.9).toFixed(2)}deg)`; c.firstElementChild.style.setProperty('--px', `${(k * -9).toFixed(2)}%`); c.firstElementChild.style.setProperty('--meio', Math.max(0, 1 - Math.abs(k) * 2.6).toFixed(3)); });
  };
  new IntersectionObserver(([e]) => { perto = e.isIntersecting; if (perto && !id) { x = 1; id = requestAnimationFrame(andar); } }, { rootMargin: '10% 0px' }).observe(sec);
}
