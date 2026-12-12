"""Da posição das peças na câmera às casas da mesa, sem câmera nem rede."""
import math

import cv2
import numpy as np

PARADA_S = 0.4      # tempo na mesma casa para contar como "colocada"
LEITURAS_MIN = 3    # e pelo menos tantas leituras (descarta ID fantasma)
SUMIU_S = 1.5       # sem ser vista por esse tempo: "levantada"
FOLGA = 0.12        # fração de casa além da linha antes de trocar de casa


class Mesa:
    """Conversão câmera <-> casas, a partir dos 4 cantos da imagem projetada
    (na ordem: superior esquerdo, superior direito, inferior direito,
    inferior esquerdo, vistos por CIMA da mesa)."""

    def __init__(self, cantos, casas_l, casas_a):
        self.cols = int(casas_l + 1e-6)
        self.rows = int(casas_a + 1e-6)
        alvo = np.float32([[0, 0], [casas_l, 0], [casas_l, casas_a],
                           [0, casas_a]])
        self.h = cv2.getPerspectiveTransform(np.float32(cantos), alvo)
        self.inv = np.linalg.inv(self.h)

    @staticmethod
    def _aplicar(m, pts):
        return cv2.perspectiveTransform(
            np.float32(pts).reshape(-1, 1, 2), m).reshape(-1, 2)

    def casa(self, cantos_marcador):
        """Posição (x, y) em casas do centro do marcador."""
        x, y = self._aplicar(self.h, cantos_marcador).mean(axis=0)
        return float(x), float(y)

    def para_camera(self, pts):
        return self._aplicar(self.inv, pts)


class Rastreador:
    def __init__(self, cols, rows):
        self.cols, self.rows = cols, rows
        self.pecas = {}

    def atualizar(self, posicoes, agora):
        """posicoes = {id: (x, y) em casas}. Devolve eventos
        ("PLACE", id, col, row) e ("LIFT", id)."""
        eventos = []
        for i, (x, y) in posicoes.items():
            p = self.pecas.setdefault(
                i, {"casa": None, "cand": None, "desde": agora, "n": 0,
                    "visto": agora})
            p["visto"] = agora
            casa = (math.floor(x), math.floor(y))
            if p["casa"] is not None:
                c, r = p["casa"]
                if -FOLGA <= x - c < 1 + FOLGA and -FOLGA <= y - r < 1 + FOLGA:
                    casa = p["casa"]
            if not (0 <= casa[0] < self.cols and 0 <= casa[1] < self.rows):
                casa = None
            if casa != p["cand"]:
                p.update(cand=casa, desde=agora, n=0)
            p["n"] += 1
            if casa != p["casa"] and p["n"] >= LEITURAS_MIN \
                    and agora - p["desde"] >= PARADA_S:
                p["casa"] = casa
                eventos.append(("PLACE", i, *casa) if casa else ("LIFT", i))
        for i, p in list(self.pecas.items()):
            if agora - p["visto"] > SUMIU_S:
                if p["casa"] is not None:
                    eventos.append(("LIFT", i))
                del self.pecas[i]
        return eventos

    def casas(self):
        return {i: p["casa"] for i, p in self.pecas.items() if p["casa"]}
