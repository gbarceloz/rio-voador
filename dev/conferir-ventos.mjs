// Barreira antes de publicar: abre o arquivo como o site abre e recusa se estiver velho, incompleto ou absurdo.
import { readFileSync } from 'node:fs';
import { Ventos, Regioes, descompactar } from '../src/ventos.js';
import { caminhos, resumir } from '../src/trajeto.js';
const arq = process.argv[2], abrir = async (f) => descompactar(new Response(readFileSync(f)));
const V = new Ventos(await abrir(arq)), R = new Regioes(await abrir(new URL('../public/data/regioes.bin', import.meta.url))), h = V.paraHora(Date.now()), erros = [];
const idade = (Date.now() / 1000 - V.cab.ciclo) / 3600; if (idade > 18) erros.push(`rodada com ${idade.toFixed(0)} horas`);
if (V.horas[0] > h - 120) erros.push('faltam dias para trás'); if (V.horas.at(-1) < h + 24) erros.push('falta previsão');
for (const [nome, lat, lon] of [['São Paulo', -23.55, -46.63], ['Cuiabá', -15.6, -56.1], ['Manaus', -3.1, -60]]) {
  const r = resumir(V, R, caminhos(V, { lat, lon }, h), h, { lat, lon }); if (!(r.km > 200 && r.km < 15_000)) erros.push(`${nome}: caminho de ${r.km} km`);
}
let max = 0; for (let lat = -35; lat <= 10; lat += 5) for (let lon = -75; lon <= -35; lon += 5) { const [u, v] = V.vento(h, lon, lat, 850); max = Math.max(max, Math.hypot(u, v)); } if (!(max > 3 && max < 90)) erros.push(`vento máximo de ${max} m/s`);
if (erros.length) { console.error('Arquivo recusado:', erros.join('; ')); process.exit(1); }
console.log(`Ventos conferidos: rodada de ${new Date(V.cab.ciclo * 1000).toISOString()}, ${V.horas.length} horários.`);
