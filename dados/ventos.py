"""Baixa os ventos do GFS (NOAA) e gera um arquivo pequeno só com a América do Sul e o Atlântico.

    python dados/ventos.py public/data/ventos.bin

De cada arquivo do GFS só são pedidos os trechos que interessam (o índice .idx diz onde cada campo começa).
O resultado cobre os últimos 5 dias, de 3 em 3 horas, e as próximas 72 horas, de 6 em 6, mais a chuva prevista para 7 dias.
"""
import gzip
import json
import struct
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import eccodes
import numpy as np

BASE = "https://noaa-gfs-bdp-pds.s3.amazonaws.com"
OESTE, LESTE, NORTE, SUL = -90, 5, 13, -52
NX, NY = LESTE - OESTE + 1, NORTE - SUL + 1
PRESSOES = [925, 850, 700, 500]
DIAS, FUTURO, CHUVA = 5, 72, 168

# campo: (nome no GFS, nível, passo da escala, zero, raiz?). Sem raiz: valor = (byte - zero) * passo.
# Com raiz: valor = sinal * ((byte - zero) * passo)², que gasta os bits onde o vento vertical costuma estar.
# Os passos vieram de um teste: arredondar assim desloca o trajeto uns 50 km em 3 dias; pular horários deslocaria 280 km.
CAMPOS = [(v, p, passo, zero, raiz) for v, passo, zero, raiz, ps in [
    ("UGRD", 1, 128, 0, PRESSOES), ("VGRD", 1, 128, 0, PRESSOES),
    ("VVEL", 0.125, 128, 1, PRESSOES), ("SPFH", 0.4, 0, 0, [925, 850, 700]),
] for p in ps]
UNIDADE = {"SPFH": 1000.0}  # kg/kg → g/kg


def pedir(url, faixa=None, tentativas=5):
    for i in range(tentativas):
        try:
            r = urllib.request.Request(url, headers={"Range": f"bytes={faixa[0]}-{faixa[1]}"} if faixa else {})
            with urllib.request.urlopen(r, timeout=60) as f:
                return f.read()
        except urllib.error.HTTPError as e:
            if e.code in (403, 404):
                raise
        except OSError:
            pass
        time.sleep(1.5 * 2**i)
    raise RuntimeError(f"não consegui baixar {url}")


def endereco(ciclo, h):
    return f"{BASE}/gfs.{ciclo:%Y%m%d}/{ciclo:%H}/atmos/gfs.t{ciclo:%H}z.pgrb2.1p00.f{h:03d}"


def existe(ciclo, h):
    try:
        pedir(endereco(ciclo, h) + ".idx", tentativas=3)
        return True
    except urllib.error.HTTPError:
        return False


def ultimo_ciclo():
    c = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0, tzinfo=None)
    c -= timedelta(hours=c.hour % 6)
    for _ in range(8):
        if existe(c, CHUVA):
            return c
        c -= timedelta(hours=6)
    raise RuntimeError("nenhuma rodada completa do GFS nas últimas 48 horas")


def recortar(msg):
    """Campo global de 1° → recorte com a primeira linha ao norte e a primeira coluna a oeste."""
    g = eccodes.codes_new_from_message(msg)
    try:
        ni, nj = eccodes.codes_get(g, "Ni"), eccodes.codes_get(g, "Nj")
        if (ni, nj) != (360, 181) or eccodes.codes_get(g, "latitudeOfFirstGridPointInDegrees") != 90:
            raise RuntimeError(f"grade inesperada: {ni}×{nj}")
        campo = eccodes.codes_get_values(g).reshape(nj, ni)
    finally:
        eccodes.codes_release(g)
    linhas = np.arange(90 - NORTE, 90 - SUL + 1)
    colunas = np.arange(OESTE, LESTE + 1) % 360
    return campo[np.ix_(linhas, colunas)]


def campos(ciclo, h, querer):
    """querer: {(variável, nível): trecho opcional da descrição do prazo}. Devolve {(variável, nível): recorte}."""
    url = endereco(ciclo, h)
    linhas = [l.split(":") for l in pedir(url + ".idx").decode().splitlines()]
    achados = {}
    for i, l in enumerate(linhas):
        k = (l[3], l[4])
        if k in querer and k not in achados and (querer[k] is None or querer[k] == l[5]):
            achados[k] = (int(l[1]), int(linhas[i + 1][1]) - 1)
    if faltam := set(querer) - set(achados):
        raise RuntimeError(f"faltam campos em {url}: {faltam}")
    # campos vizinhos no arquivo saem no mesmo pedido
    saida, grupos = {}, []
    for k, (a, b) in sorted(achados.items(), key=lambda x: x[1]):
        if grupos and a - grupos[-1][1] < 200_000:
            grupos[-1][1] = b
            grupos[-1][2].append((k, a, b))
        else:
            grupos.append([a, b, [(k, a, b)]])
    for a, b, itens in grupos:
        dados = pedir(url, (a, b))
        for k, i, j in itens:
            saida[k] = recortar(dados[i - a:j - a + 1])
    return saida


def coletar(ciclo, passado=DIAS * 24):
    """Devolve horas (relativas ao ciclo), os campos de vento [campo][hora] e a chuva de 6 em 6 horas."""
    tarefas = []
    for h in range(-passado, 0, 3):
        c = ciclo + timedelta(hours=h - h % 6)
        tarefas.append((h, c, h % 6))
    tarefas += [(0, ciclo, 0), (3, ciclo, 3)] + [(h, ciclo, h) for h in range(6, FUTURO + 1, 6)]
    vento = {(v, f"{p} mb"): None for v, p, *_ in CAMPOS}
    with ThreadPoolExecutor(12) as ex:
        v = list(ex.map(lambda t: campos(t[1], t[2], vento), tarefas))
        horas_chuva = list(range(6, CHUVA + 1, 6))

        def prazo(h):  # o GFS escreve o prazo em dias quando dá conta redonda
            return f"{(h - 6) // 24}-{h // 24} day acc fcst" if h % 24 == 0 and (h - 6) % 24 == 0 else f"{h - 6}-{h} hour acc fcst"
        c = list(ex.map(lambda h: campos(ciclo, h, {("APCP", "surface"): prazo(h)})[("APCP", "surface")], horas_chuva))
    chao = campos(ciclo, 0, {("PRES", "surface"): None, ("HGT", "surface"): None})
    return [t[0] for t in tarefas], v, horas_chuva, c, chao


def empacotar(ciclo, horas, v, horas_chuva, c, chao):
    partes = []
    for var, p, passo, zero, raiz in CAMPOS:
        cubo = np.stack([x[(var, f"{p} mb")] for x in v]) * UNIDADE.get(var, 1.0)
        if raiz:
            cubo = np.sign(cubo) * np.sqrt(np.abs(cubo))
        partes.append(np.clip(np.rint(cubo / passo) + zero, 0, 255).astype(np.uint8))
    # chuva em escala de raiz: detalhe na garoa, alcance no temporal (até 162 mm em 6 h)
    partes.append(np.clip(np.rint(np.sqrt(np.clip(np.stack(c), 0, None)) * 20), 0, 255).astype(np.uint8))
    partes.append(np.clip(np.rint((chao[("PRES", "surface")][None] / 100 - 500) / 2.2), 0, 255).astype(np.uint8))
    # guarda a diferença para o vizinho da esquerda e do instante anterior: comprime muito melhor
    corpo = b""
    for q in partes:
        d = q.astype(np.int16)
        d[1:] -= q[:-1].astype(np.int16)
        e = d.copy()
        e[:, :, 1:] -= d[:, :, :-1]
        corpo += (e & 255).astype(np.uint8).tobytes()
    cab = json.dumps({
        "versao": 1, "ciclo": int(ciclo.replace(tzinfo=timezone.utc).timestamp()),
        "oeste": OESTE, "norte": NORTE, "nx": NX, "ny": NY, "pressoes": PRESSOES,
        "horas": horas, "horasChuva": horas_chuva,
        "campos": [{"v": a, "p": b, "passo": s, "zero": z, "raiz": r} for a, b, s, z, r in CAMPOS],
    }, separators=(",", ":")).encode()
    return gzip.compress(b"RIOV" + struct.pack("<I", len(cab)) + cab + corpo, 9, mtime=0)


if __name__ == "__main__":
    destino = sys.argv[1] if len(sys.argv) > 1 else "public/data/ventos.bin"
    ciclo = ultimo_ciclo()
    print(f"rodada {ciclo:%Y-%m-%d %Hh} UTC")
    t0 = time.time()
    blob = empacotar(ciclo, *coletar(ciclo))
    with open(destino, "wb") as f:
        f.write(blob)
    print(f"{destino}: {len(blob) / 1e6:.2f} MB em {time.time() - t0:.0f} s")
