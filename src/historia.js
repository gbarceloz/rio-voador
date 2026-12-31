// Transforma os números em frases. Tudo que o visitante lê sobre o ar dele nasce aqui, para ser testado sem navegador.
const ONDE = {
  'Atlântico tropical': 'no Atlântico tropical', 'Atlântico Sul': 'no Atlântico Sul', 'Pacífico': 'no Pacífico', 'Caribe': 'no Caribe', 'Amazônia': 'na Amazônia', 'Cerrado': 'no Cerrado', 'Caatinga': 'na Caatinga',
  'Mata Atlântica': 'na Mata Atlântica', 'Pantanal': 'no Pantanal', 'Pampa': 'no Pampa', 'Andes': 'nos Andes', 'Chaco': 'no Chaco', 'Patagônia': 'na Patagônia', 'Lhanos': 'nos Lhanos', 'África': 'na África',
};
const DO = { no: 'do', na: 'da', nos: 'dos', nas: 'das' };
export const onde = (n) => ONDE[n] ?? `em ${n}`;
export const de = (n) => { const o = onde(n), [a, ...r] = o.split(' '); return `${DO[a] ?? 'de'} ${r.join(' ')}`; };
/** "Pará" → "no Pará", para os lugares do mapa */
const FEM = new Set(['Bahia', 'Paraíba', 'Venezuela', 'Guiana', 'Guiana Francesa', 'Colômbia', 'Bolívia', 'Argentina', 'Nigéria', 'Guiné', 'Libéria', 'Costa do Marfim', 'Serra Leoa', 'Costa Rica', 'Nicarágua']);
const SEM = new Set(['Alagoas', 'Curaçao', 'Granada', 'Gana', 'Goiás', 'Mato Grosso', 'Mato Grosso do Sul', 'Minas Gerais', 'Pernambuco', 'Rondônia', 'Roraima', 'Santa Catarina', 'São Paulo', 'Sergipe', 'Trinidad e Tobago', 'Guiné-Bissau']);
const HOMONIMO = { 'São Paulo': 'no estado de São Paulo', 'Rio de Janeiro': 'no estado do Rio de Janeiro' }; // sem isto, parece que é a cidade
export const emLugar = (l) => HOMONIMO[l] ?? (SEM.has(l) ? `em ${l}` : l === 'Ilhas Malvinas' ? 'nas Ilhas Malvinas' : `${FEM.has(l) ? 'na' : 'no'} ${l}`);

export function tempo(h) {
  if (h < 24) return `${Math.max(1, Math.round(h))} ${Math.round(h) <= 1 ? 'hora' : 'horas'}`;
  const m = Math.round(h / 12) / 2, d = Math.floor(m);
  return m === d ? `${d} ${d === 1 ? 'dia' : 'dias'}` : `${d === 1 ? 'um dia' : `${d} dias`} e meio`;
}

/** 45 de 60 → "3 em cada 4"; escolhe a fração simples mais próxima */
export function fracao(n, total) {
  if (n >= total) return 'todos os'; if (n / total >= 0.95) return 'quase todos os'; if (n / total <= 0.05) return n ? 'quase nenhum dos' : 'nenhum dos';
  let m = null, e = 1;
  for (const d of [2, 3, 4, 5, 10]) { const a = Math.round((n / total) * d), k = Math.abs(a / d - n / total) + d * 0.0012; if (a && a < d && k < e) { e = k; m = [a, d]; } }
  return m[0] === 1 && m[1] === 2 ? 'metade dos' : `${m[0]} em cada ${m[1]}`;
}
const caminhos = (n, t) => { const f = fracao(n, t); return `${f[0].toUpperCase()}${f.slice(1)} ${/^(todos|quase|nenhum|metade)/.test(f) ? `${t} caminhos` : 'caminhos'}`; };
const num = (v, c = 0) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: c, minimumFractionDigits: 0 }).format(v);

/** A frase de abertura e a que explica a confiança nela. */
export function abertura(r, cidade) {
  const d = r.destaque;
  if (!d) return { titulo: `O ar sobre ${cidade} veio de vários lugares`, prova: `Refizemos ${r.total} caminhos possíveis e eles não concordam sobre a origem. É raro, e o mapa no fim mostra todos.` };
  if (d.parado) return { titulo: `O ar sobre ${cidade} está ${onde(d.nome)} há ${tempo(d.horas)}`, prova: `Ele não veio de longe: ${fracao(d.n, r.total)} ${/^\d/.test(fracao(d.n, r.total)) ? '' : `${r.total} `}caminhos calculados não saíram dessa região.` };
  if (d.passou) {
    const metade = d.n < r.total * 0.6;
    return { titulo: `${metade ? 'Metade do ar' : 'O ar'} sobre ${cidade} passou ${de(d.nome).replace(/^d/, 'pel').replace('pele', 'por')}`, prova: `Dos ${r.total} caminhos calculados nos últimos 5 dias, ${d.n} cruzaram a região, em geral há cerca de ${tempo(d.horas)}.` };
  }
  const n = d.n === r.total ? `Todos os ${r.total} caminhos calculados estavam lá nessa hora.` : `${caminhos(d.n, r.total)} calculados ${fracao(d.n, r.total).startsWith('1') ? 'estava' : 'estavam'} lá nessa hora.`;
  return { titulo: `O ar sobre ${cidade} estava ${onde(d.nome)} há ${tempo(d.horas)}`, prova: n };
}

/** O rio de hoje: quanto passa, comparado com o Amazonas (209 mil m³ por segundo). */
export const AMAZONAS = 209;
export function rio(media, agora) {
  const m = Math.max(0, media), f = m / AMAZONAS;
  const cmp = f >= 1.75 ? `${num(f, 1)} vezes o que o rio Amazonas despeja no mar` : f >= 1.15 ? 'mais do que o rio Amazonas despeja no mar' : f >= 0.85 ? 'tanto quanto o rio Amazonas despeja no mar' : f >= 0.4 ? 'cerca de metade do que o rio Amazonas despeja no mar' : 'bem menos do que o rio Amazonas despeja no mar';
  const hoje = agora < m * 0.4 ? 'Agora ele está fraco.' : agora > m * 1.5 ? 'Agora ele está mais forte que isso.' : 'Agora segue nesse ritmo.';
  return { valor: num(Math.round(m / 5) * 5), cmp, hoje };
}

/** O rio chegou à cidade? */
export function chegou(r, cidade) {
  const n = r.amazonia, t = r.total;
  if (r.casa === 'Amazônia') return `${cidade} fica dentro da floresta: é daqui que o rio parte.`;
  if (n >= t * 0.95) return `Hoje ele passa em cima de ${cidade}. Todos os caminhos do ar vêm da floresta.`;
  if (n >= t / 2) return `Hoje ele alcança ${cidade}: ${fracao(n, t)} caminhos do ar vêm da floresta.`;
  if (n > t * 0.05) return `Hoje só um braço dele chega a ${cidade}: ${fracao(n, t)} caminhos do ar ${fracao(n, t).startsWith('1') ? 'vem' : 'vêm'} da floresta.`;
  return `Hoje ele não chega a ${cidade}. O ar daí ${r.destaque?.parado ? `está há dias ${onde(r.destaque.nome)}` : `veio ${r.destaque ? de(r.destaque.nome) : 'de vários lados'}`}, e amanhã isso pode mudar.`;
}

/** De onde vem o ar da próxima chuva: onde ele está neste momento. */
export function arDaChuva(c) {
  if (!c) return '';
  const q = c.lugar ? emLugar(c.lugar) : onde(c.natureza);
  return c.horas < 3 ? '' : `O ar que deve trazer essa chuva está agora ${q}, a ${num(Math.round(c.km / 10) * 10)} km daqui.`;
}

export function diaDoCaminho(d) {
  if (d.fora) return 'O ar já estava fora do mapa.';
  return `${d.lugar ? emLugar(d.lugar) : onde(d.natureza)}`.replace(/^./, (x) => x.toUpperCase());
}
export const alturaEmTexto = (m) => (m < 1000 ? `${num(Math.round(m / 50) * 50)} m` : `${num(m / 1000, 1)} km`);
export { num };
