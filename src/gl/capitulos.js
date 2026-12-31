// O caderno de cores e de movimento: cada capítulo tem duas tintas, uma cor de luz, um jeito de gravar e uma entrada própria.
// trama: 0 pontos · 1 ondas · 2 veios em pé · 3 correnteza · 4 traço cruzado · 5 chuva.  entra: como o capítulo toma a tela.
export const ENTRADAS = { mare: 0, gota: 1, ripas: 2, serra: 3, nuvem: 4, engole: 5 };
export const CAP = {
  abertura: { tinta: '#17123f', papel: '#ffab3d', luz: '#ff6a45', trama: 0, passo: 6.4, niveis: [0.10, 0.80], grava: 1 },
  oceano: { tinta: '#052a66', papel: '#7ce0dd', luz: '#fff0c2', trama: 1, passo: 7.2, niveis: [0.06, 0.86], grava: 1, entra: 'mare' },
  floresta: { tinta: '#07301f', papel: '#9ddb58', luz: '#f7f28a', trama: 2, passo: 6.2, niveis: [0.10, 0.92], grava: 1, entra: 'gota' },
  rio: { tinta: '#560d1c', papel: '#ff9550', luz: '#ffe6a3', trama: 3, passo: 7.0, niveis: [0.05, 0.66], grava: 1, entra: 'ripas' },
  andes: { tinta: '#2d1649', papel: '#f79cb6', luz: '#ffe7cf', trama: 4, passo: 7.4, niveis: [0.10, 0.86], grava: 1, entra: 'serra' },
  tempestade: { tinta: '#0b1034', papel: '#86a2ff', luz: '#f6f9ff', trama: 5, passo: 6.6, niveis: [0.05, 0.70], grava: 1, entra: 'nuvem' },
  resposta: { tinta: '#08111d', papel: '#8fc0ee', luz: '#f0bd4e', trama: 1, passo: 6, niveis: [0, 1], grava: 0, entra: 'engole' },
};
/** Onde a gota fica: [progresso, {x: fração da meia largura, y: -1 a 1, r: raio}]. */
export const GOTA = {
  abertura: [[0, { x: 0.55, y: -0.18, r: 0.35 }], [0.55, { x: 0.42, y: 0.10, r: 0.24 }], [1, { x: 0.44, y: 0.05, r: 0.22 }]],
  oceano: [[0, { x: 0.50, y: -0.16, r: 0.27 }], [0.5, { x: 0.52, y: 0.10, r: 0.34 }], [1, { x: 0.34, y: 0.46, r: 0.24 }]],
  floresta: [[0, { x: 0.46, y: 0.30, r: 0.26 }], [0.42, { x: 0.50, y: -0.66, r: 0.20 }], [0.50, { x: 0.50, y: -0.50, r: 0.22 }], [0.62, { x: 0.50, y: 0.42, r: 0.30 }], [0.78, { x: 0.42, y: 0.06, r: 0.38 }], [1, { x: 0.40, y: 0.60, r: 0.22 }]],
  rio: [[0, { x: 0.10, y: 0.05, r: 0.20 }], [0.5, { x: 0.50, y: 0.00, r: 0.32 }], [0.72, { x: 0.74, y: -0.34, r: 0.26 }], [1, { x: 0.76, y: -0.36, r: 0.24 }]],
  andes: [[0, { x: 0.58, y: -0.20, r: 0.28 }], [0.4, { x: 0.50, y: 0.12, r: 0.34 }], [1, { x: 0.56, y: 0.10, r: 0.26 }]],
  tempestade: [[0, { x: 0.54, y: 0.42, r: 0.24 }], [0.34, { x: 0.48, y: 0.34, r: 0.32 }], [0.44, { x: 0.30, y: -1.6, r: 0.22 }], [0.72, { x: 0, y: -1.7, r: 0.10 }], [0.86, { x: 0.46, y: 0.08, r: 0.30 }], [1, { x: 0.40, y: 0.0, r: 0.34 }]],
  resposta: [[0, { x: 0.40, y: 0, r: 0 }], [1, { x: 0.40, y: 0, r: 0 }]],
};
/** O enxame e as fitas: quanto obedecem à forma, para onde sopra, quanto aparecem. */
export const VENTO = {
  abertura: [[0, { ordem: 0, vento: 0.55, subir: 0, enxame: 0.75, fitas: 0.34, forca: 0.7, inclina: 0.3 }], [0.42, { ordem: 0, vento: 0.55, subir: 0.05, enxame: 0.8, fitas: 0.34, forca: 0.8, inclina: 0.35 }], [0.62, { ordem: 1, vento: 0, subir: 0, enxame: 1, fitas: 0, forca: 0.8, inclina: 0.4 }], [1, { ordem: 1, vento: 0, subir: 0, enxame: 1, fitas: 0, forca: 0.8, inclina: 0.4 }]],
  oceano: [[0, { ordem: 0, vento: 0.1, subir: 0.05, enxame: 0.35, fitas: 0, forca: 0.5, inclina: 0.2 }], [0.45, { ordem: 0, vento: 0.1, subir: 0.42, enxame: 1, fitas: 0, forca: 0.5, inclina: 0.2 }], [0.8, { ordem: 0, vento: -1.0, subir: 0.25, enxame: 1, fitas: 0.45, forca: 1, inclina: 0.45 }], [1, { ordem: 0, vento: -1.3, subir: 0.2, enxame: 1, fitas: 0.5, forca: 1.2, inclina: 0.5 }]],
  floresta: [[0, { ordem: 0, vento: 0.1, subir: 0, enxame: 0.2, fitas: 0, forca: 0.5, inclina: 0 }], [0.36, { ordem: 0, vento: 0, subir: 0.02, enxame: 0.25, fitas: 0, forca: 0.5, inclina: 0 }], [0.46, { ordem: 1, vento: 0, subir: 0, enxame: 1, fitas: 0, forca: 0.5, inclina: 0 }], [0.60, { ordem: 1, vento: 0, subir: 0, enxame: 1, fitas: 0, forca: 0.5, inclina: 0 }], [0.70, { ordem: 0, vento: 0, subir: 1.25, enxame: 1, fitas: 0, forca: 0.5, inclina: 0 }], [1, { ordem: 0, vento: 0.2, subir: 0.9, enxame: 0.8, fitas: 0.2, forca: 0.6, inclina: 0.2 }]],
  rio: [[0, { ordem: 0, vento: 0.5, subir: 0.4, enxame: 0.7, fitas: 0.4, forca: 0.8, inclina: 0.2 }], [0.3, { ordem: 0, vento: 1.3, subir: 0, enxame: 0.7, fitas: 0.6, forca: 1.5, inclina: -0.25 }], [0.62, { ordem: 0, vento: 1.2, subir: 0, enxame: 0.8, fitas: 0.6, forca: 1.4, inclina: -0.2 }], [0.76, { ordem: 1, vento: 0, subir: 0, enxame: 1, fitas: 0.3, forca: 1, inclina: 0 }], [1, { ordem: 1, vento: 0, subir: 0, enxame: 1, fitas: 0.3, forca: 1, inclina: 0 }]],
  andes: [[0, { ordem: 0, vento: 1.4, subir: 0, enxame: 0.55, fitas: 0.4, forca: 1.4, inclina: 0.1 }], [0.4, { ordem: 0, vento: 0.2, subir: -0.25, enxame: 0.7, fitas: 0.5, forca: 0.9, inclina: -0.7 }], [1, { ordem: 0, vento: 0.6, subir: -0.2, enxame: 0.6, fitas: 0.4, forca: 0.9, inclina: -0.6 }]],
  tempestade: [[0, { ordem: 0, vento: 0.4, subir: 0, enxame: 0.4, fitas: 0.3, forca: 0.8, inclina: 0 }], [0.3, { ordem: 0, vento: 0.2, subir: -0.3, enxame: 0.5, fitas: 0, forca: 0.8, inclina: 0 }], [0.42, { ordem: 0, vento: 0, subir: -1, enxame: 0, fitas: 0, forca: 0.8, inclina: 0 }], [0.70, { ordem: 0, vento: 0, subir: -1.5, enxame: 0, fitas: 0, forca: 0.8, inclina: 0 }], [0.80, { ordem: 0, vento: -0.1, subir: -1.7, enxame: 0.8, fitas: 0, forca: 0.8, inclina: 0 }], [1, { ordem: 0, vento: -0.1, subir: -1.7, enxame: 0.7, fitas: 0, forca: 0.8, inclina: 0 }]],
  resposta: [[0, { ordem: 0, vento: 0.2, subir: -0.5, enxame: 0, fitas: 0, forca: 0.5, inclina: 0 }], [1, { ordem: 0, vento: 0.2, subir: -0.5, enxame: 0, fitas: 0, forca: 0.5, inclina: 0 }]],
};
/** Altura da gota acima do mar, em metros, para o altímetro. Valores típicos de cada etapa. */
export const ALTURA = {
  abertura: [[0, 1500], [1, 1500]], oceano: [[0, 0], [0.4, 40], [1, 600]], floresta: [[0, 300], [0.45, 5], [0.7, 30], [1, 700]], rio: [[0, 900], [0.5, 1500], [1, 1800]],
  andes: [[0, 1600], [0.35, 3000], [0.7, 1700], [1, 1500]], tempestade: [[0, 3000], [0.34, 10000], [0.44, 0], [1, 0]], resposta: [[0, 0], [1, 0]],
};
