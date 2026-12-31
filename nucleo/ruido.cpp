// O volume de ruído das nuvens e da névoa, igual ao que antes era feito em JavaScript.
// R: bolhas (Perlin com Worley) · G e B: Worley de detalhe · A: Perlin suave
#include "base.h"
namespace { constexpr int LADO = 64; u8 volume[LADO * LADO * LADO * 4]; float gp[3][16 * 16 * 16 * 3], gw[3][16 * 16 * 16 * 3];
u32 embaralhar(u32 x) { x = (x ^ (x >> 15)) * 0x2c1b3c6du; x = (x ^ (x >> 12)) * 0x297a2d39u; return x ^ (x >> 15); }
float aleat(int x, int y, int z, int s) { return embaralhar((u32)(x + y * 157 + z * 24593 + s * 7919)) / 4294967296.f; }
float curva(float t) { return t * t * t * (t * (t * 6 - 15) + 10); }
float perlin(float x, float y, float z, int n, const float *g) {
  x *= n; y *= n; z *= n; const int X = (int)x, Y = (int)y, Z = (int)z; const float a = x - X, b = y - Y, c = z - Z, u = curva(a), v = curva(b), w = curva(c); float r[8];
  for (int i = 0; i < 8; i++) { const int I = i & 1, J = i >> 1 & 1, K = i >> 2; const float *q = g + ((((Z + K) % n) * n + (Y + J) % n) * n + (X + I) % n) * 3; r[i] = q[0] * (a - I) + q[1] * (b - J) + q[2] * (c - K); }
  return mistura(mistura(mistura(r[0], r[1], u), mistura(r[2], r[3], u), v), mistura(mistura(r[4], r[5], u), mistura(r[6], r[7], u), v), w); }
float worley(float x, float y, float z, int n, const float *g) {
  x *= n; y *= n; z *= n; const int X = (int)x, Y = (int)y, Z = (int)z; float d = 9;
  for (int k = -1; k < 2; k++) for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { const float *q = g + ((((Z + k + n) % n) * n + (Y + j + n) % n) * n + (X + i + n) % n) * 3; const float a = X + i + q[0] - x, b = Y + j + q[1] - y, c = Z + k + q[2] - z; d = menor(d, a * a + b * b + c * c); }
  return 1 - menor(1.f, raiz(d)); }
}
PUBLICO("ruido_fazer") u8 *ruido_fazer() {
  for (int e = 0; e < 3; e++) { const int n = 4 << e; for (int i = 0; i < n * n * n; i++) { const float a = aleat(i, 1, 0, n) * 6.2832f, c = aleat(i, 2, 0, n) * 2 - 1, r = raiz(maior(0, 1 - c * c)); gp[e][i*3] = r * cosseno(a); gp[e][i*3+1] = r * seno(a); gp[e][i*3+2] = c; } for (int i = 0; i < n * n * n * 3; i++) gw[e][i] = aleat(i, 5, 3, n); }
  u8 *s = volume; auto cab = [](float v) { return (u8)limitar(v * 255.f, 0, 255); };
  for (int k = 0; k < LADO; k++) for (int j = 0; j < LADO; j++) for (int i = 0; i < LADO; i++, s += 4) { const float x = i / 64.f, y = j / 64.f, z = k / 64.f, p = perlin(x, y, z, 4, gp[0]) + perlin(x, y, z, 8, gp[1]) * .5f + perlin(x, y, z, 16, gp[2]) * .25f, w4 = worley(x, y, z, 4, gw[0]), w8 = worley(x, y, z, 8, gw[1]), w16 = worley(x, y, z, 16, gw[2]), w = w4 * .625f + w8 * .25f + w16 * .125f, pn = p * .62f + .5f;
    s[0] = cab((pn - (1 - w) * .55f) / .62f * .9f); s[1] = cab(w8 * .625f + w16 * .375f); s[2] = cab(w16); s[3] = cab(pn); }
  return volume;
}
