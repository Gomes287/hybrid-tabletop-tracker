"""Leitura dos marcadores ArUco vistos através da película difusora.

A película borra o marcador (no teste de 12/12/2026 a leitura direta achou
0 de 3). Aqui o borrão é desfeito (filtro de Wiener, supondo borrão
gaussiano) com alguns ajustes diferentes, no canal vermelho e em meia
resolução, e as leituras são somadas.
"""
import cv2
import numpy as np

IDS_MINIATURAS = range(1, 36)   # 40 a 49 são referências da mesa
ESCALA = 0.5
# (borrão em px na imagem de 1920, regularização)
BORROES = ((6, 0.01), (7, 0.01), (8, 0.003), (8, 0.01))
JANELAS = (41, 81)


def _filtro(sigma, k):
    n = 256
    g = cv2.getGaussianKernel(n, sigma)
    h = np.fft.fft2(np.fft.ifftshift(g @ g.T)).real
    inv = np.fft.fftshift(np.fft.ifft2(h / (h * h + k)).real)
    r = int(6 * sigma) | 1
    c = inv[n // 2 - r:n // 2 + r + 1, n // 2 - r:n // 2 + r + 1]
    return (c / c.sum()).astype(np.float32)


def _parametros(janela=None):
    p = cv2.aruco.DetectorParameters()
    if janela:
        p.adaptiveThreshWinSizeMin = p.adaptiveThreshWinSizeMax = janela
        p.polygonalApproxAccuracyRate = 0.08
        p.minMarkerPerimeterRate = 0.08
        p.maxMarkerPerimeterRate = 0.5
        p.minOtsuStdDev = 1
    else:
        p.cornerRefinementMethod = cv2.aruco.CORNER_REFINE_SUBPIX
    return p


class Leitor:
    def __init__(self):
        d = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)
        self.direto = cv2.aruco.ArucoDetector(d, _parametros())
        self.borrados = [
            cv2.aruco.ArucoDetector(d, _parametros(int(j * ESCALA) | 1))
            for j in JANELAS]
        self.filtros = [_filtro(s * ESCALA, k) for s, k in BORROES]

    def ler(self, frame):
        """{id: cantos 4x2 em px do frame}."""
        achados = {}

        def soma(corners, ids, escala):
            if ids is None:
                return
            for c, i in zip(corners, ids.ravel()):
                if int(i) in IDS_MINIATURAS:
                    achados.setdefault(int(i), []).append(c[0] / escala)

        c, i, _ = self.direto.detectMarkers(
            cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY))
        soma(c, i, 1)
        diretos = set(achados)
        menor = cv2.resize(frame[:, :, 2], None, fx=ESCALA, fy=ESCALA,
                           interpolation=cv2.INTER_AREA).astype(np.float32)
        for f in self.filtros:
            v = cv2.filter2D(menor, -1, f, borderType=cv2.BORDER_REPLICATE)
            v = np.clip((v - 128) * 0.6 + 128, 0, 255).astype(np.uint8)
            for det in self.borrados:
                c, i, _ = det.detectMarkers(v)
                soma(c, i, ESCALA)
        return {i: (v[0] if i in diretos else np.median(v, axis=0))
                for i, v in achados.items()}
