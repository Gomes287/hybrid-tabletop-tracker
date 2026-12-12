"""Calibração automática: marcadores projetados -> grade da mesa.

O Mellon projeta 10 marcadores (IDs 40 a 49). A câmera usa os que conseguir
ler, então miniaturas e trechos ruins da película não impedem a calibração.
A câmera vê a projeção por trás; por isso o desenho é enviado espelhado.
"""
import time

import cv2
import numpy as np

IDS = range(40, 50)
TAMANHO = 0.11            # lado do marcador, em fração da largura da imagem
MIN_MARCADORES = 4
MIN_LEITURAS = 8          # quadros em que cada marcador precisa aparecer
ASSENTAR_S = 2.0          # atraso do vídeo + exposição da câmera
ESPERA_S = 25.0
ERRO_MAX_CASA = 0.10
DIC = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)


def _posicao(i):
    k = i - IDS[0]
    # 5 colunas x 2 linhas; frações da LARGURA nos dois eixos
    return 0.04 + 0.2025 * (k % 5), 0.06 + 0.31 * (k // 5)


def marcadores():
    """Conteúdo da mensagem SHOW_MARKERS."""
    saida = []
    for i in IDS:
        x, y = _posicao(i)
        bits = cv2.aruco.generateImageMarker(DIC, i, 6)[:, ::-1] > 0
        saida.append({"x": x, "y": y, "size": TAMANHO,
                      "bits": ["".join("1" if b else "0" for b in linha)
                               for linha in bits]})
    return saida


def _cantos_projetados(i):
    """Cantos na ordem em que o ArUco os devolve (desenho espelhado)."""
    x, y = _posicao(i)
    t = TAMANHO
    return [[x + t, y], [x, y], [x, y + t], [x + t, y + t]]


def calcular(leituras, casas_l, casas_a):
    """leituras = {id: cantos 4x2 na câmera}. Devolve (cantos da imagem na
    câmera, erro máximo em casas) ou (None, motivo)."""
    if len(leituras) < MIN_MARCADORES:
        return None, f"so li {len(leituras)} marcadores"
    cam = np.float32([p for c in leituras.values() for p in c])
    alvo = np.float32([p for i in leituras
                       for p in _cantos_projetados(i)]) * casas_l
    vao = np.ptp(alvo, axis=0)
    if vao[0] < 0.45 * casas_l or vao[1] < 0.3 * casas_l:
        return None, "marcadores lidos muito juntos"
    h, _ = cv2.findHomography(cam, alvo, cv2.RANSAC, ERRO_MAX_CASA)
    if h is None:
        return None, "nao fechou a conta"
    volta = cv2.perspectiveTransform(cam.reshape(-1, 1, 2), h).reshape(-1, 2)
    erro = float(np.linalg.norm(volta - alvo, axis=1).max())
    if erro > ERRO_MAX_CASA:
        return None, f"erro de {erro:.2f} casa"
    ret = np.float32([[0, 0], [casas_l, 0], [casas_l, casas_a], [0, casas_a]])
    cantos = cv2.perspectiveTransform(
        ret.reshape(-1, 1, 2), np.linalg.inv(h)).reshape(-1, 2)
    return cantos.round(2).tolist(), erro


class Calibrador:
    """Junta leituras de vários quadros, sem travar o programa."""

    def __init__(self, agora=None):
        self.inicio = agora or time.time()
        self.leituras = {i: [] for i in IDS}
        self.motivo = "nenhum marcador projetado foi lido"
        self.lidos = 0

    def quadro(self, achados, casas, agora):
        """Devolve None enquanto trabalha; depois (cantos, erro) ou
        (None, motivo)."""
        passou = agora - self.inicio
        if passou < ASSENTAR_S:
            return None
        for i, c in achados.items():
            if i in self.leituras:
                self.leituras[i].append(c)
        bons = {i: np.median(v, axis=0) for i, v in self.leituras.items()
                if len(v) >= MIN_LEITURAS}
        self.lidos = len(bons)
        # espera um pouco por todos; depois aceita os que houver
        if len(bons) == len(IDS) or passou > ASSENTAR_S + 5:
            cantos, r = calcular(bons, *casas)
            if cantos:
                return cantos, r
            self.motivo = r
        if passou > ESPERA_S:
            return None, self.motivo
        return None
