// Base do núcleo: sem biblioteca nenhuma, só contas. Tudo compila para um único .wasm pequeno.
#pragma once
#define PUBLICO(nome) __attribute__((export_name(nome))) extern "C"
using u32 = unsigned; using i32 = int; using u8 = unsigned char;

inline float raiz(float x) { return __builtin_sqrtf(x); }
inline float chao(float x) { return __builtin_floorf(x); }
inline float modulo(float x) { return __builtin_fabsf(x); }
inline float menor(float a, float b) { return a < b ? a : b; }
inline float maior(float a, float b) { return a > b ? a : b; }
inline float limitar(float v, float a, float b) { return maior(a, menor(b, v)); }
inline float mistura(float a, float b, float t) { return a + (b - a) * t; }

/** Seno por polinômio, erro abaixo de 0,001: sobra para movimento e sai em SIMD. */
inline float seno(float x) {
  x *= 0.15915494f; x -= chao(x + 0.5f);
  const float y = x * (8.f - 16.f * modulo(x));
  return y * (0.775f + 0.225f * modulo(y));
}
inline float cosseno(float x) { return seno(x + 1.5707963f); }
/** e elevado a x, para x negativo (amortecimentos). */
inline float expo(float x) { x = 1.f + x * 0.00390625f; if (x < 0) return 0; for (int i = 0; i < 8; i++) x *= x; return x; }

struct Sorte { u32 s; float operator()() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return (s >> 8) * 5.9604645e-8f; } };
struct V3 { float x, y, z; };
inline V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
inline V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
inline V3 operator*(V3 a, float k) { return {a.x * k, a.y * k, a.z * k}; }
inline float ponto(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline V3 cruz(V3 a, V3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
