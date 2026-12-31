# Rio Voador

De onde veio a chuva da sua cidade. A pessoa digita a cidade, e o site refaz o caminho do ar que está lá agora, até 5 dias atrás, numa história em 3D guiada pela rolagem.

## Rodar

```bash
npm install
npm run dev
```

`npm test` confere as contas e os textos. `npm run build`, depois `npm run preview -- --port 5198` e `npm run conferir` testam a página pronta num navegador (precisa do Playwright).

## Como funciona

1. `dados/ventos.py` baixa do GFS (NOAA) só os trechos necessários e gera `ventos.bin` (2,6 MB): vento em 4 alturas, umidade em 3, últimos 5 dias e próximos 3, mais a chuva de 7 dias.
2. `src/trajeto.worker.js` anda com 60 pontos de ar para trás no tempo, fora da tela, para não travar a página.
3. `src/historia.js` transforma os números em frases. "Estava na Amazônia" só aparece quando 60% dos caminhos ou mais estavam lá na mesma hora; senão o verbo é "passou", ou "metade do ar".
4. `src/palco.js` e `src/gl/` desenham as cenas. O rio na tela são linhas de corrente calculadas com o vento das últimas 48 horas. `src/gl/compositor.js` transforma tudo em gravura de duas tintas; só a água mostra a cor real. As tintas, a trama e a entrada de cada capítulo ficam em `src/gl/capitulos.js`.
5. `nucleo/` guarda as camadas em C++, compiladas para `public/nucleo/nucleo.wasm`. A física anda em passos fixos de 1/120 s.
6. A próxima chuva vem do Open-Meteo, pedida pelo navegador do visitante. Se ele falhar, entra a chuva do próprio GFS, em blocos de 6 horas.

## Camadas em C++

| Arquivo | O que faz | Custo por quadro |
| --- | --- | --- |
| `gota.cpp` | a gota: casca de 642 pontos com molas e volume constante | 0,1 ms |
| `fluido.cpp` | o ar da tela, que entorta o traço da gravura quando o cursor passa | 0,7 ms |
| `enxame.cpp` | 20 mil gotículas que formam a árvore, o mapa e os números | 0,4 ms |
| `fitas.cpp` | as fitas do vento | 0,1 ms |
| `raio.cpp` | o raio, com galhos | só quando cai |
| `ruido.cpp` | o volume de ruído das nuvens | uma vez |

O `.wasm` já vai no repositório. Se mudar o C++, rode `sh nucleo/compilar.sh` (precisa de clang com wasm-ld). `node dev/medir-nucleo.mjs` mede cada camada.

O impacto da gota é um filme de 124 quadros a 120 por segundo: simulado em `modelos/impacto.cpp`, fotografado no Blender por `modelos/impacto.py` e juntado por `dados/quadros.py`. A rolagem escolhe o quadro.

## Publicar

1. Suba o projeto para um repositório **público** no GitHub (o site lê os ventos por `raw.githubusercontent.com`).
2. Em Actions, rode "Atualizar os ventos" uma vez. Isso cria o ramo `dados`; depois ele se renova 4 vezes por dia.
3. Importe o repositório na Vercel. O endereço dos ventos é montado sozinho a partir do nome do repositório; para usar outro, defina `VITE_DADOS_URL`.

Na Vercel, desligue a publicação do ramo `dados` (o `vercel.json` já faz isso). Se o robô falhar, o site usa a cópia que veio com ele e avisa no rodapé que os ventos estão atrasados.

## Precisão

`dados/referencia.py` refaz os trajetos por um caminho independente: dados do GFS sem arredondar, todos os horários, passo mais fino. Diferença mediana do site: 7 km em 1 dia, 19 km em 3 dias, 56 km em 5 dias. Isso mede a conta, não o erro do vento da NOAA.

## Refazer mapas e árvores

`pip install -r dados/requirements-mapas.txt`, depois `dados/mapa.py`, `dados/texturas.py`, `dados/regioes.py` e `modelos/floresta.py` (Blender). As imagens do modo parado saem de `dev/imagens.mjs`.

## Fontes

GFS/NOAA; Open-Meteo; ESA WorldCover (Sentinel-2, CC BY 4.0); Terrain Tiles; Natural Earth; IBGE; GeoNames (CC BY 4.0). Fontes Truculenta e Encode Sans (OFL).
