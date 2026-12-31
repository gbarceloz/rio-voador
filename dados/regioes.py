"""Pinta duas grades de 0,25°: a natureza (biomas e oceanos) e o lugar (estados e países) de cada ponto do mapa.

    python dados/regioes.py

Biomas do Brasil: IBGE 2019 (via geobr). Fora do Brasil, estados e países: Natural Earth.
Precisa antes de `python dados/mapa.py relevo`, que separa os Andes da planície.
"""
import gzip
import json
import pathlib
import tempfile
import urllib.request

import fiona
import numpy as np
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy.ndimage import distance_transform_edt
from shapely.geometry import shape

from mapa import CACHE, LADO, NORTE as MN, OESTE as MO, SUL as MS

OESTE, NORTE, NX, NY, PASSO = -90, 13, 380, 260, 0.25
NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/"
GEOBR = "https://github.com/ipeaGIT/geobr/releases/download/v1.7.0/biomes_2019_simplified.gpkg"
NATUREZA = ["Atlântico tropical", "Atlântico Sul", "Pacífico", "Caribe", "Amazônia", "Cerrado", "Caatinga", "Mata Atlântica",
            "Pantanal", "Pampa", "Andes", "Chaco", "Patagônia", "Lhanos", "África"]
N = {n: i for i, n in enumerate(NATUREZA)}


def geojson(nome):
    with urllib.request.urlopen(NE + nome + ".geojson", timeout=60) as r:
        return json.load(r)["features"]


def pintar(formas):
    return rasterize([(g, 1) for g in formas], out_shape=(NY, NX), transform=from_origin(OESTE, NORTE, PASSO, PASSO), fill=0).astype(bool)


lat = NORTE - (np.arange(NY) + 0.5) * PASSO
lon = OESTE + (np.arange(NX) + 0.5) * PASSO
LON, LAT = np.meshgrid(lon, lat)

paises = geojson("ne_50m_admin_0_countries")
estados = [f for f in geojson("ne_50m_admin_1_states_provinces") if f["properties"]["iso_a2"] == "BR"]
natural = {}
for f in geojson("ne_10m_geography_regions_polys"):
    natural.setdefault(f["properties"]["NAME"], []).append(shape(f["geometry"]))
with tempfile.NamedTemporaryFile(suffix=".gpkg") as t:
    t.write(urllib.request.urlopen(GEOBR, timeout=60).read())
    t.flush()
    with fiona.open(t.name) as f:
        biomas = {x.properties["name_biome"]: shape(x.geometry) for x in f}

terra = pintar([shape(f["geometry"]) for f in paises])
pais = {f["properties"]["ISO_A2_EH"]: pintar([shape(f["geometry"])]) for f in paises if f["properties"]["CONTINENT"] in ("South America", "Africa", "North America")}
africa = pintar([shape(f["geometry"]) for f in paises if f["properties"]["CONTINENT"] == "Africa"])
guiana_fr = pintar([shape(f["geometry"]) for f in paises if f["properties"]["ISO_A2_EH"] == "FR"])
ne = lambda *ns: pintar([g for n in ns for g in natural[n]])

alt = np.zeros((NY, NX))
rel = np.load(CACHE / "relevo.npy")
dentro = (LON > MO) & (LON < -31) & (LAT < MN) & (LAT > MS)
esc = LADO / (MN - MS)
alt[dentro] = rel[((MN - LAT[dentro]) * esc).astype(int), ((LON[dentro] - MO) * esc).astype(int)]

VAZIO = 255
g = np.full((NY, NX), VAZIO, np.uint8)
livre = lambda m: m & terra & (g == VAZIO)
for nome, geo in biomas.items():
    if nome in N:
        g[livre(pintar([geo]))] = N[nome]
g[livre(ne("ANDES", "CORDILLERA ORIENTAL", "CORDILLERA OCCIDENTAL", "ALTIPLANO", "YUNGAS") & ((alt > 700) | (LAT < -40)) & ~((LAT < -40) & (LON > -70.5)))] = N["Andes"]
g[livre((alt > 1500) & (LON < -62))] = N["Andes"]
g[livre(africa)] = N["África"]
g[livre(ne("PANTANAL"))] = N["Pantanal"]
g[livre(ne("GRAN CHACO", "CHACO BOREAL", "CHACO AUSTRAL"))] = N["Chaco"]
g[livre(ne("AMAZON BASIN", "SELVAS") | pais["GY"] | pais["SR"] | guiana_fr | (ne("GUIANA SHIELD", "GUIANA HIGHLANDS") & (LAT < 7)))] = N["Amazônia"]
g[livre(ne("LLANOS"))] = N["Lhanos"]
g[livre(ne("PATAGONIA") & (LAT < -38))] = N["Patagônia"]
g[livre(ne("PAMPAS", "Entre Rios") | pais["UY"])] = N["Pampa"]
g[livre(pais["PY"])] = N["Mata Atlântica"]
mar = ~terra
pacifico = mar & ((LON < -70) & (LAT < 8.5) | (LON < -77.5) & (LAT < 8.8) | (LON < -83) & (LAT < 9))
g[pacifico] = N["Pacífico"]
g[mar & ~pacifico & (LON < -61) & (LAT > 9.8)] = N["Caribe"]
g[mar & (g == VAZIO) & (LAT > -18)] = N["Atlântico tropical"]
g[mar & (g == VAZIO)] = N["Atlântico Sul"]
i = distance_transform_edt((g == VAZIO) | (mar & (g != VAZIO)) , return_indices=True)[1]
sobra = g == VAZIO
print("sem região:", sobra.sum())
g[sobra] = g[i[0], i[1]][sobra]

lugares = [""]
q = np.zeros((NY, NX), np.uint8)
for f in estados:
    lugares.append(f["properties"]["name"])
    q[pintar([shape(f["geometry"])])] = len(lugares) - 1
for f in paises:
    p = f["properties"]
    if p["ISO_A2_EH"] == "BR":
        continue
    nome = {"FR": "Guiana Francesa"}.get(p["ISO_A2_EH"], p["NAME_PT"])
    m = pintar([shape(f["geometry"])]) & (q == 0)
    if m.any():
        lugares.append(nome)
        q[m] = len(lugares) - 1

cab = json.dumps({"oeste": OESTE, "norte": NORTE, "nx": NX, "ny": NY, "passo": PASSO, "natureza": NATUREZA, "lugares": lugares}, ensure_ascii=False).encode()
saida = pathlib.Path(__file__).parent.parent / "public/data/regioes.bin"
saida.write_bytes(gzip.compress(len(cab).to_bytes(4, "little") + cab + g.tobytes() + q.tobytes(), 9, mtime=0))
print(saida.stat().st_size, lugares)
if __name__ == "__main__":
    from PIL import Image
    cores = np.array([[30, 60, 110], [20, 40, 80], [40, 40, 90], [40, 100, 130], [20, 110, 50], [200, 170, 70], [220, 120, 60], [90, 190, 90], [60, 190, 190], [160, 210, 120], [130, 110, 100], [190, 140, 100], [150, 150, 180], [230, 220, 120], [180, 80, 60]], np.uint8)
    im = np.concatenate([cores[g], ((q.astype(int) * 37) % 256)[..., None].repeat(3, 2).astype(np.uint8)], 1)
    Image.fromarray(im).resize((1520, 520), 0).save(CACHE / "regioes.png")
