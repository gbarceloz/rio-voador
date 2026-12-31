import test from 'node:test';
import assert from 'node:assert/strict';
import { fracao, tempo, abertura, rio, chegou, emLugar, de, diaDoCaminho } from '../src/historia.js';
const r = (nome, horas, n, amazonia = 0, casa = 'Mata Atlântica') => ({ total: 60, casa, amazonia, destaque: nome && { nome, horas, n } });
test('45 de 60 viram 3 em cada 4', () => { assert.equal(fracao(45, 60), '3 em cada 4'); assert.equal(fracao(30, 60), 'metade dos'); assert.equal(fracao(39, 60), '2 em cada 3'); assert.equal(fracao(60, 60), 'todos os'); assert.equal(fracao(0, 60), 'nenhum dos'); assert.equal(fracao(6, 60), '1 em cada 10'); });
test('tempo por extenso', () => { assert.equal(tempo(96), '4 dias'); assert.equal(tempo(24), '1 dia'); assert.equal(tempo(36), 'um dia e meio'); assert.equal(tempo(60), '2 dias e meio'); assert.equal(tempo(12), '12 horas'); });
test('frase de abertura, igual ao exemplo do pedido', () => {
  const a = abertura(r('Amazônia', 96, 45, 45), 'Campo Grande'); assert.equal(a.titulo, 'O ar sobre Campo Grande estava na Amazônia há 4 dias'); assert.equal(a.prova, '3 em cada 4 caminhos calculados estavam lá nessa hora.');
  assert.equal(abertura(r('Atlântico Sul', 48, 60), 'Santos').prova, 'Todos os 60 caminhos calculados estavam lá nessa hora.');
  assert.match(abertura(r('Atlântico Sul', 48, 58), 'Santos').prova, /^Quase todos os 60 caminhos/); assert.match(abertura(r(null), 'Santos').titulo, /vários lugares/);
  const p = (n) => abertura({ ...r('Amazônia', 60, n, n), destaque: { nome: 'Amazônia', horas: 60, n, passou: true } }, 'Campo Grande');
  assert.equal(p(31).titulo, 'Metade do ar sobre Campo Grande passou pela Amazônia'); assert.equal(p(50).titulo, 'O ar sobre Campo Grande passou pela Amazônia'); assert.match(p(50).prova, /^Dos 60 caminhos calculados nos últimos 5 dias, 50 cruzaram a região, em geral há cerca de 2 dias e meio/);
});
test('não finge que o rio chegou', () => {
  assert.match(chegou(r('Atlântico Sul', 48, 60, 0), 'São Paulo'), /^Hoje ele não chega a São Paulo\. O ar daí veio do Atlântico Sul/); assert.match(chegou(r('Amazônia', 48, 45, 45), 'Cuiabá'), /3 em cada 4/); assert.match(chegou(r('Cerrado', 48, 45, 0, 'Amazônia'), 'Manaus'), /dentro da floresta/);
});
test('comparação com o Amazonas muda com o dado', () => { assert.match(rio(320, 10).cmp, /^mais do que/); assert.match(rio(320, 10).hoje, /fraco/); assert.match(rio(100, 100).cmp, /metade/); assert.match(rio(420, 420).cmp, /^2 vezes/); });
test('preposições', () => { assert.equal(emLugar('Pará'), 'no Pará'); assert.equal(emLugar('Bahia'), 'na Bahia'); assert.equal(emLugar('Goiás'), 'em Goiás'); assert.equal(emLugar('São Paulo'), 'no estado de São Paulo'); assert.equal(de('Andes'), 'dos Andes'); assert.equal(diaDoCaminho({ lugar: '', natureza: 'Atlântico Sul' }), 'No Atlântico Sul'); });
