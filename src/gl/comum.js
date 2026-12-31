// Peças que todas as cenas usam: relógio, ruído 3D, triângulo de tela cheia e matemática de câmera.
import * as THREE from 'three';

export const U = { uTempo: { value: 0 }, uRuido: { value: null }, uVento: { value: 0 } };
export const mistura = (a, b, t) => a + (b - a) * t;
export const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const degrau = (a, b, x) => { const t = limitar((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export const RUIDO = /* glsl */`
uniform sampler3D uRuido; uniform float uTempo;
float acaso(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 acaso2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec3 acaso3(float n){ vec3 q=fract(vec3(n)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
`;

/** Direção do olhar em cada ponto da tela, para as cenas feitas só de shader. */
export const OLHAR = /* glsl */`uniform mat3 uBase; uniform vec2 uTan,uDesvio; varying vec2 vUv; vec3 olhar(){ return normalize(uBase*vec3((vUv*2.-1.+uDesvio)*uTan,-1.)); }`;
const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const VERT_FUNDO = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }';
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));

export function telaCheia(fragmentShader, uniforms = {}, { fundo = false, ...resto } = {}) {
  const m = new THREE.Mesh(tri, new THREE.ShaderMaterial({ vertexShader: fundo ? VERT_FUNDO : VERT, fragmentShader, uniforms, depthTest: fundo, depthWrite: false, ...resto }));
  m.frustumCulled = false; if (fundo) m.renderOrder = -10; return m;
}
export const olharDe = () => ({ uBase: { value: new THREE.Matrix3() }, uTan: { value: new THREE.Vector2() }, uDesvio: { value: new THREE.Vector2() } });
export function atualizarOlhar(u, cam) {
  cam.updateMatrixWorld(); u.uBase.value.setFromMatrix4(cam.matrixWorld);
  const t = Math.tan((cam.fov * Math.PI) / 360); u.uTan.value.set(t * cam.aspect, t); u.uDesvio.value.set(cam.projectionMatrix.elements[8], cam.projectionMatrix.elements[9]); // o mapa desloca a câmera para o lado
}
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), palcoVazio = new THREE.Scene();
/** Desenha um passe de tela cheia num alvo. */
export function passe(r, malha, alvo) { palcoVazio.clear(); palcoVazio.add(malha); r.setRenderTarget(alvo); r.render(palcoVazio, camera); }
export const alvo = (l, a, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, l | 0), Math.max(1, a | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });

/** Interpola uma lista de momentos [p, {valores}] com curvas suaves e sem trancos nas emendas. */
export function momentos(lista, p) {
  let i = 0; while (i < lista.length - 2 && p > lista[i + 1][0]) i++;
  const [pa, a] = lista[i], [pb, b] = lista[i + 1], t = limitar((p - pa) / (pb - pa)), [p0, a0] = lista[Math.max(0, i - 1)], [p3, b3] = lista[Math.min(lista.length - 1, i + 2)], s = {};
  for (const k in a) {
    const d = pb - pa, m0 = i ? ((b[k] - a0[k]) / (pb - p0)) * d : 0, m1 = i + 2 < lista.length ? ((b3[k] - a[k]) / (p3 - pa)) * d : 0, t2 = t * t, t3 = t2 * t;
    s[k] = (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * m1;
  }
  return s;
}
