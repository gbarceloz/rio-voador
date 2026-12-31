// Quando chove na sua cidade. A previsão vem do Open-Meteo, pedida pelo próprio navegador.
const H = 3_600_000;
const MOLHA = 0.3; // mm numa hora: abaixo disso é garoa que mal molha o chão
const CHANCE = 40; // % mínima para o site marcar hora

export async function buscarPrevisao({ lat, lon }, sinal) {
  const q = new URLSearchParams({ latitude: lat.toFixed(3), longitude: lon.toFixed(3), timeformat: 'unixtime', timezone: 'GMT', forecast_days: '10', hourly: 'precipitation,precipitation_probability,weather_code', current: 'temperature_2m,cloud_cover,precipitation,is_day' });
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { signal: sinal });
  if (!r.ok) throw new Error(`previsão: HTTP ${r.status}`);
  return lerPrevisao(await r.json());
}

/** O valor de cada hora é a soma da hora anterior: o que aparece em "16h" caiu entre 15h e 16h. */
export function lerPrevisao(j) {
  const h = j.hourly;
  return {
    fonte: 'Open-Meteo', certeza: true,
    blocos: h.time.map((t, i) => ({ ini: t * 1000 - H, fim: t * 1000, mm: h.precipitation[i] ?? 0, chance: h.precipitation_probability?.[i] ?? null, raio: (h.weather_code?.[i] ?? 0) >= 95 })),
    agora: j.current && { temp: j.current.temperature_2m, nuvens: j.current.cloud_cover, chove: j.current.precipitation > 0.05, dia: j.current.is_day === 1 },
  };
}

/** Reserva: a chuva do próprio GFS, em blocos de 6 horas, sem chance em %. */
export const doModelo = (blocos) => ({ fonte: 'GFS', certeza: false, agora: null, blocos: blocos.map((b) => ({ ...b, chance: null, raio: false })) });

const molhado = (b) => b.mm >= MOLHA * Math.max(1, (b.fim - b.ini) / H / 2) && (b.chance === null || b.chance >= CHANCE);

/** A próxima chuva: { estado: 'agora' | 'marcada' | 'seca', ini, fim, mm, chance, raio } */
export function proximaChuva(prev, agora) {
  const b = prev.blocos.filter((x) => x.fim > agora), ate = b.at(-1)?.fim ?? agora;
  let i = b.findIndex(molhado);
  if (prev.agora?.chove && b.length && b[0].ini <= agora) i = 0;
  if (i < 0) return { estado: 'seca', ate };
  let f = i, mm = 0, chance = null, raio = false;
  for (let k = i, seco = 0; k < b.length && seco < 2; k++) { // duas horas secas seguidas encerram a chuva
    if (molhado(b[k]) || k === i) { f = k; seco = 0; } else seco++;
  }
  for (let k = i; k <= f; k++) { mm += b[k].mm; raio ||= b[k].raio; if (b[k].chance !== null) chance = Math.max(chance ?? 0, b[k].chance); }
  const agoraMesmo = b[i].ini <= agora && (prev.agora ? prev.agora.chove : true);
  // a hora em curso está marcada como chuvosa, mas ainda não chove: pode começar a qualquer momento
  return { estado: agoraMesmo ? 'agora' : 'marcada', ini: Math.max(b[i].ini, agoraMesmo ? b[i].ini : agora), fim: b[f].fim, mm, chance, raio };
}

/** Chuva somada por dia, no fuso da cidade. */
export function porDia(prev, agora, fuso) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }), dias = new Map(), hoje = f.format(agora);
  for (const b of prev.blocos) {
    const k = f.format((b.ini + b.fim) / 2); if (k < hoje) continue;
    const d = dias.get(k) ?? { chave: k, t: (b.ini + b.fim) / 2, mm: 0, chance: null };
    d.mm += b.mm; if (b.chance !== null) d.chance = Math.max(d.chance ?? 0, b.chance); dias.set(k, d);
  }
  return [...dias.values()].slice(0, 10);
}

/** Arquivo de calendário (.ics) da próxima chuva. */
export function calendario(chuva, cidade, agora) {
  const z = (t) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, ''), txt = (s) => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
  const detalhe = `${chuva.mm < 1 ? 'Menos de 1' : Math.round(chuva.mm)} mm previstos${chuva.chance !== null ? `, chance de ${chuva.chance}%` : ''}. A previsão pode mudar: confira de novo no dia.`;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rio Voador//PT', 'BEGIN:VEVENT', `UID:${Math.round(chuva.ini / 1000)}@rio-voador`, `DTSTAMP:${z(agora)}`, `DTSTART:${z(chuva.ini)}`, `DTEND:${z(chuva.fim)}`,
    `SUMMARY:${txt(`Chuva em ${cidade}`)}`, `DESCRIPTION:${txt(detalhe)}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Vai chover daqui a pouco', 'TRIGGER:-PT1H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
