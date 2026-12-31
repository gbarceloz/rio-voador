// As fitas do vento: tiras de seda presas por um lado, cada uma com 56 nós em Verlet e três voltas de ajuste por passo.
#include "base.h"
namespace {
constexpr int F = 8, NO = 56, M = F * NO; V3 p[M], a[M]; float saida[M * 8]; int fitas; float larg = 1.7f, fase[F], altura[F], fundura[F], grossa[F]; Sorte s{9127};
}
PUBLICO("fitas_montar") void fitas_montar(int q, float l) { fitas = q > F ? F : q; larg = l; for (int f = 0; f < fitas; f++) { fase[f] = s() * 20; altura[f] = ((f + .5f) / fitas - .5f) * 2.1f; fundura[f] = (s() - .5f) * 1.2f; grossa[f] = .022f + .105f * s() * s(); for (int i = 0; i < NO; i++) { const float u = (float)i / (NO - 1); p[f * NO + i] = a[f * NO + i] = {(u - .48f) * 3.0f * l, altura[f] + seno(u * 5 + fase[f]) * .2f, fundura[f]}; } } }
PUBLICO("fitas_saida") float *fitas_saida() { return saida; }
PUBLICO("fitas_andar") void fitas_andar(int passos, float t, float forca, float inclina, float cx, float cy, float sopro) {
  constexpr float dt = 1.f / 120.f; const float seg = 3.05f * larg / (NO - 1);
  for (int k = 0; k < passos; k++, t += dt) for (int f = 0; f < fitas; f++) { V3 *q = p + f * NO, *o = a + f * NO;
    for (int i = 0; i < NO; i++) { const V3 c = q[i]; const float u = (float)i / (NO - 1), g = fase[f];
      V3 w = {forca * (2.6f + .9f * seno(t * .6f + g)) + (-1.45f * larg + u * 3.0f * larg - c.x) * 2.2f, (seno(c.x * 2.2f - t * 1.7f + g) * .9f + seno(c.x * 4.9f - t * 2.9f + g * 2) * .35f) * (.5f + forca), seno(c.x * 1.6f - t * 1.2f + g * 1.7f) * .7f};
      w.y += (altura[f] + inclina * (u - .5f) * 2.f + seno(u * 4.2f - t * .5f + g) * .26f - c.y) * 5.f; w.z += (fundura[f] - c.z) * 3.f; const float dx = c.x - cx, dy = c.y - cy, d = dx * dx + dy * dy, e = sopro * expo(-d * 7.f) * 14.f; w.x += dx * e; w.y += dy * e;
      q[i] = c + (c - o[i]) * .986f + w * (dt * dt); o[i] = c; }
    for (int r = 0; r < 3; r++) { q[0].x = -1.45f * larg; q[0].y = altura[f] - inclina + seno(t * .43f + fase[f]) * .22f; for (int i = 1; i < NO; i++) { V3 d = q[i] - q[i - 1]; const float l = raiz(ponto(d, d)) + 1e-6f; d = d * ((l - seg) / l * .5f); if (i > 1) { q[i - 1] = q[i - 1] + d; q[i] = q[i] - d; } else q[i] = q[i] - d * 2.f; }
      for (int i = 1; i < NO - 1; i++) { const V3 m = (q[i - 1] + q[i + 1]) * .5f - q[i]; q[i] = q[i] + m * .16f; } } } // seda não faz quina
  for (int f = 0; f < fitas; f++) for (int i = 0; i < NO; i++) { const V3 *q = p + f * NO; const V3 d = q[i < NO - 1 ? i + 1 : i] - q[i ? i - 1 : i]; const float l = 1.f / (raiz(d.x * d.x + d.y * d.y) + 1e-5f), u = (float)i / (NO - 1), giro = seno(u * 7.f - t * .8f + fase[f]); float *o = saida + (f * NO + i) * 8; o[0] = q[i].x; o[1] = q[i].y; o[2] = q[i].z; o[3] = -d.y * l; o[4] = d.x * l; o[5] = grossa[f] * (.35f + .65f * modulo(giro)); o[6] = giro; o[7] = u; }
}
