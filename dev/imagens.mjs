// Fotografa as cenas para o modo de imagens paradas. Precisa do "npm run dev -- --port 5199" aberto.
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const CENAS = { ceu: ['abertura', 0], ceu2: ['abertura', 0.8], oceano: ['oceano', 0.05], oceano2: ['oceano', 0.75], floresta: ['floresta', 0.05], floresta2: ['floresta', 0.5], floresta3: ['floresta', 0.62], floresta4: ['floresta', 0.95], rio: ['rio', 0.02], rio2: ['rio', 0.45], rio3: ['rio', 0.9], andes: ['andes', 0.12], andes2: ['andes', 0.48], andes3: ['andes', 0.72], tempestade: ['tempestade', 0.12], gota: ['tempestade', 0.5], vidro: ['tempestade', 0.85] };
mkdirSync('public/imagens', { recursive: true }); const todas = Object.entries(CENAS), N = 3;
await Promise.all(Array.from({ length: N }, async (_, k) => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto('http://localhost:5199/dev/lab.html'); await p.waitForFunction(() => window.pronto, null, { timeout: 90_000 });
  for (const [n, [cena, q]] of todas.filter((_, i) => i % N === k)) { await p.evaluate((a) => foto(...a), [cena, q, 20, null, 0, 0]); const png = `/tmp/rio-${n}.png`; await p.screenshot({ path: png, timeout: 60_000 }); execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2],quality=74,method=6)', png, `public/imagens/${n}.webp`]); }
  await b.close();
}));
