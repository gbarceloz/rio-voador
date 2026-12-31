// O enxame: milhares de gotículas que voam no vento e se juntam em formas (letras, árvore, mapa, gota).
// Cada uma tem posição, velocidade e um lugar marcado. `ordem` diz quanto ela obedece ao lugar; o resto é vento em redemoinho.
#include "base.h"
namespace {
constexpr int MAX = 32768; int n; float px[MAX], py[MAX], pz[MAX], vx[MAX], vy[MAX], vz[MAX], ax[MAX], ay[MAX], az[MAX], fase[MAX]; float alvo[MAX * 3], saida[MAX * 4]; Sorte s{77031};
}
PUBLICO("enxame_montar") void enxame_montar(int q) { n = q > MAX ? MAX : q; for (int i = 0; i < n; i++) { px[i] = (s() - .5f) * 5; py[i] = (s() - .5f) * 3; pz[i] = (s() - .5f) * 1.6f; vx[i] = vy[i] = vz[i] = 0; ax[i] = px[i]; ay[i] = py[i]; az[i] = pz[i]; fase[i] = s(); } }
PUBLICO("enxame_alvo") float *enxame_alvo() { return alvo; }
PUBLICO("enxame_saida") float *enxame_saida() { return saida; }
/** Adota os lugares que o site escreveu em `alvo`. Emparelha cada gotícula por sorteio, para a forma se tecer em vez de deslizar. */
PUBLICO("enxame_formar") void enxame_formar(int q) { if (q < 1) return; for (int i = 0; i < n; i++) { const int k = (int)(((long long)i * 7919) % q) * 3; ax[i] = alvo[k] + (s() - .5f) * .012f; ay[i] = alvo[k + 1] + (s() - .5f) * .012f; az[i] = alvo[k + 2] + (s() - .5f) * .05f; } }
/** (cx, cy): cursor; sopro: força com que ele afasta (negativa, puxa). subir: chuva ao contrário (+) ou chuva (-). larg: meia largura da tela. */
PUBLICO("enxame_andar") void enxame_andar(int passos, float t, float ordem, float vento, float subir, float cx, float cy, float sopro, float larg) {
  constexpr float dt = 1.f / 120.f; const float am = expo(-dt * mistura(1.5f, 6.5f, ordem)), livre = 1.f - ordem, bx = larg + .35f, by = 1.45f;
  for (int k = 0; k < passos; k++, t += dt) {
    #pragma clang loop vectorize(enable)
    for (int i = 0; i < n; i++) {
      const float x = px[i], y = py[i], z = pz[i], f = fase[i];
      // rotacional de um potencial de senos: vento sem fontes nem ralos
      const float u = seno(y * 2.1f + t * .55f + z * 1.7f) + .5f * seno(y * 5.3f - t * .8f + f * 3.f), v = seno(x * 1.7f - t * .45f + z * 2.3f) + .5f * seno(x * 4.7f + t * .7f + f * 5.f), w = seno(x * 2.3f + y * 1.9f + t * .6f);
      float fx = (u * .75f + vento * (1.1f + f)) * livre, fy = (v * .55f + subir * (2.2f + 3.f * f)) * livre, fz = (w * .4f - z * .5f) * livre;
      const float m = (16.f + 34.f * f) * ordem; fx += (ax[i] - x) * m + u * .10f * ordem; fy += (ay[i] - y) * m + v * .10f * ordem; fz += (az[i] - z) * m;
      const float dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy, q = sopro / (d2 * 26.f + .10f) * (d2 < .5f ? 1.f - d2 * 2.f : 0.f); fx += dx * q * 9.f - dy * q * 5.f; fy += dy * q * 9.f + dx * q * 5.f;
      vx[i] = (vx[i] + fx * dt) * am; vy[i] = (vy[i] + fy * dt) * am; vz[i] = (vz[i] + fz * dt) * am; px[i] = x + vx[i] * dt; py[i] = y + vy[i] * dt; pz[i] = z + vz[i] * dt;
    }
    if (livre > .02f) for (int i = 0; i < n; i++) { if (px[i] > bx) px[i] -= bx * 2; else if (px[i] < -bx) px[i] += bx * 2; if (py[i] > by) py[i] -= by * 2; else if (py[i] < -by) py[i] += by * 2; }
  }
  for (int i = 0; i < n; i++) { float *o = saida + i * 4; o[0] = px[i]; o[1] = py[i]; o[2] = pz[i]; o[3] = menor(1.f, raiz(vx[i] * vx[i] + vy[i] * vy[i]) * .5f); }
}
