// Som feito na hora, sem arquivo nenhum: mar, mata, vento, chuva e trovão nascem de ruído filtrado.
export class Som {
  constructor() { this.ligado = false; this.alvo = {}; }
  async alternar() {
    if (!this.ctx) this.montar();
    this.ligado = !this.ligado; if (this.ligado) await this.ctx.resume();
    const t = this.ctx.currentTime; this.saida.gain.cancelScheduledValues(t); this.saida.gain.setTargetAtTime(this.ligado ? 0.75 : 0, t, this.ligado ? 0.8 : 0.2);
    if (!this.ligado) setTimeout(() => { if (!this.ligado) this.ctx.suspend(); }, 1200);
    return this.ligado;
  }
  montar() {
    const c = this.ctx = new AudioContext(), s = this.saida = c.createGain(), comp = c.createDynamicsCompressor(); s.gain.value = 0; s.connect(comp).connect(c.destination);
    const ruido = (marrom) => { const b = c.createBuffer(2, c.sampleRate * 4, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let v = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; v = v * 0.985 + w * 0.015; d[i] = marrom ? v * 7 : w * 0.5; } for (let i = 0; i < 4000; i++) { const f = i / 4000; d[i] = d[i] * f + d[d.length - 4000 + i] * (1 - f); } } return b; };
    this.branco = ruido(false); this.marrom = ruido(true);
    const camada = (buf, tipo, freq, q, lfo, prof) => { const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), og = c.createGain(), m = c.createGain(); n.buffer = buf; n.loop = true; f.type = tipo; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; m.gain.value = 1 - prof; o.frequency.value = lfo; og.gain.value = prof; o.connect(og).connect(m.gain); n.connect(f).connect(m).connect(g).connect(s); n.start(0, Math.random() * 3); o.start(); return { g, f }; };
    this.mar = camada(this.marrom, 'lowpass', 620, 0.4, 0.11, 0.45); this.vento = camada(this.marrom, 'bandpass', 420, 0.9, 0.17, 0.35); this.folhas = camada(this.branco, 'bandpass', 3600, 0.6, 0.23, 0.5); this.chuva = camada(this.branco, 'highpass', 1500, 0.3, 0.07, 0.12);
    // grilos: um tom agudo que treme
    const o = c.createOscillator(), a = c.createGain(), l = c.createOscillator(), la = c.createGain(), g = c.createGain(); o.frequency.value = 4350; l.type = 'square'; l.frequency.value = 17; a.gain.value = 0.5; la.gain.value = 0.5; g.gain.value = 0; l.connect(la).connect(a.gain); o.connect(a).connect(g).connect(s); o.start(); l.start(); this.grilo = { g };
    this.proximo = 0;
  }
  passaro() { // assobio que desce, como o de um pássaro longe na mata
    const c = this.ctx, t = c.currentTime, n = 1 + ((Math.random() * 3) | 0), b = 1500 + Math.random() * 1700, p = c.createStereoPanner(); p.pan.value = Math.random() * 1.6 - 0.8; p.connect(this.saida);
    for (let i = 0; i < n; i++) { const o = c.createOscillator(), g = c.createGain(), k = t + i * 0.24; o.frequency.setValueAtTime(b * 1.25, k); o.frequency.exponentialRampToValueAtTime(b, k + 0.17); g.gain.setValueAtTime(0, k); g.gain.linearRampToValueAtTime(0.035, k + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, k + 0.2); o.connect(g).connect(p); o.start(k); o.stop(k + 0.25); }
  }
  pingo() { // a gota bate na água: um tom que sobe depressa
    if (!this.ligado) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(1250, t + 0.11); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32); o.connect(g).connect(this.saida); o.start(t); o.stop(t + 0.35);
  }
  trovao(sorte) { // quanto mais longe o raio, mais o som demora
    if (!this.ligado) return;
    const c = this.ctx, t = c.currentTime + 0.35 + (sorte % 3) * 0.4, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.marrom; n.playbackRate.value = 0.7; f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(90, t + 3.2);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.5, t + 0.04); for (let i = 1; i < 6; i++) g.gain.linearRampToValueAtTime((0.4 + Math.random() * 0.8) * Math.exp(-i * 0.5), t + i * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 4); n.connect(f).connect(g).connect(this.saida); n.start(t, Math.random() * 2, 4.2);
  }
  /** cena, progresso e velocidade da rolagem decidem o volume de cada camada */
  seguir(cena, p, vel) {
    if (!this.ligado) return;
    const v = Math.min(1, Math.abs(vel) / 3), mata = cena === 'floresta' ? Math.max(0, 1 - Math.abs(p - 0.5) * 2.1) : 0, alvo = { mar: cena === 'oceano' ? 0.55 : 0, vento: 0.05 + v * 0.3 + (cena === 'rio' || cena === 'andes' ? 0.28 : cena === 'abertura' ? 0.12 : 0.03), folhas: mata * 0.05 + v * 0.012, grilo: mata * 0.006, chuva: cena === 'tempestade' ? Math.max(0, Math.min(1, (p - 0.45) * 3)) * 0.22 : cena === 'resposta' ? 0.03 : 0 };
    const t = this.ctx.currentTime; for (const k in alvo) if (Math.abs((this.alvo[k] ?? -1) - alvo[k]) > 0.002) { this.alvo[k] = alvo[k]; this[k].g.gain.setTargetAtTime(alvo[k], t, 0.4); }
    if (mata > 0.35 && t > this.proximo) { this.proximo = t + 1.6 + Math.random() * 4; this.passaro(); }
  }
}
