"""Cálculo independente dos trajetos, usado só para conferir o do site.

Usa os campos originais do GFS, sem arredondar nem compactar, e passos de 5 minutos (Runge-Kutta de 4ª ordem).
"""
import numpy as np

RAIO = 6_371_000.0


class Campo:
    def __init__(self, horas, pressoes, u, v, w, ps, oeste, norte):
        # u, v, w: [hora, nível, lat, lon]; w em Pa/s; ps em hPa
        self.h, self.p = np.asarray(horas, float), np.asarray(pressoes, float)
        self.f, self.ps, self.oeste, self.norte = np.stack([u, v, w]), ps, oeste, norte

    def _grade(self, lon, lat):
        ny, nx = self.f.shape[-2:]
        x, y = np.clip(lon - self.oeste, 0, nx - 1.0001), np.clip(self.norte - lat, 0, ny - 1.0001)
        i, j = x.astype(int), y.astype(int)
        return i, j, x - i, y - j

    def chao(self, lon, lat):
        i, j, a, b = self._grade(lon, lat)
        s = self.ps
        return (s[j, i] * (1 - a) + s[j, i + 1] * a) * (1 - b) + (s[j + 1, i] * (1 - a) + s[j + 1, i + 1] * a) * b

    def __call__(self, t, lon, lat, p):
        i, j, a, b = self._grade(lon, lat)
        n = int(np.clip(np.searchsorted(self.h, t, side="right") - 1, 0, len(self.h) - 2))
        ft = np.clip((t - self.h[n]) / (self.h[n + 1] - self.h[n]), 0, 1)
        k = np.clip(np.searchsorted(-self.p, -p, side="right") - 1, 0, len(self.p) - 2)
        fp = np.clip((self.p[k] - p) / (self.p[k] - self.p[k + 1]), 0, 1)
        r = 0
        for dn, wn in ((0, 1 - ft), (1, ft)):
            for dk, wk in ((0, 1 - fp), (1, fp)):
                for dj, wj in ((0, 1 - b), (1, b)):
                    for di, wi in ((0, 1 - a), (1, a)):
                        r = r + self.f[:, n + dn, k + dk, j + dj, i + di] * (wn * wk * wj * wi)
        return r


def para_tras(campo, lon, lat, p, t0, horas=120, passo=1 / 12, a_cada=6):
    """Integra para trás. Devolve [tempo, (lon, lat, p), ponto] a cada `a_cada` horas."""
    x = np.array([lon, lat, p], float)

    def der(t, x):
        u, v, w = campo(t, *x)
        g = 180 / np.pi / RAIO * 3600
        return np.stack([u * g / np.cos(np.radians(x[1])), v * g, w * 36.0])  # graus/h, graus/h, hPa/h

    def limitar(x):
        x[2] = np.clip(x[2], 300, campo.chao(x[0], x[1]) - 5)
        return x

    x = limitar(x)
    saida, n = [x.copy()], round(horas / passo)
    for q in range(1, n + 1):
        t, d = t0 - (q - 1) * passo, -passo
        k1 = der(t, x)
        k2 = der(t + d / 2, x + k1 * d / 2)
        k3 = der(t + d / 2, x + k2 * d / 2)
        k4 = der(t + d, x + k3 * d)
        x = limitar(x + (k1 + 2 * k2 + 2 * k3 + k4) * d / 6)
        if q % round(a_cada / passo) == 0:
            saida.append(x.copy())
    return np.stack(saida)


def distancia(lon1, lat1, lon2, lat2):
    a, b, c, d = map(np.radians, (lon1, lat1, lon2, lat2))
    h = np.sin((d - b) / 2) ** 2 + np.cos(b) * np.cos(d) * np.sin((c - a) / 2) ** 2
    return 2 * RAIO / 1000 * np.arcsin(np.sqrt(h))
