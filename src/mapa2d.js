// O mapa da resposta sem 3D: mesma cor de satélite, mesmos 60 caminhos, desenhados uma vez só.
const O = -84, N = 13, G = 53;
export async function mapaParado(caixa, { cidade, pontos, vivas, meio }) {
  const tela = caixa.querySelector('canvas') ?? caixa.appendChild(document.createElement('canvas')); tela.setAttribute('role', 'img'); tela.setAttribute('aria-label', `Mapa com os 60 caminhos do ar até ${cidade.nome}`);
  const d = Math.min(2, devicePixelRatio || 1), l = tela.clientWidth, a = tela.clientHeight, x = tela.getContext('2d'); if (!l) return; tela.width = l * d; tela.height = a * d; x.scale(d, d);
  const img = mapaParado.img ??= await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = './texturas/solo.webp'; });
  let o = 180, le = -180, s = 90, n = -90; pontos.forEach((v, i) => { if (i % 3 === 0) { o = Math.min(o, v); le = Math.max(le, v); } if (i % 3 === 1) { s = Math.min(s, v); n = Math.max(n, v); } });
  const e = Math.min(l / Math.max(16, (le - o) * 1.25), a / Math.max(16, (n - s) * 1.25)), cx = (o + le) / 2, cy = (s + n) / 2, X = (v) => l / 2 + (v - cx) * e, Y = (v) => a / 2 - (v - cy) * e;
  x.fillStyle = '#08111d'; x.fillRect(0, 0, l, a); if (img) { x.globalAlpha = 0.9; x.drawImage(img, X(O), Y(N), G * e, G * e); x.globalAlpha = 1; x.fillStyle = '#08162a80'; x.fillRect(0, 0, l, a); }
  if (l > 500) { const g = x.createLinearGradient(0, 0, l * 0.22, 0); g.addColorStop(0, '#08111d'); g.addColorStop(1, '#08111d00'); x.fillStyle = g; x.fillRect(0, 0, l, a); }
  x.lineCap = 'round'; for (let i = 0; i < vivas.length; i++) for (let h = 0; h < vivas[i]; h += 4) { const k = (i * 121 + h) * 3, f = Math.min(vivas[i], h + 4), m = (i * 121 + f) * 3, t = Math.min(1, h / 96); x.strokeStyle = `rgba(${150 + 90 * t | 0},${205 - 16 * t | 0},${245 - 167 * t | 0},.5)`; x.lineWidth = i === meio ? 3 : 1.3; x.beginPath(); x.moveTo(X(pontos[k]), Y(pontos[k + 1])); x.lineTo(X(pontos[m]), Y(pontos[m + 1])); x.stroke(); }
  x.font = '600 14px "Encode Sans Variable", sans-serif'; x.textBaseline = 'middle'; const marca = (h, txt, cor) => { const k = (meio * 121 + h) * 3, px = X(pontos[k]), py = Y(pontos[k + 1]); x.fillStyle = cor; x.beginPath(); x.arc(px, py, 5, 0, 7); x.fill(); x.lineWidth = 4; x.strokeStyle = '#08111d'; x.strokeText(txt, px + 11, py); x.fillText(txt, px + 11, py); };
  for (let q = 1; q <= 5; q++) if (vivas[meio] >= q * 24) marca(q * 24, q === 1 ? '1 dia' : `${q} dias`, '#f0bd4e'); marca(0, cidade.nome, '#ffffff');
}
