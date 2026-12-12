"""Leitura dos marcadores ArUco por baixo do vidro.

Supõe a película EM CIMA do vidro, com o marcador encostado nela: assim ele
sai nítido. Com a película embaixo, o vidro afasta o marcador e ele borra
(medições em hardware/RESULTADOS.md).
"""
import cv2

# 40 a 49 são referências da mesa. O 17 (quase todo preto) não é usado:
# reflexos e manchas foram lidos como 17 nos testes.
IDS_MINIATURAS = frozenset(range(1, 36)) - {17}


class Leitor:
    def __init__(self):
        p = cv2.aruco.DetectorParameters()
        p.adaptiveThreshConstant = 3        # a película tira contraste
        p.adaptiveThreshWinSizeMax = 83
        p.adaptiveThreshWinSizeStep = 10
        p.polygonalApproxAccuracyRate = 0.06
        p.minOtsuStdDev = 2
        p.cornerRefinementMethod = cv2.aruco.CORNER_REFINE_SUBPIX
        self.detector = cv2.aruco.ArucoDetector(
            cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50), p)

    def ler(self, frame, ids_validos=IDS_MINIATURAS):
        """{id: cantos 4x2 em px do frame}."""
        cantos, ids, _ = self.detector.detectMarkers(
            cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY))
        if ids is None:
            return {}
        return {int(i): c[0] for c, i in zip(cantos, ids.ravel())
                if int(i) in ids_validos}
