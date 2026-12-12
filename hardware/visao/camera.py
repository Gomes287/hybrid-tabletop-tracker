"""Câmera que se recupera sozinha (iPhone pelo cabo, webcam ou RTSP)."""
import json
import os
import subprocess
import time

import cv2

RECONECTA_S = 8  # sem imagem por esse tempo: abre a câmera de novo
DESISTE_S = 60


def indice_iphone():
    """Índice do iPhone no OpenCV, que ordena as câmeras pelo Unique ID."""
    saida = subprocess.run(["system_profiler", "SPCameraDataType", "-json"],
                           capture_output=True, text=True).stdout
    cams = sorted(json.loads(saida).get("SPCameraDataType", []),
                  key=lambda c: c.get("spcamera_unique-id", ""))
    for i, c in enumerate(cams):
        if "iphone" in (c.get("_name", "")
                        + c.get("spcamera_model-id", "")).lower():
            return i
    return None


class Camera:
    def __init__(self, fonte):
        if fonte.lower() == "iphone":
            fonte = "iphone"
        elif fonte.isdigit():
            fonte = int(fonte)
        self.fonte = fonte
        # Mantém o Mac e a tela acordados: dormindo, ele solta o iPhone.
        subprocess.Popen(["caffeinate", "-di", "-w", str(os.getpid())])
        self.cap = self._abrir()
        if self.cap is None:
            raise SystemExit(
                "O Mac não está vendo o iPhone. Confira o cabo, bloqueie o "
                "iPhone, espere 10 s e tente de novo." if fonte == "iphone"
                else f"Não abriu a câmera: {fonte}")
        print("Esperando a imagem da câmera...")
        self.ultimo_ok = self.tentativa = time.time()
        self.comecou = False

    def _abrir(self):
        fonte = self.fonte
        if fonte == "iphone":
            fonte = indice_iphone()  # muda quando câmeras entram e saem
            if fonte is None:
                return None
        cap = cv2.VideoCapture(fonte, cv2.CAP_FFMPEG) \
            if isinstance(fonte, str) else cv2.VideoCapture(fonte)
        if cap.isOpened():
            return cap
        cap.release()
        return None

    def ler(self):
        """Próximo quadro, ou None se não há imagem agora."""
        ok, frame = self.cap.read() if self.cap is not None else (False, None)
        agora = time.time()
        if ok:
            self.ultimo_ok = agora
            if not self.comecou:
                self.comecou = True
                print(f"Câmera no ar ({frame.shape[1]}x{frame.shape[0]}).")
            return frame
        if agora - self.ultimo_ok > DESISTE_S:
            raise SystemExit(f"A câmera ficou {DESISTE_S} s sem mandar imagem.")
        if agora - max(self.ultimo_ok, self.tentativa) > RECONECTA_S:
            print("Sem imagem. Reconectando a câmera...")
            self.fechar()
            self.cap = self._abrir()
            self.tentativa = time.time()
            self.comecou = False
        return None

    def fechar(self):
        if self.cap is not None:
            self.cap.release()
            self.cap = None
