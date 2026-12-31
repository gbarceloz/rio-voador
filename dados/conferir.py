"""Gera a referência dos testes: trajetos calculados em Python, com os campos originais do GFS e passos de 5 minutos.

    python dados/conferir.py

Grava test/ventos-teste.bin (o arquivo do site, na mesma rodada) e test/referencia-trajetos.json.
"""
import json
import pathlib

import numpy as np

import referencia as ref
import ventos

CIDADES = {
    "São Paulo": (-46.63, -23.55), "Brasília": (-47.93, -15.78), "Porto Alegre": (-51.23, -30.03), "Campo Grande": (-54.65, -20.44),
    "Recife": (-34.88, -8.05), "Manaus": (-60.02, -3.10), "Belo Horizonte": (-43.94, -19.92), "Curitiba": (-49.27, -25.43),
    "Cuiabá": (-56.10, -15.60), "Belém": (-48.50, -1.46), "Goiânia": (-49.25, -16.68), "Assunção": (-57.63, -25.30),
}
ALTURAS = [300, 800, 1400, 2100, 3000]
testes = pathlib.Path(__file__).parent.parent / "test"

ciclo = ventos.ultimo_ciclo()
horas, v, hc, chuva, chao = ventos.coletar(ciclo)
(testes / "ventos-teste.bin").write_bytes(ventos.empacotar(ciclo, horas, v, hc, chuva, chao))
cubo = lambda var: np.stack([[x[(var, f"{p} mb")] for p in ventos.PRESSOES] for x in v])
campo = ref.Campo(horas, ventos.PRESSOES, cubo("UGRD"), cubo("VGRD"), cubo("VVEL"), chao[("PRES", "surface")] / 100, ventos.OESTE, ventos.NORTE)
pontos = [(n, lon, lat, z) for n, (lon, lat) in CIDADES.items() for z in ALTURAS]
lon, lat = np.array([p[1] for p in pontos]), np.array([p[2] for p in pontos])
p0 = campo.chao(lon, lat) * np.exp(-np.array([p[3] for p in pontos]) / 8400)
r = ref.para_tras(campo, lon, lat, p0, 3.0, a_cada=24)
saida = [{"cidade": n, "lon": a, "lat": b, "altura": z, "p0": round(float(q), 3), "trajeto": [[round(float(c), 4) for c in r[t, :, i]] for t in range(r.shape[0])]}
         for i, ((n, a, b, z), q) in enumerate(zip(pontos, p0))]
# trajetos que tocam a borda do mapa não servem de comparação
borda = lambda t: any(x <= ventos.OESTE + 0.5 or x >= ventos.LESTE - 0.5 or y >= ventos.NORTE - 0.5 or y <= ventos.SUL + 0.5 for x, y, _ in t)
saida = [s for s in saida if not borda(s["trajeto"])]
(testes / "referencia-trajetos.json").write_text(json.dumps({"rodada": f"{ciclo:%Y-%m-%dT%HZ}", "t0": 3.0, "horas": [0, 24, 48, 72, 96, 120], "pontos": saida}, ensure_ascii=False))
print(ciclo, len(saida), "trajetos")
