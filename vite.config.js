import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// a prévia local usa os mesmos cabeçalhos de segurança da hospedagem
const { headers } = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url)));
const seguranca = Object.fromEntries(headers[0].headers.map((h) => [h.key, h.value]));

// Na Vercel, o endereço dos ventos atualizados sai do próprio repositório: ramo "dados", mantido pelo GitHub Actions.
const { VERCEL, VERCEL_GIT_REPO_OWNER: dono = 'gbarceloz', VERCEL_GIT_REPO_SLUG: repo = 'rio-voador' } = process.env;
if (!process.env.VITE_DADOS_URL && VERCEL) process.env.VITE_DADOS_URL = `https://raw.githubusercontent.com/${dono}/${repo}/dados/ventos.bin`;

export default defineConfig({
  base: './',
  worker: { format: 'es' },
  preview: { headers: seguranca },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 }, // fontes embutidas em data: seriam barradas pelos cabeçalhos
});
