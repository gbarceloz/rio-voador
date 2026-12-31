// A gota: uma casca de 642 pontos ligados por molas, com volume que não muda e tensão que a arredonda.
// Passos fixos de 1/120 s. Ela segue um alvo preso por mola: quando corre, estica; quando para, treme.
#include "base.h"
namespace {
constexpr int MAX = 2600; int nv, nf, na;
V3 repouso[MAX], p[MAX], v[MAX], n[MAX]; i32 faces[MAX * 6]; struct Aresta { int a, b; float l; } arestas[MAX * 3];
float saida[MAX * 6]; V3 centro, vc; float volume0 = 1, tremor = 0;

int meio(int a, int b, int *chave, int *valor, int &q) {
  const int k = a < b ? a * MAX + b : b * MAX + a; for (int i = 0; i < q; i++) if (chave[i] == k) return valor[i];
  V3 m = (repouso[a] + repouso[b]) * 0.5f; m = m * (1.f / raiz(ponto(m, m))); repouso[nv] = m; chave[q] = k; valor[q++] = nv; return nv++;
}
int chaves[MAX * 3], valores[MAX * 3]; i32 troca[MAX * 6];
}
/** Monta a esfera a partir do icosaedro. Devolve a quantidade de pontos. */
PUBLICO("gota_montar") int gota_montar(int niveis) {
  const float t = 1.6180340f, k = 1.f / raiz(1 + t * t); const float b[12][3] = {{-1,t,0},{1,t,0},{-1,-t,0},{1,-t,0},{0,-1,t},{0,1,t},{0,-1,-t},{0,1,-t},{t,0,-1},{t,0,1},{-t,0,-1},{-t,0,1}};
  const int f[20][3] = {{0,11,5},{0,5,1},{0,1,7},{0,7,10},{0,10,11},{1,5,9},{5,11,4},{11,10,2},{10,7,6},{7,1,8},{3,9,4},{3,4,2},{3,2,6},{3,6,8},{3,8,9},{4,9,5},{2,4,11},{6,2,10},{8,6,7},{9,8,1}};
  nv = 12; nf = 20; for (int i = 0; i < 12; i++) repouso[i] = {b[i][0] * k, b[i][1] * k, b[i][2] * k}; for (int i = 0; i < 20; i++) for (int j = 0; j < 3; j++) faces[i * 3 + j] = f[i][j];
  for (int s = 0; s < niveis; s++) { int q = 0, m = 0; for (int i = 0; i < nf; i++) { const int a = faces[i*3], e = faces[i*3+1], c = faces[i*3+2], x = meio(a, e, chaves, valores, q), y = meio(e, c, chaves, valores, q), z = meio(c, a, chaves, valores, q); const int g[12] = {a,x,z,e,y,x,c,z,y,x,y,z}; for (int j = 0; j < 12; j++) troca[m++] = g[j]; } nf *= 4; for (int i = 0; i < nf * 3; i++) faces[i] = troca[i]; }
  na = 0; for (int i = 0; i < nf; i++) for (int j = 0; j < 3; j++) { const int a = faces[i*3+j], e = faces[i*3+(j+1)%3]; if (a < e) { const V3 d = repouso[a] - repouso[e]; arestas[na++] = {a, e, raiz(ponto(d, d))}; } }
  for (int i = 0; i < nv; i++) { p[i] = repouso[i]; v[i] = {0,0,0}; } centro = vc = {0,0,0}; volume0 = 0; for (int i = 0; i < nf; i++) volume0 += ponto(p[faces[i*3]], cruz(p[faces[i*3+1]], p[faces[i*3+2]])); return nv;
}
PUBLICO("gota_faces") i32 *gota_faces() { return faces; }
PUBLICO("gota_nfaces") int gota_nfaces() { return nf; }
PUBLICO("gota_saida") float *gota_saida() { return saida; }
/** Um cutucão: empurra a casca em volta da direção (x, y, z). */
PUBLICO("gota_cutucar") void gota_cutucar(float x, float y, float z, float forca) {
  const float l = 1.f / maior(1e-4f, raiz(x*x + y*y + z*z)); const V3 d = {x*l, y*l, z*l};
  for (int i = 0; i < nv; i++) { const float c = ponto(repouso[i], d); if (c > 0) v[i] = v[i] + d * (-forca * c * c * c); } tremor = menor(1.f, tremor + modulo(forca) * 0.1f);
}
PUBLICO("gota_por") void gota_por(float x, float y) { centro = {x, y, 0}; vc = {0,0,0}; }
PUBLICO("gota_centro") float gota_centro(int e) { return e ? centro.y : centro.x; }
/** `passos` de 1/120 s. (ax, ay): alvo; (gx, gy): vento; mola: quanto ela corre atrás do alvo. */
PUBLICO("gota_andar") void gota_andar(int passos, float ax, float ay, float gx, float gy, float mola, float t) {
  constexpr float dt = 1.f / 120.f; const float am = expo(-dt * 3.1f), amc = expo(-dt * raiz(mola) * 1.35f);
  for (int s = 0; s < passos; s++) {
    const V3 a = {(ax - centro.x) * mola + gx, (ay - centro.y) * mola + gy, 0}; vc = (vc + a * dt) * amc; centro = centro + vc * dt;
    // inércia: visto de dentro, tudo que acelera a gota puxa a água para o lado contrário
    float vol = 0; for (int i = 0; i < nf; i++) vol += ponto(p[faces[i*3]], cruz(p[faces[i*3+1]], p[faces[i*3+2]])); const float pressao = (volume0 / maior(.2f, vol) - 1.f) * 420.f;
    V3 media = {0,0,0}; const float rap = raiz(vc.x*vc.x + vc.y*vc.y), ox = rap > 1e-3f ? vc.x / rap : 0, oy = rap > 1e-3f ? vc.y / rap : 1, est = menor(.30f, rap * .07f);
    for (int i = 0; i < nv; i++) {
      // forma de descanso: esfera que respira e se alonga na direção em que anda, com cauda atrás
      V3 r = repouso[i]; const float c = r.x * ox + r.y * oy, cauda = c < 0 ? 1.f + est * c * c * 1.5f : 1.f, k = 1.f - est * .38f; const float par = c * (1.f + est * .5f) * cauda; r = {(r.x - ox * c) * k + ox * par, (r.y - oy * c) * k + oy * par, r.z * k};
      const float onda = .018f * seno(t * 2.1f + repouso[i].y * 3.f + repouso[i].x * 2.f) + .012f * seno(t * 3.3f + repouso[i].z * 5.f); r = r * (1.f + onda);
      const V3 f = (r - p[i]) * 95.f + n[i] * pressao + a * (-.05f * (0.4f + modulo(repouso[i].z))); v[i] = (v[i] + f * dt) * am; }
    for (int i = 0; i < na; i++) { const Aresta &e = arestas[i]; V3 d = p[e.b] - p[e.a]; const float l = raiz(ponto(d, d)) + 1e-6f, f = (l - e.l) / l * 260.f * dt; d = d * f; v[e.a] = v[e.a] + d; v[e.b] = v[e.b] - d; }
    for (int i = 0; i < nv; i++) { p[i] = p[i] + v[i] * dt; media = media + p[i]; } media = media * (1.f / nv); for (int i = 0; i < nv; i++) { p[i] = p[i] - media * .2f; n[i] = {0,0,0}; }
    for (int i = 0; i < nf; i++) { const int A = faces[i*3], B = faces[i*3+1], C = faces[i*3+2]; const V3 g = cruz(p[B] - p[A], p[C] - p[A]); n[A] = n[A] + g; n[B] = n[B] + g; n[C] = n[C] + g; }
    for (int i = 0; i < nv; i++) n[i] = n[i] * (1.f / maior(1e-6f, raiz(ponto(n[i], n[i])))); tremor *= .985f;
  }
  for (int i = 0; i < nv; i++) { float *o = saida + i * 6; o[0] = p[i].x; o[1] = p[i].y; o[2] = p[i].z; o[3] = n[i].x; o[4] = n[i].y; o[5] = n[i].z; }
}
