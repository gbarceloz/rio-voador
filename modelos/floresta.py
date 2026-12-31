"""Modela a floresta no Blender e exporta public/modelos/floresta.glb.

    pip install bpy && python modelos/floresta.py

Cor de vértice: R = quanto de céu chega ali (sombra dentro da copa), G = 1 folha / 0 madeira, B = quanto balança com o vento.
"""
import math
import pathlib
import random

import bpy
from mathutils import Matrix, Quaternion, Vector

SAIDA = pathlib.Path(__file__).parent.parent / "public/modelos/floresta.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
rnd = random.Random(11)


class Malha:
    def __init__(self):
        self.v, self.f, self.c, self.uv = [], [], [], []

    def ponto(self, p, cor, uv=(0, 0)):
        self.v.append(tuple(p))
        self.c.append((*cor, 1.0))
        self.uv.append(uv)
        return len(self.v) - 1

    def tubo(self, pontos, raios, lados=7, raiz=0.0, cor=lambda t, z: (0.35, 0, 0)):
        """Tronco ou galho. `raiz` abre sapopemas (raízes em tábua) na base."""
        aneis = []
        for i, (p, r) in enumerate(zip(pontos, raios)):
            d = (pontos[min(i + 1, len(pontos) - 1)] - pontos[max(i - 1, 0)]).normalized()
            q = Vector((0, 0, 1)).rotation_difference(d)
            t = i / (len(pontos) - 1)
            anel = []
            for k in range(lados):
                a = 2 * math.pi * k / lados
                abre = 1 + raiz * max(0, 1 - p.z / 4.2) ** 2.4 * (max(0, math.cos(a * 5)) ** 2 * 3.4 if raiz else 0)
                anel.append(self.ponto(p + q @ Vector((math.cos(a) * r * abre, math.sin(a) * r * abre, 0)), cor(t, p.z), (k / lados, p.z * 0.2)))
            aneis.append(anel)
        for a, b in zip(aneis, aneis[1:]):
            for k in range(lados):
                self.f.append((a[k], a[(k + 1) % lados], b[(k + 1) % lados], b[k]))

    def folha(self, p, direcao, cima, comp, larg, cor, dobra=0.22):
        """Raminho: um cartão dobrado na nervura. O recorte dos folíolos fica por conta do shader."""
        d = direcao.normalized()
        l = d.cross(cima)
        l = l.normalized() if l.length > 1e-3 else Vector((1, 0, 0))
        n = l.cross(d)
        comp, larg = comp * 1.25, larg * 1.35
        v = []
        for t, cai in ((0, 0), (1, 0.2)):
            c = p + d * comp * t - n * comp * cai
            v += [self.ponto(c + l * larg / 2 + n * larg * dobra, cor, (0, t)), self.ponto(c, cor, (0.5, t)), self.ponto(c - l * larg / 2 + n * larg * dobra, cor, (1, t))]
        self.f += [(v[0], v[3], v[4], v[1]), (v[1], v[4], v[5], v[2])]

    def objeto(self, nome, suave=True):
        me = bpy.data.meshes.new(nome)
        me.from_pydata(self.v, [], self.f)
        cam = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
        cam.data.foreach_set("color", [x for c in self.c for x in c])
        uv = me.uv_layers.new(name="UVMap")
        for l in me.loops:
            uv.data[l.index].uv = self.uv[l.vertex_index]
        if suave:
            me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        me.update()
        o = bpy.data.objects.new(nome, me)
        bpy.context.collection.objects.link(o)
        print(nome, sum(len(p.vertices) - 2 for p in me.polygons), "triângulos")
        return o


def na_esfera():
    z, a = rnd.uniform(-1, 1), rnd.uniform(0, 2 * math.pi)
    s = math.sqrt(1 - z * z)
    return Vector((s * math.cos(a), s * math.sin(a), z))


def tufo(m, centro, raio, n, tam, copa, achata=0.6):
    """Um tufo de folhas na ponta de um galho; por dentro e por baixo fica mais escuro."""
    base, topo, larg = copa
    for _ in range(n):
        e = na_esfera()
        if e.z < -0.35:
            e.z *= -0.6
        p = centro + Vector((e.x, e.y, e.z * achata)) * raio * rnd.uniform(0.62, 1.05)
        fora = min(1, math.hypot(p.x, p.y) / larg)
        ceu = max(0.05, min(1, 0.14 + 0.62 * ((p.z - base) / (topo - base)) ** 1.3 * (0.55 + 0.45 * e.z) + 0.22 * fora + 0.16 * e.z))
        d = (e + Vector((0, 0, 0.12)) + na_esfera() * 0.55).normalized()
        m.folha(p, d, (e + Vector((0, 0, 0.9))).normalized(), tam * rnd.uniform(0.7, 1.25), tam * rnd.uniform(0.36, 0.55), (ceu * rnd.uniform(0.86, 1.08), 1, 0.5 + 0.5 * fora))


def arvore(nome, h, copa_r, copa_h, raio, galhos, tufos, folhas, tam, raiz=0.0, lados=9):
    m = Malha()
    curva = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0)) * h * 0.035
    n = 9
    base = h - copa_h
    tronco = [Vector((0, 0, -0.6)).lerp(Vector((0, 0, base + copa_h * 0.35)), i / n) + curva * math.sin(i / n * math.pi) for i in range(n + 1)]
    m.tubo(tronco, [raio * (1 - 0.55 * i / n) for i in range(n + 1)], 25 if raiz else lados, raiz, lambda t, z: (0.16 + 0.12 * min(1, max(0, z) / 6), 0, 0))
    copa = (base, h, copa_r)
    for g in range(galhos):
        a = 2 * math.pi * (g + rnd.uniform(-0.3, 0.3)) / galhos
        nivel = rnd.uniform(0.0, 1.0)
        ini = tronco[-1].lerp(tronco[-3], 1 - nivel * 0.9)
        alc = copa_r * rnd.uniform(0.62, 0.98) * (1 - 0.35 * nivel)
        fim = Vector((math.cos(a) * alc, math.sin(a) * alc, base + copa_h * (0.42 + 0.42 * nivel)))
        meio = ini.lerp(fim, 0.5) + Vector((0, 0, copa_h * 0.06))
        cam = [ini, ini.lerp(meio, 0.6), meio, meio.lerp(fim, 0.6), fim]
        m.tubo(cam, [raio * 0.36, raio * 0.28, raio * 0.2, raio * 0.13, raio * 0.05], 5, cor=lambda t, z: (0.2, 0, 0.2 * t))
        for k in range(tufos):
            t = 1 - 0.55 * k / max(1, tufos)
            c = (cam[2].lerp(cam[4], (t - 0.45) / 0.55)) + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(0.1, 0.7))) * copa_r * 0.18
            tufo(m, c, copa_r * rnd.uniform(0.25, 0.36), folhas, tam, copa)
    tufo(m, Vector((0, 0, base + copa_h * 0.72)), copa_r * 0.42, folhas * 2, tam, copa)
    return m.objeto(nome)


def palmeira(nome, h, frondes, comp, pares, inclina=0.35, tronco=True):
    m = Malha()
    topo = Vector((h * 0.06, 0, h))
    if tronco:
        m.tubo([Vector((h * 0.06 * (i / 6) ** 2, 0, h * i / 6 - 0.2)) for i in range(7)], [0.13 - 0.05 * i / 6 for i in range(7)], 7, cor=lambda t, z: (0.2 + 0.12 * t, 0, 0.1 * t))
    for f in range(frondes):
        a = f * 2.39996
        sobe = 0.95 - 1.15 * (f / frondes) * (1 if tronco else 0.55)
        d = Vector((math.cos(a), math.sin(a), 0))
        esp, p, ang = [], topo.copy() if tronco else Vector((0, 0, 0.05)), sobe
        for i in range(pares + 1):
            esp.append(p.copy())
            p = p + (d * math.cos(ang) + Vector((0, 0, 1)) * math.sin(ang)) * comp / pares
            ang -= inclina * 5.2 / pares
        m.tubo(esp[::2] + [esp[-1]], [0.035 * (1 - 0.8 * i / (len(esp[::2]))) for i in range(len(esp[::2]) + 1)], 3, cor=lambda t, z: (0.4, 0.6, t))
        for i in range(1, pares + 1):
            t = i / pares
            eixo = (esp[i] - esp[i - 1]).normalized()
            lado = eixo.cross(Vector((0, 0, 1))).normalized()
            tam = comp * 0.27 * math.sin(math.pi * min(1, 0.16 + t * 0.86)) ** 0.7 + 0.05
            ceu = 0.35 + 0.4 * max(0, sobe) + 0.25 * t
            for s in (-1, 1):
                dd = (lado * s + eixo * 0.75 - Vector((0, 0, 0.28))).normalized()
                b0 = m.ponto(esp[i] - eixo * comp * 0.012, (ceu, 1, t), (0.2, 0))
                b1 = m.ponto(esp[i] + eixo * comp * 0.017, (ceu, 1, t), (0.8, 0))
                pt = m.ponto(esp[i] + dd * tam, (min(1, ceu * 1.15), 1, min(1, t + 0.15)), (0.5, 1))
                m.f.append((b0, b1, pt))
    return m.objeto(nome)


def moita(nome, n, comp, larg):
    """Folhas largas do chão da mata, tipo helicônia."""
    m = Malha()
    for k in range(n):
        a = k * 2.39996
        d = Vector((math.cos(a), math.sin(a), 0))
        lado = Vector((-math.sin(a), math.cos(a), 0))
        ang = rnd.uniform(0.8, 1.35)
        c = comp * rnd.uniform(0.7, 1.1)
        p, seg, ant = d * 0.04, 8, None
        for i in range(seg + 1):
            t = i / seg
            w = 0 if t < 0.3 else larg * math.sin(math.pi * ((t - 0.3) / 0.7) ** 0.75) ** 0.8
            cor = (0.18 + 0.5 * t, 1, t)
            n_ = lado.cross(d * math.cos(ang) + Vector((0, 0, math.sin(ang))))
            anel = [m.ponto(p + lado * max(w, 0.012) + n_ * w * 0.25, cor, (0, t)), m.ponto(p, cor, (0.5, t)), m.ponto(p - lado * max(w, 0.012) + n_ * w * 0.25, cor, (1, t))]
            if ant:
                m.f += [(ant[0], ant[1], anel[1], anel[0]), (ant[1], ant[2], anel[2], anel[1])]
            ant = anel
            p = p + (d * math.cos(ang) + Vector((0, 0, math.sin(ang)))) * c / seg
            ang -= 0.2
    return m.objeto(nome)


def copa_longe(nome, r, h, sub=2):
    """Copa vista de longe: um bloco irregular; o desenho das folhas fica por conta do shader."""
    m = Malha()
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1)
    o = bpy.context.object
    fase = [rnd.uniform(0, 6) for _ in range(6)]
    for v in o.data.vertices:
        c = v.co
        k = 1 + 0.16 * math.sin(c.x * 4.1 + fase[0]) * math.sin(c.y * 3.7 + fase[1]) + 0.12 * math.sin(c.z * 5 + fase[2] + c.x * 3) + 0.08 * math.sin(c.y * 8 + fase[3])
        z = c.z * h * (1 if c.z > 0 else 0.4)
        m.ponto(Vector((c.x * r * k, c.y * r * k, z * k)), (max(0.06, min(1, 0.42 + c.z * 0.5)), 1, 0.3), (0.5, 0.5))
    m.f = [tuple(p.vertices) for p in o.data.polygons]
    bpy.data.objects.remove(o)
    return m.objeto(nome)


def folha_perto():
    """A folha que a câmera encontra: nervura central funda e nervuras laterais em relevo."""
    m = Malha()
    nu, nv, comp, larg = 40, 28, 1.0, 0.44
    def linha(t):
        return larg * (math.sin(math.pi * t ** 0.8) ** 0.85) * (1 - 0.25 * t) * 0.5 if 0 < t < 1 else 0.002
    for i in range(nu + 1):
        t = i / nu
        for j in range(nv + 1):
            s = j / nv * 2 - 1
            w = linha(t)
            veia = math.sin((t * 13 - abs(s) * 2.3) * 2 * math.pi)
            z = 0.10 * abs(s) ** 1.3 * w * 4 - 0.16 * t * t + 0.0035 * veia * (1 - abs(s)) ** 0.5 * min(1, w * 12) - 0.012 * math.exp(-(s * 9) ** 2) + 0.012 * math.sin(t * 9 + s * 2) * abs(s)
            m.ponto((s * w, t * comp, z), (0.9, 1, t), (j / nv, t))
    for i in range(nu):
        for j in range(nv):
            a = i * (nv + 1) + j
            m.f.append((a, a + 1, a + nv + 2, a + nv + 1))
    return m.objeto("folha")


def cipo(nome, h):
    m = Malha()
    m.tubo([Vector((math.sin(i * 0.9) * 0.22 + math.sin(i * 0.37) * 0.3, math.cos(i * 0.7) * 0.2, h * i / 16)) for i in range(17)], [0.035] * 17, 4, cor=lambda t, z: (0.16 + 0.3 * t, 0, 0.6 * math.sin(math.pi * t)))
    for i in range(26):
        t = rnd.random()
        m.folha(Vector((math.sin(t * 14.4) * 0.22 + math.sin(t * 5.9) * 0.3, math.cos(t * 11.2) * 0.2, h * t)), na_esfera(), Vector((0, 0, 1)), 0.26, 0.15, (0.2 + 0.4 * t, 1, 0.8))
    return m.objeto(nome)


arvore("gigante", 42, 13, 10, 1.05, 9, 4, 62, 1.15, raiz=1.0)
arvore("alta", 29, 7.2, 11, 0.42, 8, 3, 60, 0.95)
arvore("media", 19, 5.0, 9, 0.24, 6, 3, 54, 0.8, lados=7)
palmeira("palmeira", 11, 15, 4.2, 20)
palmeira("samambaia", 0.0, 9, 1.5, 15, inclina=0.3, tronco=False)
moita("moita", 9, 2.2, 0.24)
copa_longe("copa1", 6.5, 4.2)
copa_longe("copa2", 5.2, 5.0)
cipo("cipo", 22)
folha_perto()

SAIDA.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(SAIDA), export_format="GLB", export_yup=True, export_materials="NONE", export_normals=True, export_texcoords=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True)
print(SAIDA.stat().st_size // 1024, "KB")
