// Fotografa as cenas para o modo de imagens paradas. Precisa do "npm run dev -- --port 5199" aberto.
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const CENAS = { ceu: ['abertura', 0], ceu2: ['abertura', 0.8], oceano: ['oceano', 0.3], oceano2: ['oceano', 0.75], floresta: ['floresta', 0.08], floresta2: ['floresta', 0.53], floresta3: ['floresta', 0.70], floresta4: ['floresta', 0.95], rio: ['rio', 0.1], rio2: ['rio', 0.45], rio3: ['rio', 0.9], andes: ['andes', 0.15], andes2: ['andes', 0.5], andes3: ['andes', 0.8], tempestade: ['tempestade', 0.25], gota: ['tempestade', 0.58], vidro: ['tempestade', 0.92] };
mkdirSync('public/imagens', { recursive: true }); const todas = Object.entries(CENAS).filter(([n]) => !process.argv[2] || process.argv[2].split(',').includes(n)), N = 2;
await Promise.all(Array.from({ length: N }, async (_, k) => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto('http://localhost:5199/dev/lab.html?semnome'); await p.waitForFunction(() => window.pronto, null, { timeout: 90_000 });
  for (const [n, [cena, q]] of todas.filter((_, i) => i % N === k)) { for (let i = 0; i < 2; i++) { await p.evaluate((a) => foto(...a), [cena, q, 20, null, 0, 0]); if (n === 'gota' && !i) await p.waitForTimeout(4000); } const png = `/tmp/rio-${n}.png`; await p.screenshot({ path: png, timeout: 60_000 }); execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2],quality=46,method=6)', png, `public/imagens/${n}.webp`]); }
  await b.close();
}));
