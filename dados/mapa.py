"""Gera o mapa da América do Sul usado na cena 3D: cor real vista por satélite e relevo real.

    python dados/mapa.py cor      # Sentinel-2 (ESA WorldCover 2021), uns 1.500 quadros de 1 grau
    python dados/mapa.py relevo   # Terrain Tiles (AWS)
    python dados/mapa.py texturas # junta tudo em public/texturas

Só precisa rodar de novo se o recorte mudar. Os downloads ficam em dados/cache.
"""
import io
import pathlib
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

OESTE, LESTE, NORTE, SUL = -84, -31, 13, -40  # 53° × 53°
LADO, POR_GRAU = 2048, 40
CACHE = pathlib.Path(__file__).parent / "cache"
SAIDA = pathlib.Path(__file__).parent.parent / "public/texturas"


def cor():
    import os
    os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif", GDAL_HTTP_MAX_RETRY="4", GDAL_HTTP_RETRY_DELAY="1", VSI_CACHE="FALSE")
    import rasterio
    from rasterio.enums import Resampling
    (CACHE / "cor").mkdir(parents=True, exist_ok=True)

    def quadro(k):
        lat, lon = k
        nome = f"{'N' if lat >= 0 else 'S'}{abs(lat):02d}{'W' if lon < 0 else 'E'}{abs(lon):03d}"
        alvo = CACHE / "cor" / f"{nome}.npy"
        if alvo.exists():
            return 1
        url = f"/vsicurl/https://esa-worldcover-s2.s3.amazonaws.com/rgbnir/2021/{nome[:3]}/ESA_WorldCover_10m_2021_v200_{nome}_S2RGBNIR.tif"
        try:
            with rasterio.open(url, overview_level=3) as d:
                a = d.read(out_shape=(4, POR_GRAU, POR_GRAU), resampling=Resampling.average)
        except rasterio.errors.RasterioIOError:
            return 0  # quadro só de mar não existe
        np.save(alvo, a)
        return 1

    lista = [(a, o) for a in range(SUL, NORTE) for o in range(OESTE, LESTE)]
    with ThreadPoolExecutor(24) as ex:
        n = 0
        for i, r in enumerate(ex.map(quadro, lista)):
            n += r
            if i % 200 == 0:
                print(i, n, flush=True)
    print("quadros com terra:", n)


def relevo():
    z, n = 7, 2**7
    def px(lon, lat):
        r = np.radians(lat)
        return (lon + 180) / 360 * n * 256, (1 - np.arcsinh(np.tan(r)) / np.pi) / 2 * n * 256
    x0, y0 = px(OESTE, NORTE)
    x1, y1 = px(LESTE, SUL)
    tx, ty = range(int(x0 // 256), int(x1 // 256) + 1), range(int(y0 // 256), int(y1 // 256) + 1)
    def baixar(k):
        with urllib.request.urlopen(f"https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{k[0]}/{k[1]}.png", timeout=60) as r:
            a = np.asarray(Image.open(io.BytesIO(r.read())).convert("RGB")).astype(np.float32)
        return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    ks = [(x, y) for y in ty for x in tx]
    with ThreadPoolExecutor(24) as ex:
        q = list(ex.map(baixar, ks))
    g = np.vstack([np.hstack(q[i * len(tx):(i + 1) * len(tx)]) for i in range(len(ty))])
    # Mercator → graus, com a média da vizinhança
    from scipy.ndimage import gaussian_filter, map_coordinates
    g = gaussian_filter(g, 0.9)
    lon = OESTE + (np.arange(LADO) + 0.5) / LADO * (LESTE - OESTE)
    lat = NORTE - (np.arange(LADO) + 0.5) / LADO * (NORTE - SUL)
    X, Y = px(lon, lat)
    yy, xx = np.meshgrid(Y - ty[0] * 256 - 0.5, X - tx[0] * 256 - 0.5, indexing="ij")
    np.save(CACHE / "relevo.npy", map_coordinates(g, [yy, xx], order=1))
    print("relevo pronto", g.shape)


if __name__ == "__main__":
    CACHE.mkdir(exist_ok=True)
    {"cor": cor, "relevo": relevo, "texturas": lambda: __import__("texturas").gerar()}[sys.argv[1]]()
