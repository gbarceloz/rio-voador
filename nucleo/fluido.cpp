// O ar da tela: fluido incompressível numa grade de 160 x 96. O cursor e a rolagem empurram; a tinta da gravura entorta com ele.
#include "base.h"
namespace {
constexpr int L = 160, A = 96, N = L * A; float vx[N], vy[N], vx0[N], vy0[N], den[N], den0[N], pr[N], pr2[N], dv[N]; u8 saida[N * 4];
inline int id(int x, int y) { return y * L + x; }
void levar(float *para, const float *de, float dt, float perda) {
  for (int y = 1; y < A - 1; y++) for (int x = 1; x < L - 1; x++) { const int i = id(x, y); const float X = limitar(x - vx0[i] * dt, .5f, L - 1.51f), Y = limitar(y - vy0[i] * dt, .5f, A - 1.51f); const int a = (int)X, b = (int)Y; const float f = X - a, g = Y - b; const int k = id(a, b); para[i] = ((de[k] * (1 - f) + de[k + 1] * f) * (1 - g) + (de[k + L] * (1 - f) + de[k + L + 1] * f) * g) * perda; }
}
}
PUBLICO("ar_saida") u8 *ar_saida() { return saida; }
/** Empurra o ar em volta de (x, y), de 0 a 1, com velocidade em células por segundo. */
PUBLICO("ar_soprar") void ar_soprar(float x, float y, float u, float v, float raio, float tinta) {
  const float X = x * L, Y = y * A, r2 = 1.f / (raio * raio); const int m = (int)(raio * 2.6f) + 1;
  for (int j = (int)Y - m; j <= (int)Y + m; j++) for (int i = (int)X - m; i <= (int)X + m; i++) { if (i < 1 || j < 1 || i > L - 2 || j > A - 2) continue; const float d = (i - X) * (i - X) + (j - Y) * (j - Y), k = expo(-d * r2); const int q = id(i, j); vx[q] += (u - vx[q]) * k * .6f; vy[q] += (v - vy[q]) * k * .6f; den[q] = menor(1.6f, den[q] + tinta * k); }
}
/** Anel que se abre: o impacto de uma gota. */
PUBLICO("ar_anel") void ar_anel(float x, float y, float forca, float raio) {
  const float X = x * L, Y = y * A; for (int j = 1; j < A - 1; j++) for (int i = 1; i < L - 1; i++) { const float a = i - X, b = j - Y, d = raiz(a * a + b * b) + .01f, k = expo(-(d - raio) * (d - raio) * .05f) * forca / d; vx[id(i, j)] += a * k; vy[id(i, j)] += b * k; den[id(i, j)] = menor(1.6f, den[id(i, j)] + modulo(k) * d * .012f); }
}
PUBLICO("ar_andar") void ar_andar(float dt, float brisa, float t) {
  // redemoinhos: devolve a força que a grade grossa apaga
  for (int y = 1; y < A - 1; y++) for (int x = 1; x < L - 1; x++) dv[id(x, y)] = (vy[id(x + 1, y)] - vy[id(x - 1, y)] - vx[id(x, y + 1)] + vx[id(x, y - 1)]) * .5f;
  for (int y = 2; y < A - 2; y++) for (int x = 2; x < L - 2; x++) { const int i = id(x, y); float gx = modulo(dv[i + 1]) - modulo(dv[i - 1]), gy = modulo(dv[i + L]) - modulo(dv[i - L]); const float l = 1.f / (raiz(gx * gx + gy * gy) + 1e-3f); vx[i] += gy * l * dv[i] * dt * 5.f; vy[i] -= gx * l * dv[i] * dt * 5.f; vx[i] += brisa * dt * seno(y * .13f + t * .7f); }
  for (int i = 0; i < N; i++) dv[i] = 0;
  for (int y = 1; y < A - 1; y++) for (int x = 1; x < L - 1; x++) { const int i = id(x, y); dv[i] = -.5f * (vx[i + 1] - vx[i - 1] + vy[i + L] - vy[i - L]); }
  for (int k = 0; k < 7; k++) { // Jacobi aos pares: o compilador faz de quatro em quatro
    for (int y = 1; y < A - 1; y++) { float *__restrict o = pr2 + y * L; const float *q = pr + y * L, *c = q - L, *b = q + L, *d = dv + y * L; for (int x = 1; x < L - 1; x++) o[x] = (d[x] + q[x - 1] + q[x + 1] + c[x] + b[x]) * .25f; }
    for (int y = 1; y < A - 1; y++) { float *__restrict o = pr + y * L; const float *q = pr2 + y * L, *c = q - L, *b = q + L, *d = dv + y * L; for (int x = 1; x < L - 1; x++) o[x] = (d[x] + q[x - 1] + q[x + 1] + c[x] + b[x]) * .25f; } }
  for (int y = 1; y < A - 1; y++) for (int x = 1; x < L - 1; x++) { const int i = id(x, y); vx[i] -= .5f * (pr[i + 1] - pr[i - 1]); vy[i] -= .5f * (pr[i + L] - pr[i - L]); }
  for (int i = 0; i < N; i++) { vx0[i] = vx[i]; vy0[i] = vy[i]; den0[i] = den[i]; }
  levar(vx, vx0, dt, expo(-dt * .9f)); levar(vy, vy0, dt, expo(-dt * .9f)); levar(den, den0, dt, expo(-dt * 1.1f));
  for (int i = 0; i < N; i++) { saida[i * 4] = (u8)limitar(127.5f + vx[i] * 1.6f, 0, 255); saida[i * 4 + 1] = (u8)limitar(127.5f + vy[i] * 1.6f, 0, 255); saida[i * 4 + 2] = (u8)limitar(den[i] * 160.f, 0, 255); saida[i * 4 + 3] = 255; }
}
