"""Junta cor e relevo nas duas texturas do mapa. Chamado por mapa.py."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom

from mapa import CACHE, LADO, LESTE, NORTE, OESTE, POR_GRAU, SAIDA, SUL


def gerar():
    n = (NORTE - SUL) * POR_GRAU
    a = np.zeros((4, n, n), np.float32)
    for lat in range(SUL, NORTE):
        for lon in range(OESTE, LESTE):
            f = CACHE / "cor" / f"{'N' if lat >= 0 else 'S'}{abs(lat):02d}W{abs(lon):03d}.npy"
            if f.exists():
                y, x = (NORTE - 1 - lat) * POR_GRAU, (lon - OESTE) * POR_GRAU
                a[:, y:y + POR_GRAU, x:x + POR_GRAU] = np.load(f)
    # reflectância → cor de tela
    vazio = a.sum(0) == 0
    rgb = np.clip(a[:3] / 10000, 0, 1)
    rgb = np.clip(rgb / 0.26, 0, 1) ** (1 / 1.75)
    rgb[:, vazio] = np.array([0.02, 0.07, 0.10])[:, None]
    g = np.stack([zoom(c, LADO / n, order=1) for c in rgb])
    h = np.load(CACHE / "relevo.npy")
    mar = (h <= 0.5) & (zoom(vazio.astype(np.float32), LADO / n, order=1) > 0.4) | (h < -20)
    h = np.where(mar, 0, np.maximum(h, 1))
    # altura em raiz (8 bits bastam) e inclinação do terreno para a luz
    m_px = (NORTE - SUL) * 111_000 / LADO
    lat = NORTE - (np.arange(LADO) + 0.5) / LADO * (NORTE - SUL)
    dy, dx = np.gradient(h, m_px)
    dx /= np.cos(np.radians(lat))[:, None]
    alt = np.where(mar, 0, 10 + np.sqrt(np.clip(h, 0, 6400) / 6400) * 245)
    nor = lambda d: 128 + np.clip(np.sign(d) * np.sqrt(np.abs(d) / 0.12), -1, 1) * 127
    rel = np.stack([alt, nor(dx), nor(dy)], -1).round().astype(np.uint8)
    SAIDA.mkdir(parents=True, exist_ok=True)
    Image.fromarray((np.clip(g, 0, 1).transpose(1, 2, 0) * 255).round().astype(np.uint8)).save(SAIDA / "solo.webp", quality=84, method=6)
    Image.fromarray(rel).save(SAIDA / "relevo.webp", quality=90, method=6)
    for f in ("solo.webp", "relevo.webp"):
        print(f, (SAIDA / f).stat().st_size // 1024, "KB")
