import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';

// "modelos" sem a barra também tirava public/modelos do ar, e a floresta publicada ficava sem árvores
test('o .vercelignore só tira pastas da raiz, nunca arquivos do site', () => {
  const regras = readFileSync(new URL('../.vercelignore', import.meta.url), 'utf8').split('\n').filter(Boolean);
  assert.deepEqual(regras.filter((r) => !r.startsWith('/') || r.startsWith('/public')), []);
});
