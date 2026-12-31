// O raio: um caminho que se parte ao meio várias vezes e solta galhos. Devolve segmentos prontos para virar luz.
#include "base.h"
namespace { constexpr int MAX = 1400; float seg[MAX * 6]; int q; Sorte s{5};
void traco(V3 a, V3 b, float desvio, float forca, int nivel, int galhos) {
  if (nivel == 0) { if (q < MAX) { float *o = seg + q++ * 6; o[0] = a.x; o[1] = a.y; o[2] = b.x; o[3] = b.y; o[4] = forca; o[5] = a.z; } return; }
  V3 m = (a + b) * .5f; const V3 d = b - a; const float r = (s() - .5f) * desvio; m.x += -d.y * r; m.y += d.x * r; traco(a, m, desvio * .93f, forca, nivel - 1, galhos); traco(m, b, desvio * .93f, forca, nivel - 1, galhos);
  if (galhos && nivel > 2 && s() < .36f) { const float g = (s() - .5f) * 1.7f, k = .55f + s() * .5f; const V3 e = {m.x + (d.x * cosseno(g) - d.y * seno(g)) * k, m.y + (d.x * seno(g) + d.y * cosseno(g)) * k, b.z}; traco(m, e, desvio, forca * .42f, nivel - 1, galhos - 1); } }
}
PUBLICO("raio_saida") float *raio_saida() { return seg; }
PUBLICO("raio_cair") int raio_cair(float x0, float y0, float x1, float y1, u32 semente) { q = 0; s.s = semente | 1; for (int i = 0; i < 8; i++) s(); traco({x0, y0, 0}, {x1, y1, 1}, .62f, 1.f, 7, 2); return q; }
