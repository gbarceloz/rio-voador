// Palavras gigantes que moram dentro das cenas, e formas para o enxame montar.
import * as THREE from 'three';

const FONTE = (peso, tam, larg = 75) => `${peso} ${tam}px "Truculenta Variable"`;
export const fontePronta = () => document.fonts.load(FONTE(800, 200), 'MATA').catch(() => {});

function pintar(texto, l, a, { peso = 860, margem = 0.03, cor = '#fff' } = {}) {
  const c = document.createElement('canvas'); c.width = l; c.height = a; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = cor; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; if ('fontStretch' in x) x.fontStretch = texto.length > 6 ? 'condensed' : 'expanded';
  x.font = FONTE(peso, 400); const m = x.measureText(texto), larg = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, alt = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, k = Math.min((l * (1 - margem * 2)) / larg, (a * (1 - margem * 2)) / alt);
  x.translate(l / 2, a / 2); x.scale(k, k); x.fillText(texto, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); return { c, x, largura: (larg * k) / l, altura: (alt * k) / a };
}
/** Textura com a palavra em branco no canal vermelho. */
export function palavra(texto, anterior) {
  const { c, largura, altura } = pintar(texto.toLocaleUpperCase('pt-BR'), 2048, 640), t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.userData = { largura, altura }; anterior?.dispose(); return t;
}
/** O alfa zero avisa o compositor: aqui é letra, imprima com a terceira cor, cheia.
 * Uma placa com a palavra, de pé numa cena 3D: o mar, as copas e as montanhas passam na frente. */
export function placa(texto, altura, { cor = [2.2, 1.7, 1] } = {}) {
  const u = { uP: { value: null }, uCor: { value: new THREE.Color(...cor) }, uAlfa: { value: 1 } }, m = new THREE.Mesh(new THREE.PlaneGeometry(altura * 3.2, altura), new THREE.ShaderMaterial({ blending: THREE.NoBlending, side: THREE.DoubleSide, uniforms: u, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D uP; uniform vec3 uCor; uniform float uAlfa; varying vec2 vU; void main(){ float a=texture2D(uP,vU).r; if(a<.5) discard; gl_FragColor=vec4(uCor*(.80+.35*vU.y),0.); }' }));
  m.frustumCulled = false; fontePronta().then(() => { u.uP.value = palavra(texto); }); return m;
}

/** Sorteia pontos dentro do que foi pintado num canvas. Altura da forma = `alt`, centro em (cx, cy). */
function semear(ctx, l, a, n, { alt, cx = 0, cy = 0, fundo = 0.05 }) {
  const d = ctx.getImageData(0, 0, l, a).data, bons = []; for (let i = 0; i < l * a; i++) if (d[i * 4 + 3] > 127) bons.push(i); const s = new Float32Array(n * 3), e = alt / a; if (!bons.length) return s;
  for (let i = 0; i < n; i++) { const k = bons[(Math.random() * bons.length) | 0]; s[i * 3] = cx + ((k % l) + Math.random() - l / 2) * e; s[i * 3 + 1] = cy + (a / 2 - Math.floor(k / l) - Math.random()) * e; s[i * 3 + 2] = (Math.random() - 0.5) * fundo; } return s;
}
export function formaTexto(texto, n, o) { const { x } = pintar(texto, 900, 280); return semear(x, 900, 280, n, o); }
/** A América do Sul em gotículas, tirada do mesmo relevo do mapa. */
export async function formaMapa(n, o) {
  const i = new Image(); i.src = './texturas/relevo.webp'; await i.decode(); const l = 265, a = 265, c = document.createElement('canvas'); c.width = l; c.height = a; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0, l, a); const d = x.getImageData(0, 0, l, a);
  // em grade, como um mapa de pontos; a cordilheira fica mais cheia
  for (let k = 0; k < l * a; k++) { const X = k % l, Y = (k / l) | 0, r = d.data[k * 4]; d.data[k * 4 + 3] = r > 9 && X > 8 && !(X < 70 && Y < 30) && (r > 120 || (X % 4 < 2 && Y % 4 < 2)) ? 255 : 0; } x.putImageData(d, 0, 0); return semear(x, l, a, n, o);
}
/** Uma árvore que se ramifica, com a copa aberta. */
export function formaArvore(n, { alt, cx, cy }) {
  const c = document.createElement('canvas'); c.width = c.height = 560; const x = c.getContext('2d', { willReadFrequently: true }); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = 'round';
  const galho = (px, py, a, l, w, k) => { const qx = px + Math.cos(a) * l, qy = py - Math.sin(a) * l; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a + 0.25) * l * 0.5, py - Math.sin(a + 0.25) * l * 0.5, qx, qy); x.stroke(); if (!k) { for (let i = 0; i < 7; i++) { x.beginPath(); x.arc(qx + (r() - 0.5) * 34, qy + (r() - 0.5) * 24, 2 + r() * 5, 0, 7); x.fill(); } return; } const q = k > 3 ? 3 : 2; for (let i = 0; i < q; i++) galho(qx, qy, a + (i - (q - 1) / 2) * (0.62 + r() * 0.35) + (r() - 0.5) * 0.25, l * (0.70 + r() * 0.12), w * 0.62, k - 1); };
  galho(280, 540, 1.57, 150, 26, 5); for (let i = 0; i < 9; i++) { x.lineWidth = 5; x.beginPath(); x.moveTo(280, 520); x.quadraticCurveTo(280 + (i - 4) * 22, 540, 280 + (i - 4) * 44, 556 - Math.abs(i - 4)); x.stroke(); } // raízes
  return semear(x, 560, 560, n, { alt, cx, cy, fundo: 0.25 });
}
