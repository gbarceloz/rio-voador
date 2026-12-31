// Filme quadro a quadro: o impacto da gota, simulado em C++ e fotografado no Blender a 120 quadros por segundo.
// Um arquivo só com todos os quadros; decodifica só os que estão perto da rolagem e mistura os dois vizinhos.
import * as THREE from 'three';
export class Quadros {
  constructor(url) {
    this.url = url; this.n = 0; this.prontos = new Map(); this.pedindo = new Set(); this.a = -1; const vazia = () => { const t = new THREE.Texture(); t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.flipY = false; return t; }; this.t = [vazia(), vazia()]; this.tem = [-1, -1];
  }
  /** Formato: número de quadros, tamanho de cada um (uint32), depois os webp em fila. */
  async carregar() { this.vindo ??= (async () => { const r = await fetch(this.url); if (!r.ok) throw new Error(`quadros: HTTP ${r.status}`); const b = await r.arrayBuffer(), v = new DataView(b), n = v.getUint32(0, true); let o = 4 + n * 4; this.fatias = Array.from({ length: n }, (_, i) => { const t = v.getUint32(4 + i * 4, true), f = new Blob([new Uint8Array(b, o, t)], { type: 'image/webp' }); o += t; return f; }); this.n = n; })().catch((e) => console.warn(e.message)); return this.vindo; }
  perto(i) {
    for (let j = 0; j < 20; j++) { const k = j < 3 ? j : j % 2 ? (j >> 1) + 2 : -(j >> 1) + 1, q = i + k; // primeiro os que já vão aparecer
      if (q < 0 || q >= this.n || this.prontos.has(q) || this.pedindo.has(q) || this.pedindo.size > 5) continue; this.pedindo.add(q); createImageBitmap(this.fatias[q], { imageOrientation: 'flipY' }).then((m) => { this.prontos.set(q, m); }).catch(() => {}).finally(() => this.pedindo.delete(q)); }
    for (const [q, m] of this.prontos) if (Math.abs(q - i) > 16) { m.close(); this.prontos.delete(q); }
  }
  /** p de 0 a 1. Devolve a mistura entre os dois quadros, ou -1 se ainda não há imagem. */
  mostrar(p, u) {
    if (!this.n) return -1; const x = Math.min(this.n - 1.001, Math.max(0, p * (this.n - 1))), i = Math.floor(x); this.perto(i);
    const por = (q) => { let s = this.tem.indexOf(q); if (s >= 0) return s; const m = this.prontos.get(q); if (!m) return -1; s = this.tem[0] === i || this.tem[0] === i + 1 ? 1 : 0; const t = this.t[s]; if (t.image && (t.image.width !== m.width)) t.dispose(); t.image = m; t.needsUpdate = true; this.tem[s] = q; return s; };
    const a = por(i), b = por(i + 1); if (a < 0 && b < 0) { if (this.tem[0] < 0 && this.tem[1] < 0) return -1; const s = this.tem[0] >= 0 ? 0 : 1; u.uQ0.value = u.uQ1.value = this.t[s]; u.uQf.value = 0; return 0; }
    u.uQ0.value = this.t[a < 0 ? b : a]; u.uQ1.value = this.t[b < 0 ? a : b]; u.uQf.value = x - i; return x - i;
  }
}
