// Lê os arquivos gerados em Python e devolve vento, umidade e chuva em qualquer ponto do mapa e da hora.

export async function descompactar(resposta) {
  const b = new Uint8Array(await resposta.arrayBuffer());
  if (b[0] !== 0x1f || b[1] !== 0x8b) return b.buffer; // o servidor já entregou aberto
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export class Ventos {
  constructor(buf) {
    const b = new Uint8Array(buf);
    if (String.fromCharCode(...b.subarray(0, 4)) !== 'RIOV') throw new Error('arquivo de ventos inválido');
    const n = new DataView(buf).getUint32(4, true);
    const c = this.cab = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n)));
    if (c.versao !== 1) throw new Error(`versão ${c.versao} dos ventos não é conhecida`);
    this.nx = c.nx; this.ny = c.ny; this.area = c.nx * c.ny; this.horas = c.horas; this.p = c.pressoes;
    this.leste = c.oeste + c.nx - 1; this.sul = c.norte - c.ny + 1;
    let i = 8 + n;
    // desfaz a diferença para o vizinho e para o instante anterior
    const abrir = (nt) => {
      const q = b.slice(i, i += nt * this.area);
      for (let k = 0; k < q.length; k++) {
        if (k % this.nx) q[k] += q[k - 1];
      }
      for (let k = this.area; k < q.length; k++) q[k] += q[k - this.area];
      return q;
    };
    this.camadas = {};
    for (const f of c.campos) {
      const tab = new Float32Array(256);
      for (let k = 0; k < 256; k++) { const v = (k - f.zero) * f.passo; tab[k] = f.raiz ? Math.sign(v) * v * v : v; }
      (this.camadas[f.v] ??= []).push({ p: f.p, q: abrir(c.horas.length), tab });
    }
    this.chuva = abrir(c.horasChuva.length);
    this.ps = Float32Array.from(abrir(1), (v) => 500 + v * 2.2);
    if (i !== b.length) throw new Error('arquivo de ventos cortado');
    this.g = { k: 0, a: 0, b: 0 };
    this.v = new Float64Array(3);
  }

  /** hora do relógio (ms) ↔ horas a partir da rodada do modelo */
  paraHora(ms) { return (ms / 1000 - this.cab.ciclo) / 3600; }
  paraMs(h) { return (this.cab.ciclo + h * 3600) * 1000; }
  dentro(lon, lat) { return lon >= this.cab.oeste && lon <= this.leste && lat <= this.cab.norte && lat >= this.sul; }

  onde(lon, lat) {
    const x = Math.min(Math.max(lon - this.cab.oeste, 0), this.nx - 1.0001), y = Math.min(Math.max(this.cab.norte - lat, 0), this.ny - 1.0001), g = this.g;
    const i = Math.floor(x), j = Math.floor(y);
    g.k = j * this.nx + i; g.a = x - i; g.b = y - j; return g;
  }
  plano(m, base, tab) {
    const { k, a, b } = this.g, z = base + k, n = this.nx;
    return tab
      ? (tab[m[z]] * (1 - a) + tab[m[z + 1]] * a) * (1 - b) + (tab[m[z + n]] * (1 - a) + tab[m[z + n + 1]] * a) * b
      : (m[z] * (1 - a) + m[z + 1] * a) * (1 - b) + (m[z + n] * (1 - a) + m[z + n + 1] * a) * b;
  }
  tempo(h) {
    const H = this.horas; let n = 0, m = H.length - 2;
    while (n < m) { const c = (n + m + 1) >> 1; if (H[c] <= h) n = c; else m = c - 1; }
    this.n = n; this.ft = Math.min(1, Math.max(0, (h - H[n]) / (H[n + 1] - H[n])));
  }
  valor(cam, p) {
    let k = 0; while (k < cam.length - 2 && p < cam[k + 1].p) k++;
    const f = Math.min(1, Math.max(0, (cam[k].p - p) / (cam[k].p - cam[k + 1].p))), s = this.n * this.area, t = this.ft;
    const em = (c) => { const x = this.plano(c.q, s, c.tab); return t ? x + (this.plano(c.q, s + this.area, c.tab) - x) * t : x; };
    return f === 0 ? em(cam[k]) : f === 1 ? em(cam[k + 1]) : em(cam[k]) * (1 - f) + em(cam[k + 1]) * f;
  }
  /** vento em m/s e, na vertical, em Pa/s */
  vento(h, lon, lat, p) {
    this.tempo(h); this.onde(lon, lat);
    const { UGRD, VGRD, VVEL } = this.camadas, v = this.v;
    v[0] = this.valor(UGRD, p); v[1] = this.valor(VGRD, p); v[2] = this.valor(VVEL, p); return v;
  }
  /** gramas de vapor por quilo de ar; acima de 700 hPa vai secando até 1/3 em 500 hPa */
  umidade(h, lon, lat, p) {
    this.tempo(h); this.onde(lon, lat);
    return this.valor(this.camadas.SPFH, p) * (p < 700 ? Math.max(0.2, 1 - (700 - p) / 300) : 1);
  }
  chao(lon, lat) { this.onde(lon, lat); return this.plano(this.ps, 0); }

  /** Chuva prevista pelo próprio GFS, em blocos de 6 horas: reserva para quando o Open-Meteo não responde. */
  chuvaEm(lon, lat) {
    this.onde(lon, lat);
    return this.cab.horasChuva.map((h, i) => { const r = this.plano(this.chuva, i * this.area) / 20; return { ini: this.paraMs(h - 6), fim: this.paraMs(h), mm: r * r }; });
  }

  /**
   * Vapor que cruza uma linha leste-oeste rumo ao sul, em toneladas por segundo.
   * A linha fica a 15°S, dos Andes até 50°O: é por ali que o rio passa depois de bater na montanha.
   */
  vazao(h, lat = -15, o = -69, l = -50) {
    const passo = 0.5, larg = passo * 111_195 * Math.cos((lat * Math.PI) / 180); let soma = 0;
    for (let lon = o + passo / 2; lon < l; lon += passo) {
      const ps = this.chao(lon, lat);
      for (let p = 510; p < Math.min(ps, 1000); p += 20) soma += (-this.vento(h, lon, lat, p)[1] * this.umidade(h, lon, lat, p) / 1000) * (2000 / 9.81) * larg;
    }
    return soma / 1000;
  }
}

export class Regioes {
  constructor(buf) {
    const n = new DataView(buf).getUint32(0, true), b = new Uint8Array(buf);
    const { natureza, ...resto } = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n)));
    Object.assign(this, resto); this.nomes = natureza;
    this.nat = b.subarray(4 + n, 4 + n + this.nx * this.ny); this.lug = b.subarray(4 + n + this.nx * this.ny);
  }
  indice(lon, lat) {
    const x = Math.floor((lon - this.oeste) / this.passo), y = Math.floor((this.norte - lat) / this.passo);
    return x < 0 || y < 0 || x >= this.nx || y >= this.ny ? -1 : y * this.nx + x;
  }
  natureza(lon, lat) { const i = this.indice(lon, lat); return i < 0 ? 255 : this.nat[i]; }
  /** A região de uma cidade: se o quadradinho dela caiu no mar, vale a terra mais próxima. */
  emTerra(lon, lat) {
    for (let r = 0; r <= 0.75; r += 0.25) for (let a = 0; a < 6.28; a += 0.785) { const g = this.natureza(lon + r * Math.cos(a), lat + r * Math.sin(a)); if (g > 3 && g < 255) return g; }
    return this.natureza(lon, lat);
  }
  lugar(lon, lat) { const i = this.indice(lon, lat); return i < 0 ? 0 : this.lug[i]; }
}
